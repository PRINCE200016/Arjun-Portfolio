'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Icon from '@/components/Icon';
import { api, loadApplications, loadOverrides, saveApplication, STATUS_META, uid } from '@/lib/client';
import { dayKey, daysBetween } from '@/lib/bank';
import { useBank } from '@/lib/useBank';
import type { Application, ChecklistItem, InterviewLogEntry, PrepPack, ProfileOverrides } from '@/lib/types';

const DEFAULT_CHECKLIST = [
  'Re-read the job description and map each required skill to a project',
  'Say "Tell me about yourself" out loud twice (60-90 seconds)',
  'Revise 2 STAR stories that fit this company',
  'Do one timed OA practice (2 problems)',
  'Prepare 2 questions to ask the interviewer',
  'Test laptop, camera, mic and internet; keep water and a notebook ready',
];

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export default function PackPageWrapper() {
  return <Suspense fallback={<main className="container"><p className="muted">Loading…</p></main>}><PackPage /></Suspense>;
}

function PackPage() {
  const params = useSearchParams();
  const { data: bankData, update: updateBank } = useBank();
  const [apps, setApps] = useState<Application[] | null>(null);
  const [overrides, setOverrides] = useState<ProfileOverrides>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [log, setLog] = useState({ date: dayKey(), round: '', asked: '', stuck: '', notes: '', outcome: 'pending' as InterviewLogEntry['outcome'] });
  const [msg, setMsg] = useState('');
  const latest = useRef<Application | null>(null);

  useEffect(() => {
    loadApplications().then(setApps).catch((e) => setError((e as Error).message));
    loadOverrides().then(setOverrides).catch(() => {});
  }, []);

  const id = params?.get('id') ?? '';
  const candidates = useMemo(
    () => (apps ?? []).filter((a) => ['applied', 'oa', 'interview', 'offer'].includes(a.status)).sort((a, b) => (a.interviewAt ?? '9').localeCompare(b.interviewAt ?? '9')),
    [apps]
  );
  const app = apps?.find((a) => a.id === id) ?? null;
  latest.current = app;

  const save = useCallback(async (fn: (a: Application) => Application) => {
    const cur = latest.current;
    if (!cur) return;
    const next = { ...fn(cur), updatedAt: new Date().toISOString() };
    latest.current = next;
    setApps((list) => (list ?? []).map((a) => (a.id === next.id ? next : a)));
    try {
      await saveApplication(next);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  if (!apps) return <main className="container"><p className="muted">{error || 'Loading…'}</p></main>;

  // ─── No job chosen: list the jobs in progress ───
  if (!app) {
    return (
      <main className="container">
        <h1 className="page-title">Prep packs</h1>
        <p className="page-sub">Preparation for each interview: likely questions, what to revise, a checklist and a log of each round.</p>
        <section className="card">
          {!candidates.length && <div className="empty">No applied jobs yet. Mark a job as Applied, Online test or Interview in Applications.</div>}
          <ul className="list">
            {candidates.map((a) => {
              const d = a.interviewAt ? daysBetween(dayKey(), dayKey(new Date(a.interviewAt))) : null;
              return (
                <li key={a.id}>
                  <Link href={`/pack?id=${a.id}`} className="list-item row-link">
                    <div className="list-main">
                      <div className="list-title">{a.company} · {a.title}</div>
                      <div className="list-meta">{STATUS_META[a.status].label}{a.prepPack ? ' · prep pack ready' : ''}</div>
                    </div>
                    {d != null && d >= 0 && <span className={`chip ${d <= 2 ? 'bad' : 'warn'}`}>{d === 0 ? 'Today' : `in ${d} days`}</span>}
                    <Icon name="arrow" size={15} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    );
  }

  const pack = app.prepPack;
  const checklist: ChecklistItem[] = app.prepChecklist ?? DEFAULT_CHECKLIST.map((text, i) => ({ id: `d${i}`, text, done: false }));
  const doneCount = checklist.filter((c) => c.done).length;
  const daysLeft = app.interviewAt ? daysBetween(dayKey(), dayKey(new Date(app.interviewAt))) : null;
  const sectionTitle = new Map((bankData?.sections ?? []).map((s) => [s.id, s.title.replace(/^\d+\.\s*/, '')]));

  const generate = async () => {
    setError('');
    setBusy(true);
    try {
      const r = await api<{ pack: PrepPack }>('/api/prep-pack', {
        app: { company: app.company, title: app.title, location: app.location, jobText: app.jobText }, overrides,
      });
      await save((a) => {
        const existing = a.prepChecklist ?? DEFAULT_CHECKLIST.map((text, i) => ({ id: `d${i}`, text, done: false }));
        const have = new Set(existing.map((c) => c.text.toLowerCase()));
        const extra = r.pack.checklist.filter((t) => !have.has(t.toLowerCase())).map((text) => ({ id: uid(), text, done: false }));
        return { ...a, prepPack: r.pack, prepChecklist: [...existing, ...extra] };
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const setChecklist = (items: ChecklistItem[]) => save((a) => ({ ...a, prepChecklist: items }));

  const addLog = () => {
    const entry: InterviewLogEntry = {
      id: uid(), date: log.date, round: log.round.trim() || 'Interview round', asked: lines(log.asked), stuck: lines(log.stuck), notes: log.notes.trim(), outcome: log.outcome,
    };
    if (!entry.asked.length && !entry.stuck.length && !entry.notes) return;
    save((a) => ({ ...a, interviewLog: [entry, ...(a.interviewLog ?? [])] }));
    setLog({ date: dayKey(), round: '', asked: '', stuck: '', notes: '', outcome: 'pending' });
  };

  const sendToBank = (entry: InterviewLogEntry) => {
    const today = dayKey();
    updateBank((st) => {
      const custom = [...st.custom];
      const cards = { ...st.cards };
      for (const q of entry.stuck) {
        const cid = `X${uid()}`;
        custom.unshift({ id: cid, q, answer: '', source: `${app.company} · ${entry.round}`, appId: app.id, createdAt: new Date().toISOString() });
        cards[cid] = { box: 0, due: today, first: '', last: '', seen: 0, lapses: 0 };
      }
      return { ...st, custom, cards };
    });
    save((a) => ({ ...a, interviewLog: (a.interviewLog ?? []).map((x) => (x.id === entry.id ? { ...x, addedToBank: true } : x)) }));
    setMsg(`${entry.stuck.length} question${entry.stuck.length === 1 ? '' : 's'} added to your revision (Question bank → My questions).`);
    setTimeout(() => setMsg(''), 5000);
  };

  return (
    <main className="container">
      <div className="row">
        <div style={{ minWidth: 0 }}>
          <Link href="/tracker" className="small muted row-link">← Applications</Link>
          <h1 className="page-title" style={{ marginTop: 4 }}>{app.company} · {app.title}</h1>
          <div className="row" style={{ gap: 6 }}>
            <span className="chip">{STATUS_META[app.status].label}</span>
            {app.location && <span className="small muted">{app.location}</span>}
          </div>
        </div>
        <span className="spacer" />
        {app.url && <a className="btn sm" href={app.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={14} /> Job post</a>}
      </div>
      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert info">{msg}</div>}

      <div className="kpis" style={{ marginTop: 16 }}>
        <div className="kpi">
          <label className="kpi-label" htmlFor="ivd">Interview / test date</label>
          <input id="ivd" type="date" className="input" style={{ marginTop: 6 }} value={app.interviewAt ? dayKey(new Date(app.interviewAt)) : ''}
            onChange={(e) => save((a) => ({ ...a, interviewAt: e.target.value ? new Date(`${e.target.value}T10:00:00`).toISOString() : undefined }))} />
        </div>
        <div className="kpi">
          <div className="kpi-label">Countdown</div>
          <div className="kpi-value">{daysLeft == null ? '–' : daysLeft < 0 ? 'Done' : daysLeft === 0 ? 'Today' : `${daysLeft}d`}</div>
          <div className="kpi-sub">{daysLeft == null ? 'set the date' : daysLeft < 0 ? 'date has passed' : 'days left'}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Checklist</div>
          <div className="kpi-value">{doneCount}/{checklist.length}</div>
          <div className="bar" style={{ margin: '6px 0 0' }}><div style={{ width: `${checklist.length ? (doneCount / checklist.length) * 100 : 0}%` }} /></div>
        </div>
      </div>

      <div className="dash-grid">
        <div className="stack">
          <section className="card">
            <div className="row">
              <h2 style={{ margin: 0 }}><Icon name="spark" size={17} /> Prep pack</h2>
              <span className="spacer" />
              <button type="button" className={`btn sm${pack ? '' : ' primary'}`} disabled={busy} onClick={generate}>
                {busy ? <><span className="spinner" /> Preparing…</> : pack ? <><Icon name="refresh" size={14} /> Regenerate</> : <><Icon name="wand" size={14} /> Generate prep pack</>}
              </button>
            </div>
            {!pack && !busy && <p className="help">Built from the job description and your projects: likely technical and behavioral questions, what to revise first, and questions to ask the interviewer.</p>}
            {!app.jobText && <div className="alert warn">This job has no saved description, so the pack will be generic. Add the job text in Resume Studio for a better pack.</div>}
            {pack && (
              <div className="stack" style={{ marginTop: 12 }}>
                <p style={{ margin: 0 }}>{pack.overview}</p>
                {pack.revise.length > 0 && (
                  <div>
                    <h3 className="card-title">Revise first</h3>
                    <ul className="list">
                      {pack.revise.map((r) => (
                        <li key={r.sectionId}>
                          <Link href={`/bank?sec=${r.sectionId}&tab=revise`} className="list-item row-link">
                            <div className="list-main"><div className="list-title">{sectionTitle.get(r.sectionId) ?? r.sectionId}</div><div className="list-meta" style={{ whiteSpace: 'normal' }}>{r.why}</div></div>
                            <Icon name="arrow" size={15} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <h3 className="card-title">Likely technical questions</h3>
                  <ol className="pack-list">
                    {pack.technical.map((t, i) => (
                      <li key={i}>
                        <b>{t.question}</b>
                        <div className="small muted">{t.hint}{t.sectionId && <> · <Link href={`/bank?sec=${t.sectionId}`}>{sectionTitle.get(t.sectionId) ?? t.sectionId}</Link></>}</div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3 className="card-title">Behavioral</h3>
                  <ol className="pack-list">
                    {pack.behavioral.map((b, i) => <li key={i}><b>{b.question}</b><div className="small muted">Use: {b.story}</div></li>)}
                  </ol>
                  <Link href="/stories" className="btn sm ghost"><Icon name="arrow" size={14} /> Open STAR stories</Link>
                </div>
                {pack.process.length > 0 && (
                  <div>
                    <h3 className="card-title">Interview process</h3>
                    <ul className="pack-list">{pack.process.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  </div>
                )}
                {pack.questionsToAsk.length > 0 && (
                  <div>
                    <h3 className="card-title">Questions to ask them</h3>
                    <ul className="pack-list">{pack.questionsToAsk.map((p, i) => <li key={i}>{p}</li>)}</ul>
                  </div>
                )}
                <p className="help" style={{ margin: 0 }}>Generated {new Date(pack.createdAt).toLocaleString()}. Company process is general knowledge; confirm it with the recruiter.</p>
              </div>
            )}
          </section>

          <section className="card">
            <h2><Icon name="mail" size={17} /> Interview log</h2>
            <p className="help" style={{ marginTop: -6 }}>Write this right after each round. Questions you got stuck on can be added to your revision queue in one click.</p>
            <div className="form-grid">
              <div className="field"><label className="label" htmlFor="lgd">Date</label><input id="lgd" type="date" className="input" value={log.date} onChange={(e) => setLog({ ...log, date: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="lgr">Round</label><input id="lgr" className="input" placeholder="e.g. OA, Technical 1, HR" value={log.round} onChange={(e) => setLog({ ...log, round: e.target.value })} /></div>
            </div>
            <div className="field" style={{ marginTop: 10 }}><label className="label" htmlFor="lga">Questions asked (one per line)</label>
              <textarea id="lga" className="textarea" rows={3} value={log.asked} onChange={(e) => setLog({ ...log, asked: e.target.value })} /></div>
            <div className="field" style={{ marginTop: 10 }}><label className="label" htmlFor="lgs">Where I got stuck (one per line)</label>
              <textarea id="lgs" className="textarea" rows={3} value={log.stuck} onChange={(e) => setLog({ ...log, stuck: e.target.value })} /></div>
            <div className="field" style={{ marginTop: 10 }}><label className="label" htmlFor="lgn">Notes</label>
              <textarea id="lgn" className="textarea" rows={2} placeholder="Interviewer, what went well, what to improve" value={log.notes} onChange={(e) => setLog({ ...log, notes: e.target.value })} /></div>
            <div className="row" style={{ marginTop: 10 }}>
              <select className="select" style={{ maxWidth: 180 }} value={log.outcome} onChange={(e) => setLog({ ...log, outcome: e.target.value as InterviewLogEntry['outcome'] })} aria-label="Outcome">
                <option value="pending">Result pending</option><option value="passed">Cleared</option><option value="failed">Not cleared</option>
              </select>
              <button type="button" className="btn primary" onClick={addLog}><Icon name="plus" size={15} /> Save round</button>
            </div>

            {(app.interviewLog ?? []).map((e) => (
              <div key={e.id} className="log-entry">
                <div className="row">
                  <b>{e.round}</b><span className="small muted">{e.date}</span>
                  <select className="select" style={{ maxWidth: 150, marginLeft: 'auto' }} value={e.outcome} aria-label="Outcome"
                    onChange={(ev) => save((a) => ({ ...a, interviewLog: (a.interviewLog ?? []).map((x) => (x.id === e.id ? { ...x, outcome: ev.target.value as InterviewLogEntry['outcome'] } : x)) }))}>
                    <option value="pending">Result pending</option><option value="passed">Cleared</option><option value="failed">Not cleared</option>
                  </select>
                  <button type="button" className="btn sm ghost danger" aria-label="Delete round" onClick={() => { if (confirm('Delete this round?')) save((a) => ({ ...a, interviewLog: (a.interviewLog ?? []).filter((x) => x.id !== e.id) })); }}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>
                {e.asked.length > 0 && <><div className="label" style={{ marginTop: 8 }}>Asked</div><ul className="pack-list">{e.asked.map((q, i) => <li key={i}>{q}</li>)}</ul></>}
                {e.stuck.length > 0 && (
                  <>
                    <div className="label" style={{ marginTop: 8 }}>Stuck on</div>
                    <ul className="pack-list">{e.stuck.map((q, i) => <li key={i}>{q}</li>)}</ul>
                    {e.addedToBank
                      ? <span className="chip ok">Added to revision</span>
                      : <button type="button" className="btn sm" onClick={() => sendToBank(e)}><Icon name="plus" size={14} /> Add to my revision</button>}
                  </>
                )}
                {e.notes && <p className="small" style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{e.notes}</p>}
              </div>
            ))}
          </section>
        </div>

        <section className="card">
          <h2><Icon name="check" size={17} /> Checklist</h2>
          <ul className="pack-check">
            {checklist.map((c) => (
              <li key={c.id}>
                <label className="row" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  <input type="checkbox" checked={c.done} onChange={() => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />
                  <span className={c.done ? 'done' : ''}>{c.text}</span>
                </label>
                <button type="button" className="icon-btn" aria-label="Remove item" onClick={() => setChecklist(checklist.filter((x) => x.id !== c.id))}><Icon name="x" size={14} /></button>
              </li>
            ))}
          </ul>
          <div className="row" style={{ marginTop: 10, flexWrap: 'nowrap' }}>
            <input className="input" placeholder="Add a task" value={newItem} onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && newItem.trim()) { setChecklist([...checklist, { id: uid(), text: newItem.trim(), done: false }]); setNewItem(''); } }} aria-label="New task" />
            <button type="button" className="btn" disabled={!newItem.trim()} onClick={() => { setChecklist([...checklist, { id: uid(), text: newItem.trim(), done: false }]); setNewItem(''); }}>Add</button>
          </div>
        </section>
      </div>
    </main>
  );
}
