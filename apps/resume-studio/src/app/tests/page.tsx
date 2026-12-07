'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { api, storageMode, storeGet, storeSet, uid } from '@/lib/client';
import { dayKey, normalizeBank, type BankState } from '@/lib/bank';
import {
  ALL_SUBS, best, hardUnlocked, sectionTestId, LEVEL_LABEL, MOCK_PASS, MOCK_SECTIONS, normalizeMock, pct, SECONDS_PER_Q, STATUS_TEXT, subById, subStatus,
  type MockAttempt, type MockLevel, type MockMistake, type MockQuestion, type MockState, type SubStatus,
} from '@/lib/mockTopics';

const ACTIVE_KEY = 'rs:mock-active';
const TIMER_KEY = 'rs:mock-timer';

interface Active {
  subId: string;
  level: MockLevel;
  questions: MockQuestion[];
  picked: (number | null)[];
  current: number;
  startedAt: number;
  timer: boolean;
  seconds: number; // time limit
  unverified: number;
  submitted?: { at: number; timedOut: boolean };
  reported: string[];
  mistakesSaved?: boolean;
}

const STATUS_CHIP: Record<SubStatus, string> = { 'not-started': '', started: 'info', easy: 'info', medium: 'warn', faang: 'ok' };
const TYPE_LABEL: Record<MockQuestion['type'], string> = { concept: 'Concept', output: 'Predict the output', bug: 'Find the bug', scenario: 'Scenario', complexity: 'Complexity' };

