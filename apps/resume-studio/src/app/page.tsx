'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import ScoreBadge from '@/components/ScoreBadge';
import {
  appFromPosting, daysAgo, loadApplications, loadFeed, loadJobState, openInStudio, openPostingInStudio, saveApplication,
  STATUS_META, STATUS_ORDER, wasApplied,
} from '@/lib/client';
import type { Application, FeedData, JobState, Posting } from '@/lib/types';

const WEEK = 7 * 864e5;
const RESPONDED = ['oa', 'interview', 'offer'];

function weekStart(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function Dashboard() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [feed, setFeed] = useState<FeedData | null>(null);
  const [state, setState] = useState<JobState>({ dismissed: [] });

  useEffect(() => {
    loadApplications().then(setApps).catch(() => setApps([]));
    loadFeed().then(setFeed).catch(() => {});
    loadJobState().then(setState).catch(() => {});
  }, []);

  const s = useMemo(() => {
    const list = apps ?? [];
    const now = Date.now();
    const applied = list.filter(wasApplied);
    const thisWeek = applied.filter((a) => a.appliedAt && now - new Date(a.appliedAt).getTime() < WEEK).length;
    const respondedOf = (a: Application) => RESPONDED.includes(a.status) || (a.history ?? []).some((h) => RESPONDED.includes(h.status));
    const responded = applied.filter(respondedOf).length;
    const interviews = list.filter((a) => a.status === 'interview' || a.status === 'offer' || (a.history ?? []).some((h) => h.status === 'interview')).length;
    const offers = list.filter((a) => a.status === 'offer').length;
    const later = list.filter((a) => a.status === 'saved');

    const followUps = list.filter((a) => a.status === 'applied' && a.followUpAt && new Date(a.followUpAt).getTime() <= now);
    const deadlines = later.filter((a) => a.deadline && new Date(a.deadline).getTime() - now < 7 * 864e5 && new Date(a.deadline).getTime() >= now - 864e5);
    const stale = later.filter((a) => now - new Date(a.createdAt).getTime() > 5 * 864e5 && !deadlines.includes(a));

    const start = weekStart(new Date());
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const from = new Date(start.getTime() - (7 - i) * WEEK);
      const to = new Date(from.getTime() + WEEK);
      const count = applied.filter((a) => a.appliedAt && new Date(a.appliedAt) >= from && new Date(a.appliedAt) < to).length;
      return { label: from.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), key: ymd(from), count };
    });

    const bySource = new Map<string, { total: number; responded: number }>();
    for (const a of applied) {
      const key = (a.source ?? 'Other').replace(/ \(.*\)$/, '');
      const v = bySource.get(key) ?? { total: 0, responded: 0 };
      v.total += 1;
      if (respondedOf(a)) v.responded += 1;
      bySource.set(key, v);
    }
    return {
      applied: applied.length, thisWeek, responded, responseRate: applied.length ? Math.round((responded / applied.length) * 100) : 0,
      interviews, offers, later, followUps, deadlines, stale, weeks,
      counts: STATUS_ORDER.map((st) => ({ st, n: list.filter((a) => a.status === st).length })),
      sources: [...bySource.entries()].sort((a, b) => b[1].total - a[1].total),
    };
  }, [apps]);

  const tracked = new Set((apps ?? []).map((a) => a.jobId).filter(Boolean));
  const dismissed = new Set(state.dismissed);
  const matches = (feed?.jobs ?? [])
    .filter((j) => j.eligibility !== 'ineligible' && !tracked.has(j.id) && !dismissed.has(j.id))
    .slice(0, 6);

  const save = async (p: Posting) => setApps(await saveApplication(appFromPosting(p)));

  const maxWeek = Math.max(1, ...s.weeks.map((w) => w.count));
  const maxCount = Math.max(1, ...s.counts.map((c) => c.n));
  const hour = new Date().getHours();
  const pending = s.followUps.length + s.deadlines.length;

  const Kpi = ({ href, icon, label, value, sub }: { href: string; icon: string; label: string; value: string | number; sub: string }) => (
    <Link className="kpi kpi-link" href={href} aria-label={`${label}: ${value}. ${sub}. Open the list.`}>
      <div className="kpi-label"><Icon name={icon} size={14} /> {label}<Icon name="arrow" size={13} className="kpi-go" /></div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-sub">{sub}</div>
    </Link>
  );

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1 className="page-title">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, Arjun</h1>
          <p className="page-sub">
            {pending > 0 ? `${pending} thing${pending === 1 ? '' : 's'} need your attention today.` : 'You are all caught up. Find a few new roles to apply to.'}
          </p>
        </div>
        <span className="spacer" />
        <Link className="btn" href="/studio"><Icon name="studio" /> Tailor a resume</Link>
        <Link className="btn primary" href="/jobs"><Icon name="search" /> Find jobs</Link>
      </div>

      <section className="kpis" aria-label="Summary">
        <Kpi href="/tracker?filter=applied" icon="send" label="Applied" value={s.applied} sub={`${s.thisWeek} this week`} />
        <Kpi href="/tracker?status=saved" icon="bookmark" label="Apply later" value={s.later.length} sub={`${s.deadlines.length} deadline${s.deadlines.length === 1 ? '' : 's'} this week`} />
        <Kpi href="/tracker?filter=responded" icon="trend" label="Response rate" value={`${s.responseRate}%`} sub={`${s.responded} of ${s.applied} replied with a test, interview or offer`} />
        <Kpi href="/tracker?filter=interviews" icon="calendar" label="Interviews" value={s.interviews} sub="reached interview stage" />
        <Kpi href="/tracker?status=offer" icon="check" label="Offers" value={s.offers} sub={s.offers ? 'congratulations' : 'keep going'} />
      </section>

      <div className="dash-grid">
        <div>
          <section className="card">
            <h2><Icon name="alert" /> Needs action</h2>
            {apps === null ? (
              <p className="muted">Loading…</p>
            ) : s.followUps.length + s.deadlines.length + s.stale.length === 0 ? (
              <div className="empty">Nothing pending. Follow-ups appear here 7 days after you apply.</div>
            ) : (
              <ul className="list">
                {s.deadlines.map((a) => (
                  <li key={a.id} className="list-item">
                    <Link className="chip warn" href="/tracker?filter=deadlines">Deadline {new Date(a.deadline!).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Link>
                    <Link className="list-main row-link" href={`/tracker?open=${a.id}`}><div className="list-title">{a.title}</div><div className="list-meta">{a.company}</div></Link>
                    <button type="button" className="btn sm primary" onClick={() => openInStudio(a)}>Prepare</button>
                  </li>
                ))}
                {s.followUps.map((a) => (
                  <li key={a.id} className="list-item">
                    <Link className="chip info" href="/tracker?filter=followup">Follow up</Link>
                    <Link className="list-main row-link" href={`/tracker?open=${a.id}`}><div className="list-title">{a.title}</div><div className="list-meta">{a.company} · applied {daysAgo(a.appliedAt)}{a.contact?.email ? ` · ${a.contact.email}` : ''}</div></Link>
                    <Link className="btn sm" href={`/tracker?open=${a.id}`}>Open</Link>
                  </li>
                ))}
                {s.stale.slice(0, 5).map((a) => (
                  <li key={a.id} className="list-item">
                    <Link className="chip" href="/tracker?status=saved">Waiting {daysAgo(a.createdAt).replace(' ago', '')}</Link>
                    <Link className="list-main row-link" href={`/tracker?open=${a.id}`}><div className="list-title">{a.title}</div><div className="list-meta">{a.company} · saved to apply later</div></Link>
                    <button type="button" className="btn sm" onClick={() => openInStudio(a)}>Prepare</button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="row" style={{ marginBottom: 10 }}>
              <h2 style={{ margin: 0 }}><Icon name="spark" /> Top matches you can apply to</h2>
              <span className="spacer" />
              {feed && <span className="muted small">Updated {daysAgo(feed.updatedAt)}</span>}
              <Link className="btn sm ghost" href="/jobs">See all <Icon name="arrow" size={14} /></Link>
            </div>
            {!feed ? (
              <div className="empty">No job feed yet. Open <Link href="/jobs">Find jobs</Link> and press Refresh.</div>
            ) : matches.length === 0 ? (
              <div className="empty">You have reviewed every match. New ones arrive with the next refresh.</div>
            ) : (
              <ul className="list">
                {matches.map((j) => (
                  <li key={j.id} className="list-item">
                    <ScoreBadge score={j.score} />
                    <div className="list-main">
                      <a className="list-title" href={j.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text)', textDecoration: 'none', display: 'block' }}>{j.title}</a>
                      <div className="list-meta">
                        {j.company} · {j.location}{j.visa ? ' · Visa sponsorship' : ''}
                        {j.eligibility === 'check' ? ' · Check details' : ''}
                      </div>
                    </div>
                    <button type="button" className="btn sm" onClick={() => save(j)} aria-label={`Save ${j.title} to apply later`}><Icon name="bookmark" size={14} /> Save</button>
                    <button type="button" className="btn sm primary" onClick={() => openPostingInStudio(j)}>Prepare</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div>
          <section className="card">
            <h2><Icon name="trend" /> Applications per week</h2>
            <div className="bars">
              {s.weeks.map((w) => (
                <Link className="b bar-link" key={w.key} href={`/tracker?week=${w.key}`} aria-label={`Week of ${w.label}: ${w.count} application${w.count === 1 ? '' : 's'}`}>
                  <b>{w.count || ''}</b>
                  <span className="fill" style={{ height: `${(w.count / maxWeek) * 90}%` }} />
                  <small>{w.label}</small>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <h2><Icon name="board" /> Pipeline</h2>
            <div className="funnel">
              {s.counts.map(({ st, n }) => (
                <Link className="funnel-row row-link" key={st} href={`/tracker?status=${st}`} aria-label={`${STATUS_META[st].label}: ${n}`}>
                  <span className="row" style={{ gap: 7 }}><span className="status-dot" style={{ background: STATUS_META[st].color }} />{STATUS_META[st].label}</span>
                  <div className="funnel-track"><div style={{ width: `${(n / maxCount) * 100}%`, background: STATUS_META[st].color }} /></div>
                  <span className="num" style={{ textAlign: 'right' }}>{n}</span>
                </Link>
              ))}
            </div>
            <Link className="btn sm ghost" href="/tracker" style={{ marginTop: 12 }}>Open board <Icon name="arrow" size={14} /></Link>
          </section>

          <section className="card">
            <h2><Icon name="filter" /> Where responses come from</h2>
            {s.sources.length === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>Shows which sources (job feed, referrals, LinkedIn…) lead to tests and interviews once you have applied.</p>
            ) : (
              <ul className="list">
                {s.sources.map(([name, v]) => (
                  <li key={name}>
                    <Link className="list-item row-link" href={`/tracker?source=${encodeURIComponent(name)}`}>
                      <div className="list-main"><div className="list-title">{name}</div><div className="list-meta">{v.total} applied · {v.responded} replied</div></div>
                      <span className="num">{v.total ? Math.round((v.responded / v.total) * 100) : 0}% response</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
