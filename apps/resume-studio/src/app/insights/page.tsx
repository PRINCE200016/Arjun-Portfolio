'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { loadApplications, storeGet } from '@/lib/client';
import {
  addDaysKey, cardStatus, combinedActivity, dayKey, daysBetween, dsaDue, isDue, storyComplete, streakOf, type StoriesState,
} from '@/lib/bank';
import { sectionProgress, STUDY_PLAN, topicById, type StudyState } from '@/lib/studyPlan';
import { useBank } from '@/lib/useBank';
import { ALL_SUBS, LEVEL_LABEL, normalizeMock, subStatus, weakSubs, type MockState } from '@/lib/mockTopics';
import type { Application } from '@/lib/types';

export default function InsightsPage() {
  const { data, state: bank, error } = useBank();
  const [study, setStudy] = useState<StudyState | null>(null);
  const [stories, setStories] = useState<StoriesState | null>(null);
  const [apps, setApps] = useState<Application[]>([]);
  const [mock, setMock] = useState<MockState | null>(null);

  useEffect(() => {
    storeGet<StudyState>('study').then(setStudy).catch(() => {});
    storeGet<StoriesState>('stories').then(setStories).catch(() => {});
    loadApplications().then(setApps).catch(() => {});
    storeGet<MockState>('mock').then((x) => setMock(normalizeMock(x))).catch(() => {});
  }, []);

  const today = dayKey();
  const activity = useMemo(() => combinedActivity(bank, study), [bank, study]);

  const secRows = useMemo(() => {
    if (!data || !bank) return [];
    return data.sections.map((sec) => {
      const qs = data.questions.filter((q) => q.sec === sec.id);
      const st = qs.map((q) => cardStatus(bank.cards[q.id]));
      const known = st.filter((x) => x === 'known').length;
      const weak = st.filter((x) => x === 'weak').length;
      const seen = st.filter((x) => x !== 'new').length;
      const due = qs.filter((q) => isDue(bank.cards[q.id], today)).length;
      const revs = qs.reduce((n, q) => n + (bank.cards[q.id]?.revisions ?? 0), 0);
      return { id: sec.id, title: sec.title.replace(/^\d+\.\s*/, ''), total: qs.length, known, weak, seen, due, revs, pct: Math.round((known / qs.length) * 100) };
    });
  }, [data, bank, today]);

  if (!data || !bank) return <main className="container"><p className="muted">{error || 'Loading your progress…'}</p></main>;

  const streak = streakOf(activity, today);
  const days = 21;
  const lastDays = Array.from({ length: days }, (_, i) => addDaysKey(today, i - days + 1));
  const maxDay = Math.max(1, ...lastDays.map((k) => activity[k] ?? 0));
  const activeDays30 = Array.from({ length: 30 }, (_, i) => addDaysKey(today, -i)).filter((k) => (activity[k] ?? 0) > 0).length;
  const totalKnown = secRows.reduce((n, r) => n + r.known, 0);
  const totalWeak = secRows.reduce((n, r) => n + r.weak, 0);
  const dsaQs = data.questions.filter((q) => q.sec === 'dsa');
  const dsaSolved = dsaQs.filter((q) => (bank.dsa[q.id]?.solves ?? 0) > 0).length;
  const dsaDueN = dsaQs.filter((q) => dsaDue(bank.dsa[q.id], today)).length;
  const weekAgo = addDaysKey(today, -6);
  const practiceWeek = bank.practice.filter((p) => dayKey(new Date(p.at)) >= weekAgo).length;
  const storyList = stories?.stories ?? [];
  const storiesReady = storyList.filter((x) => (x.feedback?.score ?? 0) >= 7).length;

  // Study plan (MCQ tests) per section
  const planRows = STUDY_PLAN.map((sec) => {
    const tests = study?.tests?.[sec.id] ?? [];
    const last = tests[tests.length - 1];
    const best = tests.reduce((m, t) => Math.max(m, Math.round((t.score / t.total) * 100)), 0);
    const weakTopics = [...new Set([...(study?.revise ?? []).filter((id) => id.startsWith(`${sec.id}.`)), ...(last && !last.passed ? last.weakTopics : [])])];
    const prog = study ? sectionProgress(study, sec.id) : null;
    return { sec, last, best, tests: tests.length, weakTopics, prog };
  });

  const upcoming = apps
    .filter((a) => a.interviewAt && ['applied', 'oa', 'interview'].includes(a.status))
    .map((a) => ({ a, days: daysBetween(today, dayKey(new Date(a.interviewAt!))) }))
    .filter((x) => x.days >= 0)
    .sort((x, y) => x.days - y.days);

  // What to do next, most important first
  const focus: { text: string; href: string }[] = [];
  if (upcoming[0] && upcoming[0].days <= 7) focus.push({ text: `${upcoming[0].a.company} interview ${upcoming[0].days === 0 ? 'today' : `in ${upcoming[0].days} day${upcoming[0].days === 1 ? '' : 's'}`}: open its prep pack`, href: `/pack?id=${upcoming[0].a.id}` });
  const dueAll = secRows.reduce((n, r) => n + r.due, 0) + bank.custom.filter((c) => isDue(bank.cards[c.id], today)).length;
  if (dueAll) focus.push({ text: `${dueAll} question${dueAll === 1 ? '' : 's'} due for revision today`, href: '/bank?tab=revise' });
  if (dsaDueN) focus.push({ text: `${dsaDueN} DSA problem${dsaDueN === 1 ? '' : 's'} to re-solve from scratch`, href: '/bank?tab=dsa' });
  [...secRows].filter((r) => r.weak > 0).sort((a, b) => b.weak - a.weak).slice(0, 2)
    .forEach((r) => focus.push({ text: `${r.title}: ${r.weak} weak question${r.weak === 1 ? '' : 's'}`, href: `/bank?sec=${r.id}&status=weak` }));
  planRows.filter((r) => r.last && !r.last.passed).slice(0, 2)
    .forEach((r) => focus.push({ text: `${r.sec.title}: last mock test ${r.last!.score}/${r.last!.total}, revise ${r.weakTopics.length} topic${r.weakTopics.length === 1 ? '' : 's'}`, href: '/interview' }));
  const weakMock = mock ? weakSubs(mock, 5) : [];
  weakMock.slice(0, 2).forEach((w) => focus.push({ text: `Mock test: ${w.title} scored ${w.score}% (${LEVEL_LABEL[w.level]}); retake it`, href: '/tests' }));
  if (storyList.filter(storyComplete).length < 6) focus.push({ text: `Write your STAR stories (${storyList.filter(storyComplete).length}/6 done)`, href: '/stories' });
  if (!practiceWeek) focus.push({ text: 'No timed practice this week: do one OA or design round', href: '/practice' });
  const untouched = secRows.filter((r) => r.seen === 0);
  if (untouched.length && focus.length < 6) focus.push({ text: `Not started yet: ${untouched.slice(0, 3).map((r) => r.title).join(', ')}`, href: `/bank?sec=${untouched[0].id}&tab=revise` });

  return (
    <main className="container">
      <h1 className="page-title">Progress</h1>
      <p className="page-sub">Your strengths, weak areas and what to study next, across the question bank, mock tests, DSA and timed practice.</p>

      <div className="kpis">
        <div className="kpi"><div className="kpi-label">Streak</div><div className="kpi-value">{streak}</div><div className="kpi-sub">{activeDays30} active days in 30</div></div>
        <Link href="/bank?status=known" className="kpi kpi-link"><div className="kpi-label">Questions known</div><div className="kpi-value">{totalKnown}</div><div className="kpi-sub">of {data.questions.length} · {totalWeak} weak</div></Link>
        <Link href="/bank?tab=dsa" className="kpi kpi-link"><div className="kpi-label">DSA solved</div><div className="kpi-value">{dsaSolved}/{dsaQs.length}</div><div className="kpi-sub">{dsaDueN} to re-solve</div></Link>
        <Link href="/practice" className="kpi kpi-link"><div className="kpi-label">Timed practice</div><div className="kpi-value">{practiceWeek}</div><div className="kpi-sub">this week</div></Link>
        <Link href="/stories" className="kpi kpi-link"><div className="kpi-label">STAR stories ready</div><div className="kpi-value">{storiesReady}</div><div className="kpi-sub">{storyList.filter(storyComplete).length} written</div></Link>
      </div>

      <div className="dash-grid">
        <section className="card">
          <h2><Icon name="flag" size={17} /> Focus next</h2>
          {!focus.length && <div className="empty">You&apos;re on track. Finish today&apos;s revision and start some new questions.</div>}
          <ul className="list">
            {focus.slice(0, 7).map((f, i) => (
              <li key={i}>
                <Link href={f.href} className="list-item row-link">
                  <span className="step-num">{i + 1}</span>
                  <div className="list-main"><div className="list-title" style={{ whiteSpace: 'normal' }}>{f.text}</div></div>
                  <Icon name="arrow" size={15} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2><Icon name="trend" size={17} /> Last {days} days</h2>
          <div className="bars activity-bars" role="img" aria-label={`Study activity for the last ${days} days`}>
            {lastDays.map((k) => {
              const v = activity[k] ?? 0;
              const [, m, d] = k.split('-').map(Number);
              return (
                <div key={k} className="b" title={`${d}/${m}: ${v}`}>
                  {v > 0 && <b>{v}</b>}
                  <div className="fill" style={{ height: `${(v / maxDay) * 100}%`, opacity: k === today ? 1 : 0.8 }} />
                  <small>{d}</small>
                </div>
              );
            })}
          </div>
          <p className="help" style={{ marginBottom: 0 }}>Per day: questions revised, study plan topics completed and practice rounds.</p>
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h2><Icon name="bookmark" size={17} /> Question bank by section</h2>
        <p className="help" style={{ marginTop: -6 }}>Weak means you marked a question as needing revision and haven&apos;t recovered it yet, or haven&apos;t revised it within 3 days of reading. Weakest sections are listed first.</p>
        <div className="sec-rows">
          {[...secRows].sort((a, b) => (b.weak - a.weak) || (a.pct - b.pct)).map((r) => (
            <Link key={r.id} href={`/bank?sec=${r.id}${r.weak ? '&status=weak' : ''}`} className="sec-row row-link">
              <div className="sec-row-title">{r.title}</div>
              <div className="sec-row-bar" aria-hidden="true">
                <div className="known" style={{ width: `${(r.known / r.total) * 100}%` }} />
                <div className="weak" style={{ width: `${(r.weak / r.total) * 100}%` }} />
                <div className="seen" style={{ width: `${((r.seen - r.known - r.weak) / r.total) * 100}%` }} />
              </div>
              <div className="sec-row-num small">
                {r.known}/{r.total} known{r.weak ? <span className="weak-txt"> · {r.weak} weak</span> : ''}{r.due ? ` · ${r.due} due` : ''}{r.seen ? ` · ${r.revs} revision${r.revs === 1 ? '' : 's'}` : ''}
              </div>
            </Link>
          ))}
        </div>
        <div className="row small muted" style={{ marginTop: 10, gap: 14 }}>
          <span><span className="legend-sw known" /> Known</span>
          <span><span className="legend-sw weak" /> Weak</span>
          <span><span className="legend-sw seen" /> Learning</span>
          <span><span className="legend-sw" /> Not started</span>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h2><Icon name="check" size={17} /> Topic mock tests</h2>
        {!mock || !Object.keys(mock.attempts).length ? (
          <div className="empty">No topic tests yet. <Link href="/tests">Take your first mock test</Link>.</div>
        ) : (
          <>
            <div className="row small muted" style={{ marginBottom: 8, gap: 14 }}>
              <span>{ALL_SUBS.filter((t) => (mock.attempts[t.id] ?? []).length).length}/{ALL_SUBS.length} sub-topics tested</span>
              <span>{ALL_SUBS.filter((t) => subStatus(mock, t.id) === 'faang').length} FAANG-ready</span>
              <span>{ALL_SUBS.filter((t) => ['medium', 'faang'].includes(subStatus(mock, t.id))).length} Medium cleared</span>
            </div>
            {weakMock.length ? (
              <ul className="list">
                {weakMock.map((w) => (
                  <li key={w.id}>
                    <Link href="/tests" className="list-item row-link">
                      <div className="list-main"><div className="list-title">{w.title}</div><div className="list-meta">{w.sectionTitle} · last {LEVEL_LABEL[w.level]} test</div></div>
                      <span className="chip bad">{w.score}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="muted" style={{ margin: 0 }}>Your latest test in every tested topic is at or above the pass mark.</p>}
          </>
        )}
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h2><Icon name="check" size={17} /> Study plan and mock tests</h2>
        {!study && <div className="empty">Start the study plan in Interview prep; mock test results will appear here.</div>}
        {study && (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead><tr><th>Section</th><th>Topics</th><th>Last test</th><th>Best</th><th>Weak topics</th></tr></thead>
              <tbody>
                {planRows.map((r) => (
                  <tr key={r.sec.id}>
                    <td><Link href="/interview" className="row-link">{r.sec.title}</Link></td>
                    <td className="num">{r.prog ? `${r.prog.done}/${r.prog.total}` : '–'}</td>
                    <td>{r.last ? <span className={`chip ${r.last.passed ? 'ok' : 'bad'}`}>{r.last.score}/{r.last.total}</span> : <span className="muted">–</span>}</td>
                    <td className="num">{r.tests ? `${r.best}%` : '–'}</td>
                    <td className="small">{r.weakTopics.length ? r.weakTopics.map((id) => topicById(id)?.title ?? id).join(', ') : <span className="muted">none</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="card" style={{ marginTop: 18 }}>
          <h2><Icon name="calendar" size={17} /> Upcoming interviews</h2>
          <ul className="list">
            {upcoming.map(({ a, days: d }) => (
              <li key={a.id}>
                <Link href={`/pack?id=${a.id}`} className="list-item row-link">
                  <div className="list-main"><div className="list-title">{a.company} · {a.title}</div><div className="list-meta">{new Date(a.interviewAt!).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</div></div>
                  <span className={`chip ${d <= 2 ? 'bad' : d <= 7 ? 'warn' : ''}`}>{d === 0 ? 'Today' : `${d} day${d === 1 ? '' : 's'}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