const mmss = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export default function MockTestsPage() {
  const [s, setS] = useState<MockState | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [loading, setLoading] = useState<{ subId: string; level: MockLevel } | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [tab, setTab] = useState<'topics' | 'mistakes' | 'history'>('topics');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const [timerOn, setTimerOn] = useState(true);
  const [now, setNow] = useState(Date.now());
  const latest = useRef<MockState | null>(null);

  useEffect(() => {
    storeGet<MockState>('mock')
      .then((x) => { const st = normalizeMock(x); latest.current = st; setS(st); })
      .catch((e) => { setError((e as Error).message); const st = normalizeMock(null); latest.current = st; setS(st); });
    try {
      const raw = localStorage.getItem(ACTIVE_KEY);
      if (raw) setActive(JSON.parse(raw) as Active);
      setTimerOn(localStorage.getItem(TIMER_KEY) !== '0');
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { if (active) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active)); else localStorage.removeItem(ACTIVE_KEY); } catch { /* ignore */ }
  }, [active]);
  useEffect(() => {
    if (!active || active.submitted || !active.timer) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);

  const persist = useCallback(async (fn: (x: MockState) => MockState) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    latest.current = next;
    setS(next);
    try {
      await storeSet('mock', next);
      setSaved(storageMode() === 'cloud' ? 'Saved to cloud' : 'Saved in this browser');
      setTimeout(() => setSaved(''), 1500);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const submit = useCallback((a: Active, timedOut: boolean) => {
    if (a.submitted) return;
    const at = Date.now();
    const score = a.questions.filter((q, i) => a.picked[i] === q.answer).length;
    const attempt: MockAttempt = {
      at: new Date(at).toISOString(), level: a.level, score, total: a.questions.length,
      seconds: Math.round((at - a.startedAt) / 1000), timedOut: timedOut || undefined,
    };
    const wrong: MockMistake[] = a.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q, i }) => a.picked[i] !== q.answer)
      .map(({ q, i }) => ({
        id: uid(), subId: a.subId, level: q.level, question: q.question, code: q.code, options: q.options, answer: q.answer,
        picked: a.picked[i], explanation: q.explanation, at: attempt.at,
      }));
    persist((st) => ({
      ...st,
      attempts: { ...st.attempts, [a.subId]: [...(st.attempts[a.subId] ?? []), attempt].slice(-50) },
      seen: { ...st.seen, [a.subId]: [...(st.seen[a.subId] ?? []), ...a.questions.map((q) => q.id)].slice(-600) },
      stems: { ...st.stems, [a.subId]: [...(st.stems[a.subId] ?? []), ...a.questions.map((q) => q.question.slice(0, 110))].slice(-80) },
      mistakes: [...wrong, ...st.mistakes].slice(0, 300),
    }));
    setActive({ ...a, submitted: { at, timedOut } });
    window.scrollTo({ top: 0 });
  }, [persist]);

  // Time is up: submit what is answered.
  useEffect(() => {
    if (active && active.timer && !active.submitted && now - active.startedAt >= active.seconds * 1000) submit(active, true);
  }, [now, active, submit]);

  const start = async (subId: string, level: MockLevel) => {
    if (!s) return;
    setError('');
    setLoading({ subId, level });
    try {
      const r = await api<{ questions: MockQuestion[]; unverified: number }>('/api/mock-test', {
        subId, level, avoidStems: s.stems[subId] ?? [], avoidIds: [...(s.seen[subId] ?? []), ...s.reported],
      });
      const seconds = r.questions.reduce((n, q) => n + SECONDS_PER_Q[q.level], 0);
      setActive({
        subId, level, questions: r.questions, picked: r.questions.map(() => null), current: 0, startedAt: Date.now(),
        timer: timerOn, seconds, unverified: r.unverified, reported: [],
      });
      setNow(Date.now());
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(null);
    }
  };

  const addToRevision = async (items: MockMistake[]) => {
    const fresh = items.filter((m) => !m.addedToBank);
    if (!fresh.length) return;
    try {
      const bank: BankState = normalizeBank(await storeGet<BankState>('bank'));
      const today = dayKey();
      const custom = [...bank.custom];
      const cards = { ...bank.cards };
      for (const m of fresh) {
        const id = `X${uid()}`;
        const sub = subById(m.subId);
        custom.unshift({
          id, q: `${m.question}${m.code ? `\n\n${m.code}` : ''}\n\n${m.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join('\n')}`,
          answer: `${String.fromCharCode(65 + m.answer)}) ${m.options[m.answer]}\n\n${m.explanation}`,
          source: `Mock test · ${sub?.title ?? m.subId} · ${m.level}`, createdAt: new Date().toISOString(),
        });
        cards[id] = { box: 0, due: today, first: '', last: '', seen: 0, lapses: 0, revisions: 0 };
      }
      await storeSet('bank', { ...bank, custom, cards });
      const ids = new Set(fresh.map((m) => m.id));
      await persist((st) => ({ ...st, mistakes: st.mistakes.map((m) => (ids.has(m.id) ? { ...m, addedToBank: true } : m)) }));
      setSaved(`${fresh.length} added to your revision`);
      setTimeout(() => setSaved(''), 2500);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const sections = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return MOCK_SECTIONS.map((sec) => ({
      ...sec,
      subs: sec.subs.filter((t) => !words.length || words.every((w) => `${sec.title} ${t.title} ${t.points}`.toLowerCase().includes(w))),
    })).filter((sec) => sec.subs.length);
  }, [query]);

  if (!s) return <main className="container"><p className="muted">{error || 'Loading mock tests…'}</p></main>;

  // ─── Preparing a test ───
  if (loading) {
    const sub = subById(loading.subId);
    return (
      <main className="container">
        <section className="card mock-loading">
          <span className="spinner" />
          <div>
            <h2 style={{ margin: 0 }}>Preparing your test</h2>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {sub?.title} · {LEVEL_LABEL[loading.level]}. Writing 10 new questions and checking every answer a second time. This takes about 20-40 seconds.
            </p>
          </div>
        </section>
      </main>
    );
  }

  // ─── Running or reviewing a test ───
  if (active) {
    const sub = subById(active.subId);
    const done = Boolean(active.submitted);
    const left = active.seconds * 1000 - ((active.submitted?.at ?? now) - active.startedAt);
    const answered = active.picked.filter((x) => x !== null).length;
    const q = active.questions[active.current];
    const score = active.questions.filter((x, i) => active.picked[i] === x.answer).length;
    const percent = Math.round((score / active.questions.length) * 100);
    const set = (patch: Partial<Active>) => setActive({ ...active, ...patch });
    const myMistakes = s.mistakes.filter((m) => m.at === new Date(active.submitted?.at ?? 0).toISOString() && m.subId === active.subId);
    const nextLevel: MockLevel | null = active.level === 'easy' ? 'medium' : active.level === 'medium' && hardUnlocked(s, active.subId) ? 'hard' : null;

    return (
      <main className="container">
        <div className="practice-bar">
          <div style={{ minWidth: 0 }}>
            <div className="small muted">{sub?.sectionTitle} · {sub?.title}</div>
            <div className="row" style={{ gap: 6 }}>
              <span className={`chip ${active.level === 'hard' ? 'bad' : active.level === 'medium' ? 'warn' : active.level === 'easy' ? 'ok' : 'info'}`}>{LEVEL_LABEL[active.level]}</span>
              {!done && <span className="small">{answered}/{active.questions.length} answered</span>}
            </div>
          </div>
          <span className="spacer" />
          {active.timer && !done && <div className={`practice-clock${left < 60000 ? ' over' : left < 3 * 60000 ? ' low' : ''}`}>{mmss(left)}</div>}
          {!done && <button type="button" className="btn sm primary" onClick={() => { if (answered < active.questions.length && !confirm(`${active.questions.length - answered} question(s) unanswered. Submit anyway?`)) return; submit(active, false); }}>Submit</button>}
          <button type="button" className="btn sm ghost" onClick={() => { if (!done && !confirm('Leave this test? It will not be saved.')) return; setActive(null); }}>{done ? 'Close' : 'Quit'}</button>
        </div>

        {!done && q && (
          <>
            <div className="mock-palette" role="group" aria-label="Questions">
              {active.questions.map((_, i) => (
                <button key={i} type="button" aria-current={i === active.current} className={`${active.picked[i] !== null ? 'answered' : ''}${i === active.current ? ' current' : ''}`}
                  onClick={() => set({ current: i })}>{i + 1}</button>
              ))}
            </div>
            <section className="card" style={{ marginTop: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <span className="chip">Question {active.current + 1} of {active.questions.length}</span>
                <span className="chip">{TYPE_LABEL[q.type]}</span>
                {active.level === 'mixed' && <span className="chip">{LEVEL_LABEL[q.level]}</span>}
              </div>
              <p className="mock-q">{q.question}</p>
              {q.code && <pre className="bq-pre">{q.code}</pre>}
              <div className="mock-options" role="radiogroup" aria-label="Options">
                {q.options.map((o, i) => (
                  <button key={i} type="button" role="radio" aria-checked={active.picked[active.current] === i}
                    className={`mock-option${active.picked[active.current] === i ? ' picked' : ''}`}
                    onClick={() => set({ picked: active.picked.map((p, j) => (j === active.current ? i : p)) })}>
                    <span className="mock-letter">{String.fromCharCode(65 + i)}</span><span>{o}</span>
                  </button>
                ))}
              </div>
              <div className="row" style={{ marginTop: 14 }}>
                <button type="button" className="btn" disabled={active.current === 0} onClick={() => set({ current: active.current - 1 })}>Previous</button>
                <span className="spacer" />
                {active.current < active.questions.length - 1
                  ? <button type="button" className="btn primary" onClick={() => set({ current: active.current + 1 })}>Next</button>
                  : <button type="button" className="btn primary" onClick={() => { if (answered < active.questions.length && !confirm(`${active.questions.length - answered} question(s) unanswered. Submit anyway?`)) return; submit(active, false); }}>Submit test</button>}
              </div>
            </section>
          </>
        )}

        {done && (
          <>
            <section className="card mock-result" style={{ marginTop: 12 }}>
              <div className={`mock-score ${percent >= MOCK_PASS ? 'pass' : 'fail'}`}>{score}/{active.questions.length}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ margin: 0 }}>{percent >= MOCK_PASS ? 'Passed' : 'Not passed yet'} · {percent}%</h2>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  Pass mark {MOCK_PASS}%. Time used {mmss((active.submitted!.at - active.startedAt))}{active.submitted!.timedOut ? ' (time ran out)' : ''}.
                  {active.level === 'medium' && percent >= MOCK_PASS ? ' Hard (FAANG) is now unlocked for this topic.' : ''}
                </p>
                {active.unverified > 0 && <p className="small muted" style={{ margin: '4px 0 0' }}>The answer check was unavailable for this test, so answers were not double-checked. Report anything that looks wrong.</p>}
              </div>
              <div className="row">
                <button type="button" className="btn" onClick={() => { setActive(null); start(active.subId, active.level); }}><Icon name="refresh" size={15} /> Retry</button>
                {nextLevel && <button type="button" className="btn primary" onClick={() => { setActive(null); start(active.subId, nextLevel); }}>Next: {LEVEL_LABEL[nextLevel]}</button>}
                {myMistakes.length > 0 && (
                  <button type="button" className="btn" disabled={myMistakes.every((m) => m.addedToBank)} onClick={() => addToRevision(myMistakes)}>
                    <Icon name="plus" size={15} /> {myMistakes.every((m) => m.addedToBank) ? 'Mistakes added' : 'Add mistakes to revision'}
                  </button>
                )}
              </div>
            </section>
            {saved && <div className="alert info">{saved}</div>}
            <div className="stack" style={{ marginTop: 12 }}>
              {active.questions.map((x, i) => {
                const ok = active.picked[i] === x.answer;
                const reported = active.reported.includes(x.id);
                return (
                  <section key={x.id} className={`card mock-review ${ok ? 'ok' : 'bad'}`}>
                    <div className="row" style={{ gap: 6 }}>
                      <span className={`chip ${ok ? 'ok' : 'bad'}`}>{ok ? 'Correct' : active.picked[i] === null ? 'Not answered' : 'Wrong'}</span>
                      <span className="chip">Q{i + 1} · {TYPE_LABEL[x.type]}</span>
                      {active.level === 'mixed' && <span className="chip">{LEVEL_LABEL[x.level]}</span>}
                      <span className="spacer" />
                      <button type="button" className="btn sm ghost" disabled={reported}
                        onClick={() => { set({ reported: [...active.reported, x.id] }); persist((st) => ({ ...st, reported: [...st.reported, x.id].slice(-500) })); }}>
                        <Icon name="flag" size={13} /> {reported ? 'Reported' : 'Report wrong question'}
                      </button>
                    </div>
                    <p className="mock-q">{x.question}</p>
                    {x.code && <pre className="bq-pre">{x.code}</pre>}
                    <ul className="mock-answers">
                      {x.options.map((o, j) => (
                        <li key={j} className={j === x.answer ? 'right' : j === active.picked[i] ? 'wrong' : ''}>
                          <span className="mock-letter">{String.fromCharCode(65 + j)}</span>
                          <span>{o}</span>
                          {j === x.answer && <span className="chip ok">Correct answer</span>}
                          {j === active.picked[i] && j !== x.answer && <span className="chip bad">Your answer</span>}
                        </li>
                      ))}
                    </ul>
                    <div className="bq-blk bolo"><b>Explanation:</b> {x.explanation}</div>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </main>
    );
  }

  // ─── Topic list ───
  const started = ALL_SUBS.filter((t) => (s.attempts[t.id] ?? []).length).length;
  const faang = ALL_SUBS.filter((t) => subStatus(s, t.id) === 'faang').length;
  const allAttempts = Object.entries(s.attempts).flatMap(([subId, xs]) => xs.map((a) => ({ subId, ...a }))).sort((a, b) => b.at.localeCompare(a.at));
  const last10 = allAttempts.slice(0, 10);
  const avg = last10.length ? Math.round(last10.reduce((n, a) => n + pct(a), 0) / last10.length) : null;
  const openMistakes = s.mistakes.filter((m) => !m.addedToBank).length;

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">Mock tests</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            10-question MCQ tests for every sub-topic and section, from Easy to FAANG level. Take any test as often as you like; questions you have seen are not repeated. Score {MOCK_PASS}% in Medium to unlock Hard.
          </p>
        </div>
        <span className="spacer" />
        {saved && <span className="chip ok">{saved}</span>}
        <label className="switch small">
          <input type="checkbox" checked={timerOn} onChange={(e) => { setTimerOn(e.target.checked); localStorage.setItem(TIMER_KEY, e.target.checked ? '1' : '0'); }} />
          Timer
        </label>
      </div>
      {error && <div className="alert error">{error}</div>}

      <div className="kpis" style={{ marginTop: 16 }}>
        <div className="kpi"><div className="kpi-label">Topics started</div><div className="kpi-value">{started}</div><div className="kpi-sub">of {ALL_SUBS.length} sub-topics</div></div>
        <div className="kpi"><div className="kpi-label">FAANG-ready</div><div className="kpi-value">{faang}</div><div className="kpi-sub">Hard passed</div></div>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => setTab('history')}><div className="kpi-label">Tests taken</div><div className="kpi-value">{allAttempts.length}</div><div className="kpi-sub">see history</div></button>
        <div className="kpi"><div className="kpi-label">Average</div><div className="kpi-value">{avg == null ? '–' : `${avg}%`}</div><div className="kpi-sub">last 10 tests</div></div>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => setTab('mistakes')}><div className="kpi-label">Mistakes</div><div className="kpi-value">{s.mistakes.length}</div><div className="kpi-sub">{openMistakes} not in revision</div></button>
      </div>

      <div className="tabs" role="tablist">
        {(['topics', 'mistakes', 'history'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {{ topics: 'Topics', mistakes: 'Mistakes', history: 'History' }[t]}
          </button>
        ))}
      </div>

      {tab === 'topics' && (
        <>
          <label className="input-icon" style={{ display: 'block', marginBottom: 12 }}>
            <Icon name="search" size={15} />
            <input className="input" placeholder="Search topics: polymorphism, HashMap, isolation, Kafka…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search topics" />
          </label>
          <div className="stack">
            {sections.map((sec) => {
              const isOpen = Boolean(query) || open.includes(sec.id);
              const ready = sec.subs.filter((t) => subStatus(s, t.id) === 'faang').length;
              const begun = sec.subs.filter((t) => (s.attempts[t.id] ?? []).length).length;
              return (
                <section key={sec.id} className="card mock-sec">
                  <button type="button" className="story-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter((x) => x !== sec.id) : [...open, sec.id])}>
                    <div className="list-main">
                      <div className="list-title">{sec.title}</div>
                      <div className="list-meta">{sec.subs.length} sub-topics · {begun} started · {ready} FAANG-ready</div>
                    </div>
                    <div className="bar mock-sec-bar" aria-hidden="true"><div style={{ width: `${(ready / sec.subs.length) * 100}%` }} /></div>
                    <Icon name={isOpen ? 'x' : 'plus'} size={16} />
                  </button>
                  {isOpen && !query && (() => {
                    const wid = sectionTestId(sec.id);
                    const wUnlocked = hardUnlocked(s, wid);
                    const wb = (l: MockLevel) => best(s, wid, l);
                    return (
                      <div className="mock-sub mock-whole">
                        <div className="mock-sub-main">
                          <div className="row" style={{ gap: 6 }}>
                            <b>Whole-section test</b>
                            {(['easy', 'medium', 'hard', 'mixed'] as MockLevel[]).map((l) => wb(l) == null ? null : (
                              <span key={l} className={`chip ${wb(l)! >= MOCK_PASS ? 'ok' : 'bad'}`}>{LEVEL_LABEL[l].split(' ')[0]} {wb(l)}%</span>
                            ))}
                          </div>
                          <div className="small muted">Questions from all {sec.subs.length} sub-topics of {sec.title}.</div>
                        </div>
                        <div className="mock-levels">
                          <button type="button" className="btn sm" onClick={() => start(wid, 'easy')}>Easy</button>
                          <button type="button" className="btn sm" onClick={() => start(wid, 'medium')}>Medium</button>
                          <button type="button" className={`btn sm${wUnlocked ? ' hard-btn' : ''}`} disabled={!wUnlocked} onClick={() => start(wid, 'hard')}
                            title={wUnlocked ? 'FAANG-level questions' : `Score ${MOCK_PASS}% in the section's Medium test to unlock`}>Hard</button>
                          <button type="button" className="btn sm ghost" disabled={!wUnlocked} onClick={() => start(wid, 'mixed')}>Mixed</button>
                        </div>
                      </div>
                    );
                  })()}
                  {isOpen && (
                    <ul className="mock-subs">
                      {sec.subs.map((t) => {
                        const st = subStatus(s, t.id);
                        const unlocked = hardUnlocked(s, t.id);
                        const b = (l: MockLevel) => best(s, t.id, l);
                        const scoreChip = (l: MockLevel, short: string) => {
                          const v = b(l);
                          return v == null ? null : <span className={`chip ${v >= MOCK_PASS ? 'ok' : 'bad'}`} title={`Best ${LEVEL_LABEL[l]} score`}>{short} {v}%</span>;
                        };
                        return (
                          <li key={t.id} className="mock-sub">
                            <div className="mock-sub-main">
                              <div className="row" style={{ gap: 6 }}>
                                <b>{t.title}</b>
                                <span className={`chip ${STATUS_CHIP[st]}`}>{STATUS_TEXT[st]}</span>
                                {scoreChip('easy', 'E')}{scoreChip('medium', 'M')}{scoreChip('hard', 'H')}{scoreChip('mixed', 'Mix')}
                              </div>
                              <div className="small muted">{t.points}</div>
                            </div>
                            <div className="mock-levels">
                              <button type="button" className="btn sm" onClick={() => start(t.id, 'easy')}>Easy</button>
                              <button type="button" className="btn sm" onClick={() => start(t.id, 'medium')}>Medium</button>
                              <button type="button" className={`btn sm${unlocked ? ' hard-btn' : ''}`} disabled={!unlocked} onClick={() => start(t.id, 'hard')}
                                title={unlocked ? 'FAANG-level questions' : `Score ${MOCK_PASS}% in Medium to unlock`}>
                                {unlocked ? 'Hard' : <><Icon name="alert" size={12} /> Hard</>}
                              </button>
                              <button type="button" className="btn sm ghost" disabled={!unlocked} onClick={() => start(t.id, 'mixed')}
                                title={unlocked ? 'Easy, Medium and Hard together' : `Score ${MOCK_PASS}% in Medium to unlock`}>Mixed</button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
            {!sections.length && <div className="empty">No topics match “{query}”.</div>}
          </div>
        </>
      )}

      {tab === 'mistakes' && (
        <section className="stack">
          {s.mistakes.length > 0 && (
            <div className="row">
              <span className="muted small">Questions you got wrong, newest first.</span>
              <span className="spacer" />
              <button type="button" className="btn sm" disabled={!openMistakes} onClick={() => addToRevision(s.mistakes)}><Icon name="plus" size={14} /> Add all to revision</button>
            </div>
          )}
          {!s.mistakes.length && <div className="empty">No mistakes yet. Wrong answers from your tests will appear here.</div>}
          {s.mistakes.slice(0, 60).map((m) => {
            const sub = subById(m.subId);
            return (
              <section key={m.id} className="card mock-review bad">
                <div className="row" style={{ gap: 6 }}>
                  <span className="chip">{sub?.title ?? m.subId}</span>
                  <span className="chip">{LEVEL_LABEL[m.level]}</span>
                  <span className="small muted">{new Date(m.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                  <span className="spacer" />
                  {m.addedToBank ? <span className="chip ok">In revision</span> : <button type="button" className="btn sm" onClick={() => addToRevision([m])}><Icon name="plus" size={13} /> Add to revision</button>}
                  <button type="button" className="btn sm ghost danger" aria-label="Remove" onClick={() => persist((st) => ({ ...st, mistakes: st.mistakes.filter((x) => x.id !== m.id) }))}><Icon name="trash" size={13} /></button>
                </div>
                <p className="mock-q">{m.question}</p>
                {m.code && <pre className="bq-pre">{m.code}</pre>}
                <ul className="mock-answers">
                  {m.options.map((o, j) => (
                    <li key={j} className={j === m.answer ? 'right' : j === m.picked ? 'wrong' : ''}>
                      <span className="mock-letter">{String.fromCharCode(65 + j)}</span><span>{o}</span>
                      {j === m.answer && <span className="chip ok">Correct answer</span>}
                      {j === m.picked && j !== m.answer && <span className="chip bad">Your answer</span>}
                    </li>
                  ))}
                </ul>
                <div className="bq-blk bolo"><b>Explanation:</b> {m.explanation}</div>
              </section>
            );
          })}
        </section>
      )}

      {tab === 'history' && (
        <section className="card">
          {!allAttempts.length && <div className="empty">No tests taken yet.</div>}
          <ul className="list">
            {allAttempts.slice(0, 50).map((a, i) => {
              const sub = subById(a.subId);
              return (
                <li key={i} className="list-item">
                  <div className="list-main">
                    <div className="list-title">{sub?.title ?? a.subId}</div>
                    <div className="list-meta">{sub?.sectionTitle} · {LEVEL_LABEL[a.level]} · {new Date(a.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {mmss(a.seconds * 1000)}{a.timedOut ? ' · time ran out' : ''}</div>
                  </div>
                  <span className={`chip ${pct(a) >= MOCK_PASS ? 'ok' : 'bad'}`}>{a.score}/{a.total}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
