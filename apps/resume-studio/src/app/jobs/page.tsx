'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import ScoreBadge from '@/components/ScoreBadge';
import {
  api, appFromPosting, daysAgo, loadApplications, loadFeed, loadJobState, loadPrefs, openInStudio, openPostingInStudio,
  saveApplication, saveFeed, saveJobState, STATUS_META,
} from '@/lib/client';
import type { Application, Eligibility, FeedData, JobState, Posting, Region } from '@/lib/types';

type EligFilter = 'eligible' | 'check' | 'all';
const ELIG_LABEL: Record<Eligibility, string> = { eligible: 'Eligible', check: 'Check details', ineligible: 'Not eligible' };
const ELIG_ICON: Record<Eligibility, string> = { eligible: 'check', check: 'alert', ineligible: 'x' };

const REGION_LABEL: Record<Region, string> = { india: 'India', remote: 'Remote', abroad: 'Abroad (visa)' };

export default function JobsPage() {
  const [feed, setFeed] = useState<FeedData | null>(null);
  const [apps, setApps] = useState<Application[]>([]);
  const [state, setState] = useState<JobState>({ dismissed: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adzuna, setAdzuna] = useState<boolean | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showSources, setShowSources] = useState(false);

  const [q, setQ] = useState('');
  const [regions, setRegions] = useState<Region[]>(['india', 'remote', 'abroad']);
  const [source, setSource] = useState('all');
  const [minScore, setMinScore] = useState(0);
  const [days, setDays] = useState(0);
  const [sort, setSort] = useState<'match' | 'new'>('match');
  const [showDismissed, setShowDismissed] = useState(false);
  const [elig, setElig] = useState<EligFilter>('check');

  useEffect(() => {
    Promise.all([loadFeed(), loadApplications(), loadJobState()])
      .then(([f, a, s]) => { setFeed(f); setApps(a); setState(s); })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const refresh = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const prefs = await loadPrefs();
      const r = await api<{ feed: FeedData; newCount: number; adzuna: boolean }>('/api/jobs/refresh', { prefs, previous: feed });
      setFeed(r.feed);
      setAdzuna(r.adzuna);
      await saveFeed(r.feed);
      const failed = r.feed.sources.filter((s) => !s.ok).length;
      setNotice(`${r.feed.jobs.length} matching jobs${feed ? `, ${r.newCount} new` : ''}.${failed ? ` ${failed} source(s) failed; see details.` : ''}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const byJob = useMemo(() => new Map(apps.filter((a) => a.jobId).map((a) => [a.jobId!, a])), [apps]);
  const dismissed = useMemo(() => new Set(state.dismissed), [state]);
  const sources = useMemo(() => [...new Set((feed?.jobs ?? []).map((j) => j.sourceLabel))].sort(), [feed]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = (feed?.jobs ?? []).filter((j) => {
      if (!showDismissed && dismissed.has(j.id)) return false;
      if (!regions.includes(j.region)) return false;
      const e = j.eligibility ?? 'check';
      if (elig === 'eligible' && e !== 'eligible') return false;
      if (elig === 'check' && e === 'ineligible') return false;
      if (source !== 'all' && j.sourceLabel !== source) return false;
      if (j.score < minScore) return false;
      if (days && j.postedAt && Date.now() - new Date(j.postedAt).getTime() > days * 864e5) return false;
      if (needle && !`${j.title} ${j.company} ${j.location} ${j.matched.join(' ')}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    return sort === 'new'
      ? [...list].sort((a, b) => (b.postedAt ?? '').localeCompare(a.postedAt ?? ''))
      : list;
  }, [feed, q, regions, source, minScore, days, sort, showDismissed, dismissed, elig]);

  const counts = useMemo(() => {
    const c: Record<Region, number> = { india: 0, remote: 0, abroad: 0 };
    (feed?.jobs ?? []).forEach((j) => {
      const e = j.eligibility ?? 'check';
      const passes = elig === 'all' || (elig === 'eligible' ? e === 'eligible' : e !== 'ineligible');
      if (!dismissed.has(j.id) && passes) c[j.region] += 1;
    });
    return c;
  }, [feed, dismissed, elig]);

  const eligCounts = useMemo(() => {
    const c: Record<Eligibility, number> = { eligible: 0, check: 0, ineligible: 0 };
    (feed?.jobs ?? []).forEach((j) => { if (!dismissed.has(j.id)) c[j.eligibility ?? 'check'] += 1; });
    return c;
  }, [feed, dismissed]);

  const toggleRegion = (r: Region) => setRegions((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  const save = async (p: Posting) => setApps(await saveApplication(appFromPosting(p)));
  // Prepare opens the Studio; nothing is added to the tracker until you save it there.
  const prepare = (p: Posting) => {
    const existing = byJob.get(p.id);
    if (existing) openInStudio(existing);
    else openPostingInStudio(p);
  };
  const dismiss = async (id: string, undo = false) => {
    const next = { dismissed: undo ? state.dismissed.filter((x) => x !== id) : [...state.dismissed, id].slice(-2000) };
    setState(next);
    await saveJobState(next);
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Find jobs</h1>
          <p className="page-sub">
            Software roles matched to your experience: India, remote roles open to India, and roles abroad that mention visa sponsorship.
            {feed && <> Updated {daysAgo(feed.updatedAt)}.</>}
          </p>
        </div>
        <span className="spacer" />
        <Link className="btn ghost" href="/settings"><Icon name="settings" /> Preferences</Link>
        <button type="button" className="btn primary" onClick={refresh} disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="refresh" />} {busy ? 'Searching all sources…' : 'Refresh'}
        </button>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert info" role="status">{notice}</div>}
      {adzuna === false && (
        <div className="alert warn">
          <Icon name="alert" />
          <span>Add a free Adzuna API key (<code>ADZUNA_APP_ID</code>, <code>ADZUNA_APP_KEY</code>) in Vercel to search thousands more postings across India and abroad. See Settings.</span>
        </div>
      )}

      <section className="card" style={{ padding: 14 }}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <label className="input-icon" style={{ display: 'block' }}>
            <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Search jobs</span>
            <Icon name="search" />
            <input className="input" placeholder="Search title, company, skill…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select className="select" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source">
            <option value="all">All sources</option>
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Posted within">
            <option value={0}>Any time</option>
            <option value={3}>Last 3 days</option>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
          </select>
          <select className="select" value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} aria-label="Minimum match">
            <option value={0}>Any match</option>
            <option value={55}>Match 55+</option>
            <option value={65}>Match 65+</option>
            <option value={75}>Match 75+</option>
          </select>
          <div className="seg" role="group" aria-label="Sort">
            <button type="button" aria-pressed={sort === 'match'} onClick={() => setSort('match')}>Best match</button>
            <button type="button" aria-pressed={sort === 'new'} onClick={() => setSort('new')}>Newest</button>
          </div>
        </div>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="label" style={{ margin: 0 }}>Show</span>
          <div className="seg" role="group" aria-label="Eligibility">
            <button type="button" aria-pressed={elig === 'eligible'} onClick={() => setElig('eligible')}>Can apply <span className="num muted">{eligCounts.eligible}</span></button>
            <button type="button" aria-pressed={elig === 'check'} onClick={() => setElig('check')}>Can apply + check <span className="num muted">{eligCounts.eligible + eligCounts.check}</span></button>
            <button type="button" aria-pressed={elig === 'all'} onClick={() => setElig('all')}>All <span className="num muted">{eligCounts.eligible + eligCounts.check + eligCounts.ineligible}</span></button>
          </div>
          {eligCounts.ineligible > 0 && elig !== 'all' && (
            <span className="muted small">{eligCounts.ineligible} hidden: ask for more experience, a different graduation batch, or a Master&apos;s</span>
          )}
        </div>
        <div className="row">
          {(['india', 'remote', 'abroad'] as Region[]).map((r) => (
            <button key={r} type="button" className={`chip ${regions.includes(r) ? 'accent' : ''}`} aria-pressed={regions.includes(r)} onClick={() => toggleRegion(r)}>
              <Icon name={r === 'india' ? 'pin' : r === 'remote' ? 'globe' : 'plane'} size={13} /> {REGION_LABEL[r]} <span className="num">{counts[r]}</span>
            </button>
          ))}
          <label className="switch small" style={{ marginLeft: 'auto' }}>
            <input type="checkbox" checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} /> Show dismissed
          </label>
          {feed && (
            <button type="button" className="btn sm ghost" onClick={() => setShowSources(!showSources)} aria-expanded={showSources}>
              Sources ({feed.sources.filter((s) => s.ok).length}/{feed.sources.length})
            </button>
          )}
        </div>
        {showSources && feed && (
          <div className="sources" style={{ marginTop: 12 }}>
            {feed.sources.map((s) => (
              <div key={s.name} className="status-line" title={s.error}>
                <span className="status-dot" style={{ background: s.ok ? 'var(--ok)' : 'var(--bad)' }} />
                <span>{s.name}</span>
                <span className="muted num" style={{ marginLeft: 'auto' }}>{s.ok ? `${s.kept} / ${s.fetched}` : 'failed'}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" style={{ padding: 0, overflow: 'hidden' }} aria-label="Job results">
        {loading ? (
          <p className="muted" style={{ padding: 18 }}>Loading…</p>
        ) : !feed ? (
          <div className="empty" style={{ margin: 18 }}>
            No jobs yet. Press <b>Refresh</b> to search company career boards, Remotive and Arbeitnow (plus Adzuna when its key is set).
            It takes 20-40 seconds.
          </div>
        ) : shown.length === 0 ? (
          <div className="empty" style={{ margin: 18 }}>No jobs match these filters.</div>
        ) : (
          <>
            <div className="muted small" style={{ padding: '10px 16px', borderBottom: '1px solid var(--line)' }}>{shown.length} job{shown.length === 1 ? '' : 's'}</div>
            {shown.map((j) => {
              const app = byJob.get(j.id);
              const isOpen = open === j.id;
              return (
                <article key={j.id} className="job" style={{ opacity: dismissed.has(j.id) ? 0.55 : 1 }}>
                  <ScoreBadge score={j.score} title={j.reasons.join(' · ')} />
                  <div style={{ minWidth: 0 }}>
                    <a className="job-title" href={j.url} target="_blank" rel="noopener noreferrer">{j.title}</a>
                    <div className="job-meta">
                      <span><b style={{ color: 'var(--text-2)', fontWeight: 600 }}>{j.company}</b></span>
                      <span><Icon name="pin" size={13} />{j.location || REGION_LABEL[j.region]}</span>
                      {j.region === 'remote' && <span><Icon name="globe" size={13} />Remote</span>}
                      {j.visa && <span style={{ color: 'var(--ok-ink)' }}><Icon name="plane" size={13} />Visa sponsorship</span>}
                      {j.postedAt && <span><Icon name="clock" size={13} />{daysAgo(j.postedAt)}</span>}
                      {j.deadline && <span style={{ color: 'var(--warn-ink)' }}><Icon name="calendar" size={13} />Closes {new Date(j.deadline).toLocaleDateString()}</span>}
                      <span>via {j.sourceLabel}</span>
                    </div>
                    <div className="row" style={{ gap: 8, marginBottom: 4 }}>
                      <span className={`elig ${j.eligibility ?? 'check'}`}><Icon name={ELIG_ICON[j.eligibility ?? 'check']} size={12} /> {ELIG_LABEL[j.eligibility ?? 'check']}</span>
                      <span className="job-reasons">{j.reasons.join(' · ')}</span>
                    </div>
                    {(j.blockers?.length ?? 0) > 0 && (
                      <ul className="blockers">
                        {j.blockers.map((b) => (
                          <li key={b} style={{ color: j.eligibility === 'ineligible' ? 'var(--bad-ink)' : 'var(--warn-ink)' }}><Icon name="alert" size={13} /> {b}</li>
                        ))}
                      </ul>
                    )}
                    {isOpen && <div className="job-desc">{j.description || 'No description available. Open the posting to read it.'}</div>}
                    <button type="button" className="btn sm ghost" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => setOpen(isOpen ? null : j.id)} aria-expanded={isOpen}>
                      <Icon name="eye" size={14} /> {isOpen ? 'Hide description' : 'Show description'}
                    </button>
                  </div>
                  <div className="job-actions">
                    {app ? (
                      <Link className="chip" href={`/tracker?open=${app.id}`} style={{ textDecoration: 'none', color: STATUS_META[app.status].color }}>
                        <span className="status-dot" style={{ background: STATUS_META[app.status].color }} /> {STATUS_META[app.status].label}
                      </Link>
                    ) : (
                      <button type="button" className="btn sm" onClick={() => save(j)}><Icon name="bookmark" size={14} /> Save</button>
                    )}
                    <button type="button" className="btn sm primary" onClick={() => prepare(j)}><Icon name="wand" size={14} /> Prepare</button>
                    <a className="btn sm" href={j.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={14} /> Apply</a>
                    {dismissed.has(j.id) ? (
                      <button type="button" className="btn sm ghost" onClick={() => dismiss(j.id, true)}>Undo</button>
                    ) : (
                      <button type="button" className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => dismiss(j.id)} aria-label={`Dismiss ${j.title}`} title="Not interested">
                        <Icon name="x" size={14} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </>
        )}
      </section>
      <p className="muted small">
        Remote jobs from <a href="https://remotive.com" target="_blank" rel="noopener noreferrer">Remotive</a>, European jobs from{' '}
        <a href="https://www.arbeitnow.com" target="_blank" rel="noopener noreferrer">Arbeitnow</a>, company boards via Greenhouse, Lever and Ashby
        public APIs{adzuna ? ', and search results from Adzuna' : ''}. Always check details on the original posting.
      </p>
    </main>
  );
}
