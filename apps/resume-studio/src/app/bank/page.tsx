'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { AnswerPanel, plainQ, problemName, QuestionAnswer, QuestionHead, ReviewButtons } from '@/components/BankCard';
import { uid } from '@/lib/client';
import {
  cardStatus, countRevision, dayKey, dsaDue, isDue, markDsa, markRead, review, todayQueue, type BankQuestion, type BankState, type CardStatus,
} from '@/lib/bank';
import { useBank, useQueryParams } from '@/lib/useBank';

type Tab = 'revise' | 'browse' | 'dsa' | 'mine';
const TABS: { id: Tab; label: string }[] = [
  { id: 'revise', label: 'Revise today' },
  { id: 'browse', label: 'Browse all' },
  { id: 'dsa', label: 'DSA tracker' },
  { id: 'mine', label: 'My questions' },
];

export default function BankPage() {
  const { data, state: s, update, error, saved } = useBank();
  const params = useQueryParams();
  const [tab, setTab] = useState<Tab>('revise');
  const [sec, setSec] = useState('all');
  const [status, setStatus] = useState<'all' | CardStatus | 'due'>('all');

  useEffect(() => {
    if (!params) return;
    const t = params.get('tab') as Tab | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
    if (params.get('sec')) setSec(params.get('sec')!);
    const st = params.get('status');
    if (st && ['new', 'learning', 'known', 'weak', 'due'].includes(st)) { setStatus(st as CardStatus); if (!t) setTab('browse'); }
  }, [params]);

  const sectionTitle = useMemo(() => new Map((data?.sections ?? []).map((x) => [x.id, x.title.replace(/^\d+\.\s*/, '')])), [data]);

  if (!data || !s) return <main className="container"><p className="muted">{error || 'Loading the question bank…'}</p></main>;

  const today = dayKey();
  const all = data.questions;
  const known = all.filter((q) => cardStatus(s.cards[q.id]) === 'known').length;
  const weak = all.filter((q) => cardStatus(s.cards[q.id]) === 'weak').length;
  const q0 = todayQueue(s, all.map((q) => q.id), today);
  const customDue = s.custom.filter((c) => isDue(s.cards[c.id], today)).length;
  const dsaQs = all.filter((q) => q.sec === 'dsa');
  const dsaSolved = dsaQs.filter((q) => (s.dsa[q.id]?.solves ?? 0) > 0).length;
  const dsaDueN = dsaQs.filter((q) => dsaDue(s.dsa[q.id], today)).length;

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">Question bank</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            {all.length} interview questions with explanations and model answers. Questions you rate as weak come back sooner.
          </p>
        </div>
        <span className="spacer" />
        {saved && <span className="chip ok">{saved}</span>}
        <a className="btn sm ghost" href="/interview-book/index.html"><Icon name="bookmark" size={14} /> Read as a book</a>
      </div>
      {error && <div className="alert error">{error}</div>}

      <div className="kpis" style={{ marginTop: 16 }}>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => setTab('revise')}>
          <div className="kpi-label">Due today</div><div className="kpi-value">{q0.due.length + customDue}</div><div className="kpi-sub">+ {q0.fresh.length} new</div>
        </button>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => { setTab('browse'); setStatus('known'); }}>
          <div className="kpi-label">Known</div><div className="kpi-value">{known}</div><div className="kpi-sub">of {all.length} questions</div>
        </button>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => { setTab('browse'); setStatus('weak'); }}>
          <div className="kpi-label">Weak</div><div className="kpi-value">{weak}</div><div className="kpi-sub">need revision</div>
        </button>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => setTab('dsa')}>
          <div className="kpi-label">DSA solved</div><div className="kpi-value">{dsaSolved}/{dsaQs.length}</div><div className="kpi-sub">{dsaDueN ? `${dsaDueN} to re-solve` : 'nothing to re-solve'}</div>
        </button>
        <button type="button" className="kpi kpi-link kpi-btn" onClick={() => setTab('mine')}>
          <div className="kpi-label">My questions</div><div className="kpi-value">{s.custom.length}</div><div className="kpi-sub">{customDue ? `${customDue} due` : 'from your interviews'}</div>
        </button>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'revise' && <Revise s={s} update={update} all={all} sectionTitle={sectionTitle} sections={data.sections} />}
      {tab === 'browse' && (
        <Browse s={s} update={update} all={all} sectionTitle={sectionTitle} sections={data.sections}
          sec={sec} setSec={setSec} status={status} setStatus={setStatus} />
      )}
      {tab === 'dsa' && <DsaTracker s={s} update={update} qs={dsaQs} />}
      {tab === 'mine' && <MyQuestions s={s} update={update} />}
    </main>
  );
}

interface Common {
  s: BankState;
  update: (fn: (s: BankState) => BankState) => void;
}

