'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { api, loadOverrides, storageMode, storeGet, storeSet } from '@/lib/client';
import {
  emptyStudyState, neededPace, overallProgress, PASS_PERCENT, reminders, sectionById, sectionPassed,
  sectionProgress, sectionUnlocked, streak, STUDY_PLAN, STUDY_RESOURCES, todayKey, type StudyState, type TestAttempt,
} from '@/lib/studyPlan';
import type { McqQuestion } from '@/lib/studyAi';
import type { ProfileOverrides } from '@/lib/types';

interface ActiveTest {
  sectionId: string;
  questions: McqQuestion[];
  picked: (number | null)[];
  submitted: boolean;
}

const TEST_KEY = 'rs:study-test';

export default function InterviewPrepPage() {
  const [s, setS] = useState<StudyState | null>(null);
  const [overrides, setOverrides] = useState<ProfileOverrides>({});
  const [sectionId, setSectionId] = useState(STUDY_PLAN[0].id);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [help, setHelp] = useState<Record<string, { loading?: boolean; text?: string; doubt?: string; open?: boolean }>>({});
  const [test, setTest] = useState<ActiveTest | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  useEffect(() => {
    storeGet<StudyState>('study')
      .then((x) => {
        const st = x && x.version === 1 ? { ...emptyStudyState(), ...x, settings: { ...emptyStudyState().settings, ...x.settings } } : emptyStudyState();
        setS(st);
        // Open the first unlocked, unpassed section.
        const current = STUDY_PLAN.find((sec) => sectionUnlocked(st, sec.id) && !sectionPassed(st, sec.id));
        if (current) setSectionId(current.id);
      })
      .catch((e) => { setError((e as Error).message); setS(emptyStudyState()); });
    loadOverrides().then(setOverrides).catch(() => {});
    try {
      const raw = sessionStorage.getItem(TEST_KEY);
      if (raw) setTest(JSON.parse(raw) as ActiveTest);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try {
      if (test) sessionStorage.setItem(TEST_KEY, JSON.stringify(test));
      else sessionStorage.removeItem(TEST_KEY);
    } catch { /* ignore */ }
  }, [test]);

  const persist = useCallback(async (next: StudyState) => {
    setS(next);
    try {
      await storeSet('study', next);
      setSaved(storageMode() === 'cloud' ? 'Saved to cloud' : 'Saved in this browser');
      setTimeout(() => setSaved(''), 1500);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const sec = sectionById(sectionId)!;
  const o = useMemo(() => (s ? overallProgress(s) : null), [s]);
  const notes = useMemo(() => (s ? reminders(s) : []), [s]);

  if (!s || !o) return <main className="container"><p className="muted">{error || 'Loading your study plan…'}</p></main>;

  const today = todayKey();
  const pace = neededPace(s);
  const unlocked = sectionUnlocked(s, sec.id);
  const passed = sectionPassed(s, sec.id);
  const prog = sectionProgress(s, sec.id);
  const attempts = s.tests[sec.id] ?? [];
  const sectionRevise = s.revise.filter((id) => sec.topics.some((t) => t.id === id));
  const nextSection = STUDY_PLAN[STUDY_PLAN.findIndex((x) => x.id === sec.id) + 1];

  // ─── Actions ───
  const toggleTopic = (id: string) => {
    if (!unlocked) return;
    const next: StudyState = { ...s, done: { ...s.done }, activity: { ...s.activity } };
    const inRevise = s.revise.includes(id);
    if (s.done[id] && !inRevise) {
      delete next.done[id];
      next.activity[today] = Math.max(0, (next.activity[today] ?? 0) - 1);
    } else {
      next.done[id] = new Date().toISOString();
      next.revise = s.revise.filter((x) => x !== id);
      next.activity[today] = (next.activity[today] ?? 0) + 1;
    }
    persist(next);
  };

  const setSetting = <K extends keyof StudyState['settings']>(k: K, v: StudyState['settings'][K]) =>
    persist({ ...s, settings: { ...s.settings, [k]: v } });

  const setNote = (id: string, text: string) => setS({ ...s, notes: { ...s.notes, [id]: text } });

  const askHelp = async (topicId: string, doubt?: string) => {
    setHelp((h) => ({ ...h, [topicId]: { ...h[topicId], open: true, loading: true } }));
    try {
      const r = await api<{ text: string }>('/api/study', {
        kind: 'explain', sectionId: sec.id, topicId, doubt, language: s.settings.language, overrides,
      });
      setHelp((h) => ({ ...h, [topicId]: { ...h[topicId], loading: false, text: r.text, doubt: '' } }));
    } catch (e) {
      setHelp((h) => ({ ...h, [topicId]: { ...h[topicId], loading: false, text: `Could not load help: ${(e as Error).message}` } }));
    }
  };

  const startTest = async () => {
    setError('');
    setTestLoading(true);
    try {
      const last = attempts[attempts.length - 1];
      const focus = last && !last.passed ? last.weakTopics : [];
      const r = await api<{ questions: McqQuestion[] }>('/api/study', {
        kind: 'test', sectionId: sec.id, focusTopics: focus, language: s.settings.language, overrides,
      });
      setTest({ sectionId: sec.id, questions: r.questions, picked: r.questions.map(() => null), submitted: false });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTestLoading(false);
    }
  };

  const submitTest = () => {
    if (!test) return;
    const score = test.questions.filter((q, i) => test.picked[i] === q.answer).length;
    const total = test.questions.length;
    const ok = Math.round((score / total) * 100) >= PASS_PERCENT;
    const weakTopics = [...new Set(test.questions.filter((q, i) => test.picked[i] !== q.answer).map((q) => q.topicId))];
    const attempt: TestAttempt = { at: new Date().toISOString(), score, total, passed: ok, weakTopics };
    const next: StudyState = {
      ...s,
      tests: { ...s.tests, [test.sectionId]: [...(s.tests[test.sectionId] ?? []), attempt] },
      // On a fail, wrongly answered topics go back on the list until they are revised.
      revise: ok ? s.revise.filter((id) => !id.startsWith(`${test.sectionId}.`)) : [...new Set([...s.revise, ...weakTopics])],
    };
    persist(next);
    setTest({ ...test, submitted: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const testInThisSection = test && test.sectionId === sec.id ? test : null;
  const canTakeTest = unlocked && prog.complete && sectionRevise.length === 0;

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">Interview preparation</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            Study section by section. Finish every topic, then pass the mock test ({PASS_PERCENT}%+) to unlock the next section.
          </p>
        </div>
        <span className="spacer" />
        {saved && <span className="chip ok">{saved}</span>}
        <a className="btn sm primary" href="/interview-book/index.html">
          <Icon name="bookmark" size={14} /> Question bank
        </a>
        <a className="btn sm ghost" href="/interview-book/Interview_Question_Bank.pdf" download>
          <Icon name="download" size={14} /> PDF
        </a>
        <button type="button" className="btn sm ghost" onClick={() => setShowSettings(!showSettings)}>
          <Icon name="settings" size={14} /> Plan settings
        </button>
      </div>
      {error && <div className="alert error">{error}</div>}

      {/* ─── Overview ─── */}
      <div className="kpis" style={{ marginTop: 16 }}>
        <div className="kpi"><div className="kpi-label">Overall</div><div className="kpi-value">{o.percent}%</div><div className="kpi-sub">{o.done} of {o.total} topics</div></div>
        <div className="kpi"><div className="kpi-label">Topics left</div><div className="kpi-value">{o.left}</div><div className="kpi-sub">{s.revise.length ? `${s.revise.length} to revise` : 'nothing to revise'}</div></div>
        <div className="kpi"><div className="kpi-label">Tests passed</div><div className="kpi-value">{o.passed}/{o.sections}</div><div className="kpi-sub">sections cleared</div></div>
        <div className="kpi"><div className="kpi-label">Today</div><div className="kpi-value">{s.activity[today] ?? 0}/{s.settings.dailyGoal}</div><div className="kpi-sub">daily goal</div></div>
        <div className="kpi"><div className="kpi-label">Streak</div><div className="kpi-value">{streak(s)}</div><div className="kpi-sub">{pace ? `${pace.days} days to target` : 'days in a row'}</div></div>
      </div>
      <div className="bar" style={{ marginTop: -6 }}><div style={{ width: `${o.percent}%` }} /></div>

      {notes.length > 0 && (
        <div className="stack" style={{ marginBottom: 16 }}>
          {notes.map((n) => (
            <div key={n.text} className={`alert ${n.tone === 'warn' ? 'warn' : 'info'}`}>{n.text}</div>
          ))}
        </div>
      )}

      {showSettings && (
        <section className="card" style={{ marginBottom: 16 }}>
          <h2>Plan settings</h2>
          <div className="study-settings">
            <label>
              <span className="label">Interview / target date</span>
              <input type="date" className="input" value={s.settings.targetDate ?? ''} onChange={(e) => setSetting('targetDate', e.target.value || undefined)} />
            </label>
            <label>
              <span className="label">Daily goal (topics)</span>
              <input type="number" min={1} max={20} className="input" value={s.settings.dailyGoal}
                onChange={(e) => setSetting('dailyGoal', Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
            </label>
            <label>
              <span className="label">AI help language</span>
              <select className="select" value={s.settings.language} onChange={(e) => setSetting('language', e.target.value as 'english' | 'hinglish')}>
                <option value="hinglish">Hinglish</option>
                <option value="english">English</option>
              </select>
            </label>
            <label>
              <span className="label">Browser reminder after</span>
              <select className="select" value={s.settings.reminderHour} onChange={(e) => setSetting('reminderHour', Number(e.target.value))}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${h}:00`}</option>)}
              </select>
            </label>
          </div>
          <label className="row" style={{ gap: 8, marginTop: 12 }}>
            <input
              type="checkbox"
              checked={s.settings.browserReminders}
              onChange={async (e) => {
                const on = e.target.checked;
                if (on && 'Notification' in window && Notification.permission !== 'granted') {
                  const p = await Notification.requestPermission();
                  if (p !== 'granted') { setError('Notifications are blocked in this browser.'); return; }
                }
                setSetting('browserReminders', on);
              }}
            />
            <span>Send a browser notification if the daily goal is not reached after the reminder time (while Resume Studio is open in a tab).</span>
          </label>
        </section>
      )}

      <div className="study-layout">
        {/* ─── Section list ─── */}
        <nav className="card study-sections" aria-label="Sections">
          {STUDY_PLAN.map((x, i) => {
            const p = sectionProgress(s, x.id);
            const ok = sectionPassed(s, x.id);
            const open = sectionUnlocked(s, x.id);
            return (
              <button key={x.id} type="button" className={`study-sec${x.id === sec.id ? ' active' : ''}${open ? '' : ' locked'}`}
                onClick={() => setSectionId(x.id)}>
                <span className="study-sec-head">
                  <span className="muted small">{i + 1}.</span>
                  <span className="study-sec-title">{x.title}</span>
                  {ok ? <span className="chip ok small">Passed</span> : open ? null : <span className="chip small">Locked</span>}
                </span>
                <span className="bar" style={{ margin: '6px 0 0' }}><span style={{ display: 'block', height: '100%', width: `${(p.done / p.total) * 100}%`, background: ok ? 'var(--ok)' : 'var(--accent)' }} /></span>
                <span className="muted small">{p.done}/{p.total} topics</span>
              </button>
            );
          })}
        </nav>

        {/* ─── Section detail ─── */}
        <div className="stack">
          {!unlocked ? (
            <section className="card">
              <h2>{sec.title}</h2>
              <div className="alert info">
                Locked. Pass the mock test of the previous section to unlock it. You can see the topics below to plan ahead.
              </div>
              <ul style={{ paddingLeft: 20 }}>{sec.topics.map((t) => <li key={t.id} className="muted">{t.title}</li>)}</ul>
            </section>
          ) : (
            <>
              {/* Test result or test in progress first, so it is visible */}
              {testInThisSection && (
                <section className="card">
                  <h2>Mock test: {sec.title}</h2>
                  {testInThisSection.submitted && (() => {
                    const score = testInThisSection.questions.filter((q, i) => testInThisSection.picked[i] === q.answer).length;
                    const total = testInThisSection.questions.length;
                    const pct = Math.round((score / total) * 100);
                    const ok = pct >= PASS_PERCENT;
                    return (
                      <div className={`alert ${ok ? 'info' : 'warn'}`}>
                        <strong>{score}/{total} ({pct}%): {ok ? 'Passed!' : `Not passed (need ${PASS_PERCENT}%).`}</strong>{' '}
                        {ok
                          ? nextSection ? `"${nextSection.title}" is now unlocked.` : 'That was the last section. Well done!'
                          : 'The topics you got wrong are back on your list. Revise them, tick them again, then retake the test.'}
                        <div className="row" style={{ marginTop: 8, gap: 8 }}>
                          {ok && nextSection && <button type="button" className="btn sm primary" onClick={() => { setTest(null); setSectionId(nextSection.id); }}>Go to next section</button>}
                          <button type="button" className="btn sm" onClick={() => setTest(null)}>{ok ? 'Close' : 'Back to revision'}</button>
                        </div>
                      </div>
                    );
                  })()}
                  <ol className="study-quiz">
                    {testInThisSection.questions.map((q, qi) => (
                      <li key={qi}>
                        <p className="study-q">{q.question}</p>
                        <div className="stack" style={{ gap: 6 }}>
                          {q.options.map((opt, oi) => {
                            const picked = testInThisSection.picked[qi] === oi;
                            const done = testInThisSection.submitted;
                            const cls = done ? (oi === q.answer ? ' right' : picked ? ' wrong' : '') : picked ? ' picked' : '';
                            return (
                              <label key={oi} className={`study-opt${cls}`}>
                                <input type="radio" name={`q${qi}`} disabled={done} checked={picked}
                                  onChange={() => setTest({ ...testInThisSection, picked: testInThisSection.picked.map((p, i) => (i === qi ? oi : p)) })} />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                        {testInThisSection.submitted && <p className="muted small" style={{ marginTop: 6 }}>{q.explanation}</p>}
                      </li>
                    ))}
                  </ol>
                  {!testInThisSection.submitted && (
                    <div className="row">
                      <span className="muted small">{testInThisSection.picked.filter((p) => p !== null).length}/{testInThisSection.questions.length} answered</span>
                      <span className="spacer" />
                      <button type="button" className="btn ghost sm" onClick={() => { if (confirm('Quit this test? It will not count.')) setTest(null); }}>Quit</button>
                      <button type="button" className="btn primary" disabled={testInThisSection.picked.some((p) => p === null)} onClick={submitTest}>Submit test</button>
                    </div>
                  )}
                </section>
              )}

              <section className="card">
                <div className="row">
                  <h2 style={{ margin: 0 }}>{sec.title}</h2>
                  <span className="spacer" />
                  <span className="chip">{prog.done}/{prog.total} done</span>
                </div>
                <p className="muted small" style={{ marginTop: 4 }}>{sec.why}</p>
                {(STUDY_RESOURCES[sec.id]?.length ?? 0) > 0 && (
                  <details className="study-res">
                    <summary>
                      <Icon name="bookmark" size={14} /> Free resources ({STUDY_RESOURCES[sec.id].length})
                    </summary>
                    <ul>
                      {STUDY_RESOURCES[sec.id].map((r) => (
                        <li key={r.url}>
                          <a href={r.url} target={r.url.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">
                            <Icon name={r.kind === 'video' ? 'eye' : 'external'} size={13} /> {r.label}
                          </a>
                          <span className="chip small">{r.kind === 'video' ? 'YouTube' : 'Website'} · {r.lang}</span>
                          <span className="muted small">{r.note}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="muted small" style={{ margin: '6px 0 0' }}>
                      Tip: pick one video source and one practice source per section. YouTube links open a search for the channel.
                    </p>
                  </details>
                )}
                <div className="stack" style={{ gap: 8 }}>
                  {sec.topics.map((t) => {
                    const revise = s.revise.includes(t.id);
                    const done = Boolean(s.done[t.id]) && !revise;
                    const h = help[t.id];
                    return (
                      <div key={t.id} className={`study-topic${done ? ' done' : ''}${revise ? ' revise' : ''}`}>
                        <div className="study-topic-row">
                          <input type="checkbox" aria-label={`Mark ${t.title} as done`} checked={done} onChange={() => toggleTopic(t.id)} style={{ marginTop: 3 }} />
                          <div className="study-topic-main">
                            <strong>{t.title}</strong> {revise && <span className="chip warn small">Revise</span>}
                            <div className="muted small">{t.points}</div>
                          </div>
                          <button type="button" className="btn sm ghost study-help-btn" onClick={() => (h?.text && !h.loading ? setHelp({ ...help, [t.id]: { ...h, open: !h.open } }) : askHelp(t.id))}>
                            <Icon name="spark" size={13} /> {h?.loading ? 'Thinking…' : h?.text ? (h.open ? 'Hide help' : 'Show help') : 'Help me'}
                          </button>
                        </div>
                        {h?.open && (
                          <div className="study-help">
                            {h.loading && !h.text ? <p className="muted">Preparing an explanation…</p> : <div className="study-help-text">{h.text}</div>}
                            <div className="row" style={{ gap: 8, marginTop: 8 }}>
                              <input className="input" placeholder="Ask a doubt about this topic…" value={h.doubt ?? ''}
                                onChange={(e) => setHelp({ ...help, [t.id]: { ...h, doubt: e.target.value } })}
                                onKeyDown={(e) => { if (e.key === 'Enter' && h.doubt?.trim()) askHelp(t.id, h.doubt); }} />
                              <button type="button" className="btn sm" disabled={!h.doubt?.trim() || h.loading} onClick={() => askHelp(t.id, h.doubt)}>Ask</button>
                            </div>
                            <textarea className="textarea" style={{ minHeight: 60, marginTop: 8 }} placeholder="Your notes for this topic"
                              value={s.notes[t.id] ?? ''} onChange={(e) => setNote(t.id, e.target.value)} onBlur={() => persist(s)} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* ─── Test card ─── */}
              {!testInThisSection && (
                <section className="card">
                  <h2>Section mock test</h2>
                  <p className="muted" style={{ marginTop: 0 }}>
                    10 MCQs made fresh each time. Score {PASS_PERCENT}% or more to {passed ? 'stay sharp' : 'unlock the next section'}.
                    {attempts.length > 0 && attempts[attempts.length - 1].weakTopics.length > 0 && !attempts[attempts.length - 1].passed && ' The retake focuses on the topics you got wrong.'}
                  </p>
                  {!prog.complete && <div className="alert info">Finish all {prog.total} topics first ({prog.total - prog.done} left).</div>}
                  {prog.complete && sectionRevise.length > 0 && <div className="alert warn">Revise and tick again: {sectionRevise.length} topic(s) marked Revise.</div>}
                  <div className="row">
                    {attempts.length > 0 && (
                      <span className="muted small">
                        Attempts: {attempts.map((a) => `${a.score}/${a.total}${a.passed ? ' ✓' : ''}`).join(' · ')}
                      </span>
                    )}
                    <span className="spacer" />
                    <button type="button" className="btn primary" disabled={!canTakeTest || testLoading} onClick={startTest}>
                      {testLoading ? 'Making your test…' : passed ? 'Practice test again' : attempts.length ? 'Retake test' : 'Start mock test'}
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
