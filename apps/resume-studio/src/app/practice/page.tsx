'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { problemName, QuestionAnswer } from '@/components/BankCard';
import { uid } from '@/lib/client';
import { dayKey, dsaDue, markDsa, review, type BankQuestion, type BankState, type PracticeSession } from '@/lib/bank';
import { useBank } from '@/lib/useBank';

const ACTIVE_KEY = 'rs:practice-active';

interface Active {
  id: string;
  kind: 'oa' | 'design';
  items: string[];
  minutes: number;
  startedAt: number;
  pausedAt?: number;
  pausedMs: number;
  notes: Record<string, string>;
  revealed: string[];
  solved: string[];
  finished?: boolean;
  selfScore?: number;
}

/** Suggested split of a 45-minute system design round. */
const DESIGN_STEPS = [
  { title: 'Requirements', min: 5, hint: 'Functional + non-functional (scale, latency, consistency). Ask questions; write what is out of scope.' },
  { title: 'Estimates', min: 4, hint: 'Users, QPS (read/write), storage per year. Rough numbers are fine.' },
  { title: 'API', min: 5, hint: 'Main endpoints with request/response. Idempotency for writes.' },
  { title: 'Data model', min: 6, hint: 'Tables/entities, keys, indexes. SQL or NoSQL and why.' },
  { title: 'High-level design', min: 10, hint: 'Client → LB → services → DB/cache/queue. Walk one request end to end.' },
  { title: 'Deep dive', min: 10, hint: 'The hardest part: concurrency, consistency, hot keys, failure handling.' },
  { title: 'Trade-offs and scaling', min: 5, hint: 'Bottlenecks, what breaks at 10x, what you would monitor.' },
];