// ─── Revise today: one card at a time ──────────────────────────────
function Revise({ s, update, all, sectionTitle, sections }: Common & {
  all: BankQuestion[]; sectionTitle: Map<string, string>; sections: { id: string; title: string; count: number }[];
}) {
  const today = dayKey();
  const [sec, setSec] = useState('all');
  const [show, setShow] = useState(false);
  const [extra, setExtra] = useState(0);
  const [done, setDone] = useState<string[]>([]); // reviewed in this sitting

  const pool = all.filter((q) => sec === 'all' || q.sec === sec);
  const custom = sec === 'all' ? s.custom.filter((c) => isDue(s.cards[c.id], today)) : [];
  const q = todayQueue({ ...s, settings: { newPerDay: s.settings.newPerDay + extra } }, pool.map((x) => x.id), today);
  // Keep cards answered "Revise" today out of this sitting, so the queue moves forward.
  const queue = [...custom.map((c) => c.id), ...q.due, ...q.fresh].filter((id) => !done.includes(id));
  const id = queue[0];
  const book = all.find((x) => x.id === id);
  const mine = s.custom.find((c) => c.id === id);

  const answer = (knew: boolean) => {
    if (!id) return;
    update((st) => review(st, id, knew, today));
    setDone((d) => [...d, id]);
    setShow(false);
  };

  return (
    <section className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <select className="select" style={{ maxWidth: 280 }} value={sec} aria-label="Section" onChange={(e) => { setSec(e.target.value); setShow(false); }}>
          <option value="all">All sections</option>
          {sections.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
        <span className="spacer" />
        <span className="small muted">{queue.length} left · {done.length} done in this sitting</span>
        <label className="small muted row" style={{ gap: 6 }}>
          New per day
          <select className="select" style={{ width: 72 }} value={s.settings.newPerDay}
            onChange={(e) => update((st) => ({ ...st, settings: { ...st.settings, newPerDay: Number(e.target.value) } }))}>
            {[5, 10, 15, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {!id && (
        <div className="empty">
          <p style={{ margin: '0 0 10px' }}><b>You&apos;re done for today.</b> Questions due tomorrow will appear here.</p>
          <button type="button" className="btn" onClick={() => setExtra((n) => n + 10)}><Icon name="plus" size={15} /> Add 10 new questions</button>
        </div>
      )}

      {book && (
        <div className="bq-card">
          <QuestionHead q={book} card={s.cards[book.id]} sectionTitle={sectionTitle.get(book.sec)} />
          {!show && <p className="help" style={{ margin: '10px 0' }}>Answer out loud first (about a minute), then reveal the answer.</p>}
          {show ? <QuestionAnswer q={book} /> : (
            <button type="button" className="btn primary" style={{ marginTop: 6 }} onClick={() => setShow(true)}><Icon name="eye" size={15} /> Show answer</button>
          )}
          {show && <ReviewButtons onKnew={() => answer(true)} onRevise={() => answer(false)} />}
        </div>
      )}

      {mine && (
        <div className="bq-card">
          <div className="bq-head">
            <div className="row" style={{ gap: 6 }}><span className="chip accent">My question</span><span className="small muted">{mine.source}</span></div>
            <div className="bq-q">{mine.q}</div>
          </div>
          {show ? (
            <div className="bq-answer"><div className="bq-blk bolo">{mine.answer || <span className="muted">No answer written yet. Add one under My questions.</span>}</div></div>
          ) : (
            <button type="button" className="btn primary" style={{ marginTop: 6 }} onClick={() => setShow(true)}><Icon name="eye" size={15} /> Show answer</button>
          )}
          {show && <ReviewButtons onKnew={() => answer(true)} onRevise={() => answer(false)} />}
        </div>
      )}
    </section>
  );
}

// ─── Browse with search and filters ────────────────────────────────
function Browse({ s, update, all, sectionTitle, sections, sec, setSec, status, setStatus }: Common & {
  all: BankQuestion[]; sectionTitle: Map<string, string>; sections: { id: string; title: string; count: number }[];
  sec: string; setSec: (x: string) => void; status: 'all' | CardStatus | 'due'; setStatus: (x: 'all' | CardStatus | 'due') => void;
}) {
  const today = dayKey();
  const [query, setQuery] = useState('');
  const [lvl, setLvl] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);

  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((q) => {
      if (sec !== 'all' && q.sec !== sec) return false;
      if (lvl !== 'all' && q.lvl !== lvl) return false;
      const c = s.cards[q.id];
      if (status === 'due' ? !isDue(c, today) : status !== 'all' && cardStatus(c) !== status) return false;
      if (!words.length) return true;
      const hay = `${q.id} ${plainQ(q.q)} ${q.sub}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [all, sec, lvl, status, query, s.cards, today]);

  return (
    <section>
      <div className="filter-bar row" style={{ marginBottom: 12 }}>
        <label className="input-icon" style={{ flex: '1 1 240px' }}>
          <Icon name="search" size={15} />
          <input className="input" placeholder="Search: HashMap, deadlock, Kafka, J12…" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(30); }} aria-label="Search questions" />
        </label>
        <select className="select" style={{ maxWidth: 260 }} value={sec} onChange={(e) => setSec(e.target.value)} aria-label="Section">
          <option value="all">All sections</option>
          {sections.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.count})</option>)}
        </select>
        <select className="select" style={{ maxWidth: 150 }} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">Any status</option>
          <option value="due">Due today</option>
          <option value="new">New</option>
          <option value="learning">Learning</option>
          <option value="weak">Weak</option>
          <option value="known">Known</option>
        </select>
        <div className="seg" role="group" aria-label="Level">
          {(['all', 'easy', 'medium', 'hard'] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lvl === l} onClick={() => setLvl(l)}>{l === 'all' ? 'All' : l[0].toUpperCase() + l.slice(1)}</button>
          ))}
        </div>
      </div>
      <p className="small muted" style={{ margin: '0 0 8px' }}>{list.length} question{list.length === 1 ? '' : 's'}</p>
      {!list.length && <div className="empty">No questions match these filters.</div>}
      <div className="stack">
        {list.slice(0, limit).map((q) => {
          const isOpen = open === q.id;
          return (
            <div key={q.id} className={`card bq-item${isOpen ? ' open' : ''}`}>
              <button type="button" className="bq-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : q.id)}>
                <QuestionHead q={q} card={s.cards[q.id]} sectionTitle={sec === 'all' ? sectionTitle.get(q.sec) : undefined} />
              </button>
              {isOpen && (
                <AnswerPanel key={q.id} q={q} card={s.cards[q.id]}
                  onRead={() => update((st) => markRead(st, q.id))}
                  onHide={() => update((st) => countRevision(st, q.id))}
                  onRate={(knew) => update((st) => review(st, q.id, knew))} />
              )}
            </div>
          );
        })}
      </div>
      {list.length > limit && (
        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button type="button" className="btn" onClick={() => setLimit((n) => n + 30)}>Show more ({list.length - limit} left)</button>
        </div>
      )}
    </section>
  );
}

// ─── DSA tracker ───────────────────────────────────────────────────
function DsaTracker({ s, update, qs }: Common & { qs: BankQuestion[] }) {
  const today = dayKey();
  const [filter, setFilter] = useState<'all' | 'todo' | 'due' | 'solved'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const rows = qs.filter((q) => {
    const d = s.dsa[q.id];
    if (filter === 'todo') return !d || d.status === 'todo';
    if (filter === 'due') return dsaDue(d, today);
    if (filter === 'solved') return (d?.solves ?? 0) > 0;
    return true;
  });
  const fmt = (k?: string) => {
    if (!k) return '';
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  };

  return (
    <section className="card" style={{ padding: 0 }}>
      <div className="row" style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
        <div className="seg" role="group" aria-label="Filter">
          {(['all', 'todo', 'due', 'solved'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {{ all: 'All', todo: 'Not solved', due: 'Re-solve now', solved: 'Solved' }[f]}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <span className="help">Mark a problem as Solved and it returns for a from-scratch re-solve after 3, 7, 14 and 30 days.</span>
      </div>
      {!rows.length && <div className="empty" style={{ margin: 16 }}>Nothing here.</div>}
      <ul className="list dsa-list">
        {rows.map((q) => {
          const d = s.dsa[q.id];
          const due = dsaDue(d, today);
          return (
            <li key={q.id} className="dsa-row">
              <div className="list-item" style={{ padding: '10px 16px' }}>
                <span className={`status-dot${(d?.solves ?? 0) > 0 ? ' ok' : ''}`} aria-hidden="true" />
                <div className="list-main">
                  <button type="button" className="dsa-name" onClick={() => setOpen(open === q.id ? null : q.id)} aria-expanded={open === q.id}>
                    {problemName(q)}
                  </button>
                  <div className="list-meta">
                    {q.id} · {q.sub} · {q.lvl}
                    {d?.solves ? ` · solved ${d.solves}×` : ''}
                    {d?.status === 'solved' && d.due ? ` · re-solve ${d.due <= today ? 'now' : `on ${fmt(d.due)}`}` : ''}
                    {d?.status === 'solved' && !d.due ? ' · mastered' : ''}
                  </div>
                </div>
                {due && <span className="chip warn">Re-solve</span>}
                <div className="row dsa-actions" style={{ gap: 6 }}>
                  {q.practice && <a className="btn sm ghost" href={q.practice.url} target="_blank" rel="noopener noreferrer" title={`Open on ${q.practice.label}`}><Icon name="external" size={14} /> {q.practice.label.split(' ')[0]}</a>}
                  <button type="button" className="btn sm ok-btn" onClick={() => update((st) => markDsa(st, q.id, 'solved', today))}><Icon name="check" size={14} /> Solved</button>
                  <button type="button" className="btn sm ghost" onClick={() => update((st) => markDsa(st, q.id, 'redo', today))} title="Couldn't solve it; keep it in the re-solve list">Redo</button>
                </div>
              </div>
              {open === q.id && (
                <div style={{ padding: '0 16px 14px' }}>
                  <div className="bq-q" dangerouslySetInnerHTML={{ __html: q.q }} />
                  <details className="dsa-sol"><summary>Show approach and solution</summary><QuestionAnswer q={q} /></details>
                  {d && d.status !== 'todo' && (
                    <button type="button" className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => update((st) => markDsa(st, q.id, 'todo', today))}>Reset progress</button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ─── His own questions (also filled from the interview log) ─────────
function MyQuestions({ s, update }: Common) {
  const today = dayKey();
  const [q, setQ] = useState('');
  const [a, setA] = useState('');
  const [src, setSrc] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const add = () => {
    if (!q.trim()) return;
    const id = `X${uid()}`;
    update((st) => ({
      ...st,
      custom: [{ id, q: q.trim(), answer: a.trim(), source: src.trim() || 'Added by me', createdAt: new Date().toISOString() }, ...st.custom],
      cards: { ...st.cards, [id]: { box: 0, due: today, first: '', last: '', seen: 0, lapses: 0 } },
    }));
    setQ(''); setA('');
  };

  return (
    <section className="stack">
      <div className="card">
        <h2>Add a question</h2>
        <p className="help" style={{ marginTop: -6 }}>Add questions you were asked or got stuck on. They join your revision queue. Questions from a job&apos;s interview log are added here too.</p>
        <div className="stack">
          <textarea className="textarea" rows={2} placeholder="Question" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Question" />
          <textarea className="textarea" rows={3} placeholder="Answer / notes (optional)" value={a} onChange={(e) => setA(e.target.value)} aria-label="Answer" />
          <div className="row">
            <input className="input" style={{ flex: '1 1 200px' }} placeholder="Source, e.g. Amazon round 1" value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Source" />
            <button type="button" className="btn primary" onClick={add} disabled={!q.trim()}><Icon name="plus" size={15} /> Add</button>
          </div>
        </div>
      </div>
      {!s.custom.length && <div className="empty">No questions yet.</div>}
      {s.custom.map((c) => {
        const card = s.cards[c.id];
        return (
          <div key={c.id} className="card bq-item open">
            <div className="row" style={{ gap: 6 }}>
              <span className={`chip ${cardStatus(card) === 'known' ? 'ok' : cardStatus(card) === 'weak' ? 'bad' : 'info'}`}>
                {isDue(card, today) ? 'Due' : card ? `Next: ${card.due}` : 'New'}
              </span>
              <span className="small muted">{c.source}</span>
              <span className="spacer" />
              <button type="button" className="btn sm ghost" onClick={() => setEditing(editing === c.id ? null : c.id)}>{editing === c.id ? 'Done' : 'Edit'}</button>
              <button type="button" className="btn sm ghost danger" aria-label="Delete question"
                onClick={() => update((st) => { const cards = { ...st.cards }; delete cards[c.id]; return { ...st, custom: st.custom.filter((x) => x.id !== c.id), cards }; })}>
                <Icon name="trash" size={14} />
              </button>
            </div>
            {editing === c.id ? (
              <div className="stack" style={{ marginTop: 8 }}>
                <textarea className="textarea" rows={2} defaultValue={c.q} aria-label="Question"
                  onBlur={(e) => update((st) => ({ ...st, custom: st.custom.map((x) => (x.id === c.id ? { ...x, q: e.target.value } : x)) }))} />
                <textarea className="textarea" rows={4} defaultValue={c.answer} aria-label="Answer"
                  onBlur={(e) => update((st) => ({ ...st, custom: st.custom.map((x) => (x.id === c.id ? { ...x, answer: e.target.value } : x)) }))} />
              </div>
            ) : (
              <>
                <div className="bq-q">{c.q}</div>
                {c.answer && <div className="bq-blk bolo" style={{ whiteSpace: 'pre-wrap' }}>{c.answer}</div>}
              </>
            )}
            {isDue(card, today) && (
              <ReviewButtons compact onKnew={() => update((st) => review(st, c.id, true, today))} onRevise={() => update((st) => review(st, c.id, false, today))} />
            )}
          </div>
        );
      })}
    </section>
  );
}
