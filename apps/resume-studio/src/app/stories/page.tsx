'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { api, loadOverrides, storageMode, storeGet, storeSet, uid } from '@/lib/client';
import { LEADERSHIP_PRINCIPLES, starterStories, storyComplete, type StarFeedback, type StarStory, type StoriesState } from '@/lib/bank';
import type { ProfileOverrides } from '@/lib/types';

const PARTS: { key: 'situation' | 'task' | 'action' | 'result'; label: string; hint: string; rows: number }[] = [
  { key: 'situation', label: 'Situation', hint: 'One or two lines: where, when, and what the problem was.', rows: 3 },
  { key: 'task', label: 'Task', hint: 'Your own responsibility in it.', rows: 2 },
  { key: 'action', label: 'Action', hint: 'The longest part: what you did, step by step. Say "I", not "we".', rows: 6 },
  { key: 'result', label: 'Result', hint: 'A measurable or clear outcome, and what you learned.', rows: 3 },
];

export default function StoriesPage() {
  const [st, setSt] = useState<StoriesState | null>(null);
  const [overrides, setOverrides] = useState<ProfileOverrides>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const latest = useRef<StoriesState | null>(null);

  useEffect(() => {
    storeGet<StoriesState>('stories')
      .then((x) => {
        const s = x && x.version === 1 && Array.isArray(x.stories) ? x : { version: 1 as const, stories: starterStories() };
        latest.current = s;
        setSt(s);
      })
      .catch((e) => setError((e as Error).message));
    loadOverrides().then(setOverrides).catch(() => {});
  }, []);

  const persist = useCallback(async (fn: (s: StoriesState) => StoriesState) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    latest.current = next;
    setSt(next);
    try {
      await storeSet('stories', next);
      setSaved(storageMode() === 'cloud' ? 'Saved to cloud' : 'Saved in this browser');
      setTimeout(() => setSaved(''), 1500);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const patch = (id: string, p: Partial<StarStory>) =>
    persist((s) => ({ ...s, stories: s.stories.map((x) => (x.id === id ? { ...x, ...p, updatedAt: new Date().toISOString() } : x)) }));

  const getFeedback = async (story: StarStory) => {
    setError('');
    setBusy(story.id);
    try {
      const r = await api<{ feedback: StarFeedback }>('/api/star', { story, language: 'english', overrides });
      await persist((s) => ({ ...s, stories: s.stories.map((x) => (x.id === story.id ? { ...x, feedback: r.feedback } : x)) }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!st) return <main className="container"><p className="muted">{error || 'Loading your stories…'}</p></main>;

  const ready = st.stories.filter((x) => (x.feedback?.score ?? 0) >= 7).length;
  const covered = new Set(st.stories.filter(storyComplete).flatMap((x) => x.principles));

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">STAR stories</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            Your real stories for behavioral rounds. Six strong stories cover most questions.
          </p>
        </div>
        <span className="spacer" />
        {saved && <span className="chip ok">{saved}</span>}
        <button type="button" className="btn sm" onClick={() => {
          const id = uid();
          persist((s) => ({ ...s, stories: [...s.stories, { id, title: 'New story', source: '', principles: [], situation: '', task: '', action: '', result: '', updatedAt: new Date().toISOString() }] }));
          setOpenId(id);
        }}><Icon name="plus" size={14} /> New story</button>
      </div>
      {error && <div className="alert error">{error}</div>}

      <div className="kpis" style={{ marginTop: 16 }}>
        <div className="kpi"><div className="kpi-label">Stories written</div><div className="kpi-value">{st.stories.filter(storyComplete).length}/{st.stories.length}</div><div className="kpi-sub">all 4 parts filled</div></div>
        <div className="kpi"><div className="kpi-label">Interview-ready</div><div className="kpi-value">{ready}</div><div className="kpi-sub">AI score 7+</div></div>
        <div className="kpi"><div className="kpi-label">Principles covered</div><div className="kpi-value">{covered.size}/{LEADERSHIP_PRINCIPLES.length}</div><div className="kpi-sub">Amazon LPs</div></div>
      </div>

      <div className="alert info">
        Write only what actually happened. If you don&apos;t remember an exact number, leave it out; the AI will not invent numbers and will show a [placeholder] instead.
      </div>

      <div className="stack">
        {st.stories.map((story) => {
          const open = openId === story.id;
          const fb = story.feedback;
          return (
            <section key={story.id} className="card">
              <button type="button" className="story-head" aria-expanded={open} onClick={() => setOpenId(open ? null : story.id)}>
                <div className="list-main">
                  <div className="list-title">{story.title}</div>
                  <div className="list-meta">{story.source || 'Source not set'}{story.principles.length ? ` · ${story.principles.join(', ')}` : ''}</div>
                </div>
                {storyComplete(story) ? <span className="chip ok">Written</span> : <span className="chip warn">To fill</span>}
                {fb && <span className={`chip ${fb.score >= 7 ? 'ok' : fb.score >= 5 ? 'warn' : 'bad'}`}>{fb.score}/10</span>}
                <Icon name={open ? 'x' : 'plus'} size={16} />
              </button>

              {open && (
                <div className="stack" style={{ marginTop: 12 }}>
                  <div className="form-grid">
                    <div className="field"><label className="label" htmlFor={`t${story.id}`}>Title</label>
                      <input id={`t${story.id}`} className="input" defaultValue={story.title} onBlur={(e) => e.target.value !== story.title && patch(story.id, { title: e.target.value })} /></div>
                    <div className="field"><label className="label" htmlFor={`s${story.id}`}>From (project or job)</label>
                      <input id={`s${story.id}`} className="input" defaultValue={story.source} onBlur={(e) => e.target.value !== story.source && patch(story.id, { source: e.target.value })} /></div>
                  </div>
                  <div>
                    <span className="label">Leadership principles this story shows</span>
                    <div className="row" style={{ gap: 6 }}>
                      {LEADERSHIP_PRINCIPLES.map((p) => {
                        const on = story.principles.includes(p);
                        return (
                          <button key={p} type="button" className={`chip lp-chip${on ? ' accent' : ''}`} aria-pressed={on}
                            onClick={() => patch(story.id, { principles: on ? story.principles.filter((x) => x !== p) : [...story.principles, p] })}>{p}</button>
                        );
                      })}
                    </div>
                  </div>
                  {PARTS.map((part) => (
                    <div key={part.key} className="field">
                      <label className="label" htmlFor={`${part.key}${story.id}`}>{part.label} <span className="help">· {part.hint}</span></label>
                      <textarea id={`${part.key}${story.id}`} className="textarea" rows={part.rows} defaultValue={story[part.key]}
                        onBlur={(e) => e.target.value !== story[part.key] && patch(story.id, { [part.key]: e.target.value })} />
                    </div>
                  ))}
                  <div className="row">
                    <button type="button" className="btn primary" disabled={busy === story.id} onClick={() => getFeedback(latest.current!.stories.find((x) => x.id === story.id)!)}>
                      {busy === story.id ? <><span className="spinner" /> Checking…</> : <><Icon name="spark" size={15} /> Get AI feedback</>}
                    </button>
                    <span className="spacer" />
                    <button type="button" className="btn ghost danger" onClick={() => { if (confirm('Delete this story?')) persist((s) => ({ ...s, stories: s.stories.filter((x) => x.id !== story.id) })); }}>
                      <Icon name="trash" size={14} /> Delete
                    </button>
                  </div>

                  {fb && (
                    <div className="story-fb">
                      <div className="row"><b>Feedback · {fb.score}/10</b><span className="small muted">{new Date(fb.at).toLocaleString()}</span></div>
                      {fb.tip && <div className="alert warn" style={{ margin: '8px 0' }}><b>Most important:</b> {fb.tip}</div>}
                      <ul className="checks">
                        {fb.checks.map((c, i) => (
                          <li key={i} className="story-check">
                            <span className={`chip ${c.status === 'pass' ? 'ok' : c.status === 'fail' ? 'bad' : 'warn'}`}>{c.status === 'pass' ? 'OK' : c.status === 'fail' ? 'Fix' : 'Improve'}</span>
                            <div><b>{c.label}</b><div className="small muted">{c.detail}</div></div>
                          </li>
                        ))}
                      </ul>
                      {fb.newNumbers.length > 0 && (
                        <div className="alert warn">The improved version uses numbers that are not in your story: {fb.newNumbers.join(', ')}. Remove them unless they are accurate.</div>
                      )}
                      <h3 className="card-title" style={{ marginTop: 12 }}>Improved version</h3>
                      {PARTS.map((part) => (
                        <div key={part.key} className="story-improved">
                          <b>{part.label}:</b> {fb.improved[part.key]}
                        </div>
                      ))}
                      <div className="row" style={{ marginTop: 8 }}>
                        <button type="button" className="btn sm" onClick={() => {
                          if (confirm('Replace your text with the improved version? Check the [placeholders] after.')) {
                            setOpenId(null);
                            patch(story.id, { ...fb.improved });
                            setTimeout(() => setOpenId(story.id), 0);
                          }
                        }}>Use improved version</button>
                      </div>
                      {fb.followUps.length > 0 && (
                        <>
                          <h3 className="card-title" style={{ marginTop: 12 }}>Follow-up questions to prepare</h3>
                          <ul>{fb.followUps.map((q, i) => <li key={i}>{q}</li>)}</ul>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