function pick<T>(xs: T[], n: number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

const mmss = (ms: number) => {
  const neg = ms < 0;
  const t = Math.floor(Math.abs(ms) / 1000);
  return `${neg ? '-' : ''}${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export default function PracticePage() {
  const { data, state: s, update, error } = useBank();
  const [active, setActive] = useState<Active | null>(null);
  const [now, setNow] = useState(Date.now());
  const [oaMix, setOaMix] = useState<'em' | 'mm' | 'mh'>('em');
  const [oaMin, setOaMin] = useState(60);
  const [designKind, setDesignKind] = useState<'any' | 'hld' | 'lld'>('any');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_KEY);
      if (raw) setActive(JSON.parse(raw) as Active);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try {
      if (active) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch { /* ignore */ }
  }, [active]);
  useEffect(() => {
    if (!active || active.finished || active.pausedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const byId = useMemo(() => new Map((data?.questions ?? []).map((q) => [q.id, q])), [data]);

  if (!data || !s) return <main className="container"><p className="muted">{error || 'Loading…'}</p></main>;

  const today = dayKey();
  const dsa = data.questions.filter((q) => q.sec === 'dsa');
  const design = data.questions.filter((q) => q.sec === 'system-design' && q.sub !== 'Fundamentals' && q.id !== 'H35');

  const startOa = () => {
    // Prefer problems due for a re-solve, then unsolved ones.
    const score = (q: BankQuestion) => (dsaDue(s.dsa[q.id], today) ? 0 : !s.dsa[q.id]?.solves ? 1 : 2);
    const from = (lvl: BankQuestion['lvl']) => {
      const pool = dsa.filter((q) => q.lvl === lvl);
      const best = Math.min(...pool.map(score));
      return pick(pool.filter((q) => score(q) === best), 1)[0] ?? pick(pool, 1)[0];
    };
    const [a, b] = oaMix === 'em' ? ['easy', 'medium'] : oaMix === 'mm' ? ['medium', 'medium'] : ['medium', 'hard'];
    let first = from(a as BankQuestion['lvl']);
    let second = from(b as BankQuestion['lvl']);
    if (second.id === first.id) second = pick(dsa.filter((q) => q.lvl === b && q.id !== first.id), 1)[0] ?? second;
    if (!first) first = second;
    setActive({ id: uid(), kind: 'oa', items: [first.id, second.id], minutes: oaMin, startedAt: Date.now(), pausedMs: 0, notes: {}, revealed: [], solved: [] });
    setNow(Date.now());
  };

  const startDesign = () => {
    const pool = design.filter((q) => designKind === 'any' || (designKind === 'hld' ? q.sub.startsWith('HLD') : q.sub.startsWith('LLD')));
    const q = pick(pool, 1)[0];
    setActive({ id: uid(), kind: 'design', items: [q.id], minutes: 45, startedAt: Date.now(), pausedMs: 0, notes: {}, revealed: [], solved: [] });
    setNow(Date.now());
  };

  // ─── Active session ───
  if (active) {
    const t = active.pausedAt ?? (active.finished ? active.startedAt + active.minutes * 60000 + active.pausedMs : now);
    const elapsed = Math.max(0, t - active.startedAt - active.pausedMs);
    const left = active.minutes * 60000 - elapsed;
    const items = active.items.map((id) => byId.get(id)).filter(Boolean) as BankQuestion[];
    const set = (patch: Partial<Active>) => setActive({ ...active, ...patch });
    const togglePause = () =>
      active.pausedAt ? set({ pausedAt: undefined, pausedMs: active.pausedMs + (Date.now() - active.pausedAt) }) : set({ pausedAt: Date.now() });

    const save = (selfScore?: number) => {
      const session: PracticeSession = {
        id: active.id, at: new Date(active.startedAt).toISOString(), kind: active.kind, items: active.items, minutes: active.minutes,
        usedMinutes: Math.round(elapsed / 60000), solved: active.kind === 'oa' ? active.solved : undefined, selfScore, notes: active.notes,
      };
      update((st: BankState) => {
        let next: BankState = { ...st, practice: [session, ...st.practice.filter((p) => p.id !== session.id)].slice(0, 100) };
        if (active.kind === 'oa') {
          for (const id of active.items) next = markDsa(next, id, active.solved.includes(id) && !active.revealed.includes(id) ? 'solved' : 'redo', today);
        } else if (selfScore) {
          next = review(next, active.items[0], selfScore >= 4, today);
        }
        return next;
      });
    };

    let stepIdx = 0;
    if (active.kind === 'design') {
      let acc = 0;
      const m = elapsed / 60000;
      stepIdx = DESIGN_STEPS.findIndex((st) => (acc += st.min) > m);
      if (stepIdx < 0) stepIdx = DESIGN_STEPS.length - 1;
    }

    return (
      <main className="container">
        <div className="practice-bar">
          <div>
            <div className="small muted">{active.kind === 'oa' ? 'Online assessment' : 'System design round'}</div>
            <div className={`practice-clock${left < 0 ? ' over' : left < 5 * 60000 ? ' low' : ''}`} aria-live="off">{mmss(left)}</div>
          </div>
          <div className="bar" style={{ flex: 1, margin: 0 }}><div style={{ width: `${Math.min(100, (elapsed / (active.minutes * 60000)) * 100)}%` }} /></div>
          {!active.finished && (
            <>
              <button type="button" className="btn sm" onClick={togglePause}>{active.pausedAt ? 'Resume' : 'Pause'}</button>
              <button type="button" className="btn sm primary" onClick={() => { if (active.kind === 'oa') save(); set({ finished: true, pausedAt: undefined, pausedMs: active.pausedMs + (active.pausedAt ? Date.now() - active.pausedAt : 0), minutes: Math.max(1, Math.ceil(elapsed / 60000)) }); }}>
                <Icon name="check" size={14} /> Finish
              </button>
            </>
          )}
          <button type="button" className="btn sm ghost" onClick={() => { if (!active.finished && !confirm('Leave this practice without saving?')) return; setActive(null); }}>
            {active.finished ? 'Close' : 'Quit'}
          </button>
        </div>
        {left < 0 && !active.finished && <div className="alert warn">Time is up. In a real round you would submit now. Press Finish.</div>}
        {active.pausedAt && <div className="alert info">Paused. The timer is stopped.</div>}

        {active.kind === 'oa' && items.map((q, i) => (
          <section key={q.id} className="card" style={{ marginTop: 14 }}>
            <div className="row" style={{ gap: 6 }}>
              <span className="chip">Problem {i + 1}</span>
              <span className={`chip ${q.lvl === 'easy' ? 'ok' : q.lvl === 'medium' ? 'warn' : 'bad'}`}>{q.lvl}</span>
              <span className="spacer" />
              {q.practice && <a className="btn sm" href={q.practice.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={14} /> Code it on {q.practice.label}</a>}
            </div>
            <h2 style={{ marginTop: 10 }}>{problemName(q)}</h2>
            <div className="bq-q" dangerouslySetInnerHTML={{ __html: q.q }} />
            <textarea className="textarea" rows={3} placeholder="Your approach: brute force, better idea, complexity…" value={active.notes[q.id] ?? ''}
              onChange={(e) => set({ notes: { ...active.notes, [q.id]: e.target.value } })} aria-label={`Approach for problem ${i + 1}`} />
            <div className="row" style={{ marginTop: 10 }}>
              <label className="switch">
                <input type="checkbox" checked={active.solved.includes(q.id)} disabled={active.finished}
                  onChange={(e) => set({ solved: e.target.checked ? [...active.solved, q.id] : active.solved.filter((x) => x !== q.id) })} />
                Solved (all test cases passed)
              </label>
              <span className="spacer" />
              {!active.revealed.includes(`hint:${q.id}`) && !active.finished && (
                <button type="button" className="btn sm ghost" onClick={() => set({ revealed: [...active.revealed, `hint:${q.id}`] })}>Hint: pattern</button>
              )}
              {active.revealed.includes(`hint:${q.id}`) && <span className="chip info">Pattern: {q.sub}</span>}
              {!active.revealed.includes(q.id) && (
                <button type="button" className="btn sm ghost" onClick={() => { if (active.finished || confirm('Seeing the solution marks this problem for a redo. Continue?')) set({ revealed: [...active.revealed, q.id] }); }}>
                  Show solution
                </button>
              )}
            </div>
            {active.revealed.includes(q.id) && <QuestionAnswer q={q} />}
          </section>
        ))}

        {active.kind === 'oa' && active.finished && (
          <div className="alert info" style={{ marginTop: 14 }}>
            Saved. Solved problems were added to the DSA tracker for a re-solve in 3 days; the others are marked Redo.
          </div>
        )}

        {active.kind === 'design' && items[0] && (
          <section className="card" style={{ marginTop: 14 }}>
            <div className="row" style={{ gap: 6 }}><span className="chip">{items[0].id}</span><span className="chip info">{items[0].sub}</span></div>
            <h2 style={{ marginTop: 10 }} dangerouslySetInnerHTML={{ __html: items[0].q }} />
            <p className="help">Write notes for each step as you would explain them to the interviewer. The current step is highlighted based on the timer.</p>
            <ol className="design-steps">
              {DESIGN_STEPS.map((st, i) => (
                <li key={st.title} className={i === stepIdx && !active.finished ? 'current' : ''}>
                  <div className="row"><b>{st.title}</b><span className="small muted">~{st.min} min</span></div>
                  <div className="help">{st.hint}</div>
                  <textarea className="textarea" rows={i === 4 || i === 5 ? 4 : 2} value={active.notes[`s${i}`] ?? ''}
                    onChange={(e) => set({ notes: { ...active.notes, [`s${i}`]: e.target.value } })} aria-label={`${st.title} notes`} />
                </li>
              ))}
            </ol>
            {active.finished && (
              <>
                <h2 style={{ marginTop: 18 }}>Model answer</h2>
                <QuestionAnswer q={items[0]} />
                <div className="card" style={{ marginTop: 14, background: 'var(--panel-2)' }}>
                  <b>How did it go? (1 = lost, 5 = interview-ready)</b>
                  <div className="row" style={{ marginTop: 8 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" disabled={Boolean(active.selfScore)} className={`btn sm${active.selfScore === n ? ' primary' : ''}`} onClick={() => { set({ selfScore: n }); save(n); }}>{n}</button>
                    ))}
                  </div>
                  {active.selfScore && <p className="help" style={{ marginBottom: 0 }}>Saved. {active.selfScore >= 4 ? 'Great, this design moves up in your revision.' : 'It will come back in your revision tomorrow.'}</p>}
                </div>
              </>
            )}
          </section>
        )}
      </main>
    );
  }

  // ─── Start screen ───
  const recent = s.practice.slice(0, 10);
  return (
    <main className="container">
      <h1 className="page-title">Timed practice</h1>
      <p className="page-sub">Practise under real interview time limits. Write code on LeetCode and keep your approach and timing here.</p>
      <div className="cols-2">
        <section className="card">
          <h2><Icon name="clock" size={17} /> Online assessment (OA)</h2>
          <p className="help">Two DSA problems, picked from those due for a re-solve first, then unsolved ones.</p>
          <span className="label">Difficulty</span>
          <div className="seg" role="group" aria-label="Difficulty">
            {([['em', 'Easy + Medium'], ['mm', 'Medium + Medium'], ['mh', 'Medium + Hard']] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={oaMix === k} onClick={() => setOaMix(k)}>{l}</button>
            ))}
          </div>
          <span className="label" style={{ marginTop: 12 }}>Time</span>
          <div className="seg" role="group" aria-label="Time">
            {[45, 60, 90].map((m) => <button key={m} type="button" aria-pressed={oaMin === m} onClick={() => setOaMin(m)}>{m} min</button>)}
          </div>
          <div style={{ marginTop: 16 }}><button type="button" className="btn primary" onClick={startOa}><Icon name="clock" size={15} /> Start OA</button></div>
        </section>
        <section className="card">
          <h2><Icon name="board" size={17} /> System design (45 min)</h2>
          <p className="help">One design problem with a 7-step framework, followed by a model answer and a self-assessment.</p>
          <span className="label">Type</span>
          <div className="seg" role="group" aria-label="Type">
            {([['any', 'Any'], ['hld', 'HLD'], ['lld', 'LLD / OOD']] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={designKind === k} onClick={() => setDesignKind(k)}>{l}</button>
            ))}
          </div>
          <div style={{ marginTop: 16 }}><button type="button" className="btn primary" onClick={startDesign}><Icon name="clock" size={15} /> Start design round</button></div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h2>Recent practice</h2>
        {!recent.length && <div className="empty">No practice yet. Start one above.</div>}
        <ul className="list">
          {recent.map((p) => (
            <li key={p.id} className="list-item">
              <span className="chip">{p.kind === 'oa' ? 'OA' : 'Design'}</span>
              <div className="list-main">
                <div className="list-title">{p.items.map((id) => { const q = byId.get(id); return q ? problemName(q) : id; }).join(' · ')}</div>
                <div className="list-meta">
                  {new Date(p.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {p.usedMinutes} min
                </div>
              </div>
              {p.kind === 'oa'
                ? <span className={`chip ${(p.solved?.length ?? 0) === p.items.length ? 'ok' : (p.solved?.length ?? 0) ? 'warn' : 'bad'}`}>{p.solved?.length ?? 0}/{p.items.length} solved</span>
                : p.selfScore ? <span className={`chip ${p.selfScore >= 4 ? 'ok' : p.selfScore >= 3 ? 'warn' : 'bad'}`}>{p.selfScore}/5</span> : null}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
