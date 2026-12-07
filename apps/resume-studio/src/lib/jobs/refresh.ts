import { fetchAllJobs } from './sources';
import { buildBaseProfile, yearsOfExperience } from '../profile';
import { withDefaults } from './prefs';
import { cloudStoreEnabled, readKey, writeKey } from '../store';
import type { FeedData, JobPrefs, Posting } from '../types';
import { hasPrepNews, type PrepSummary } from '../bank';

export async function loadPrefs(clientPrefs?: unknown): Promise<JobPrefs> {
  if (cloudStoreEnabled()) {
    try {
      const stored = (await readKey('prefs')) as Partial<JobPrefs> | null;
      if (stored) return withDefaults(stored);
    } catch {
      /* fall back */
    }
  }
  return withDefaults((clientPrefs as Partial<JobPrefs>) ?? null);
}

/** Fetches every source, marks postings that are new since the last run, and saves the feed when cloud storage is on. */
export async function refreshFeed(prefs: JobPrefs, previous?: FeedData | null): Promise<{ feed: FeedData; newJobs: Posting[] }> {
  const candidateYears = yearsOfExperience(buildBaseProfile());
  const { jobs, sources } = await fetchAllJobs({ ...prefs, candidateYears });
  const seen = new Set((previous?.jobs ?? []).map((j) => j.id));
  const newJobs = previous ? jobs.filter((j) => !seen.has(j.id)) : [];
  const feed: FeedData = { updatedAt: new Date().toISOString(), jobs, sources };
  if (cloudStoreEnabled()) {
    try {
      await writeKey('feed', feed);
    } catch {
      /* the caller still gets the feed */
    }
  }
  return { feed, newJobs };
}

/** Daily email with the best new postings (optional; needs RESEND_API_KEY and an email address). */
export async function sendDigest(to: string, jobs: Posting[], prep?: PrepSummary | null, appUrl?: string): Promise<string> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 'skipped: RESEND_API_KEY not set';
  const withPrep = prep && hasPrepNews(prep) ? prep : null;
  if (!jobs.length && !withPrep) return 'skipped: no new jobs and nothing to revise';
  const top = [...jobs].sort((a, b) => b.score - a.score).slice(0, 10);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const link = (path: string, text: string) =>
    appUrl ? `<a href="${esc(appUrl + path)}" style="color:#0f766e">${esc(text)}</a>` : esc(text);
  const prepHtml = withPrep
    ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:12px 14px;margin:0 0 16px">
        <h3 style="margin:0 0 6px;font-size:16px">Interview prep for today</h3>
        ${withPrep.upcoming.map((u) => `<p style="margin:0 0 6px;color:#b45309"><b>${esc(u.company)}</b> (${esc(u.title)}) ${u.days === 0 ? 'is today' : `in ${u.days} day${u.days === 1 ? '' : 's'}`}. ${link('/pack', 'Open the prep pack')}</p>`).join('')}
        <p style="margin:0 0 6px">${withPrep.due} question${withPrep.due === 1 ? '' : 's'} due for revision${withPrep.newToday ? ` + ${withPrep.newToday} new` : ''} · streak ${withPrep.streak} day${withPrep.streak === 1 ? '' : 's'}. ${link('/bank', 'Start revising')}</p>
        ${withPrep.sample.length ? `<ul style="margin:0 0 6px;padding-left:18px;color:#334155">${withPrep.sample.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
        ${withPrep.dsaDue.length ? `<p style="margin:0 0 6px">Re-solve from scratch: ${withPrep.dsaDue.slice(0, 4).map((q) => esc(q.match(/\(LeetCode \d+: ([^)]+)\)/)?.[1] ?? q.slice(0, 60))).join(', ')}</p>` : ''}
        ${withPrep.weakSections.length ? `<p style="margin:0;color:#64748b;font-size:13px">Weakest: ${esc(withPrep.weakSections.join(', '))}</p>` : ''}
        ${withPrep.weakTests?.length ? `<p style="margin:4px 0 0;color:#64748b;font-size:13px">Retake these mock tests: ${esc(withPrep.weakTests.join(', '))}. ${link('/tests', 'Open mock tests')}</p>` : ''}
      </div>`
    : '';
  const rows = top
    .map(
      (j) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e7eb">
        <div style="font-weight:600"><a href="${esc(j.url)}" style="color:#0f766e;text-decoration:none">${esc(j.title)}</a></div>
        <div style="color:#475569;font-size:13px">${esc(j.company)} · ${esc(j.location)}${j.visa ? ' · Visa sponsorship' : ''}</div>
        <div style="color:#64748b;font-size:12px">Match ${j.score} · ${esc(j.reasons.slice(0, 3).join(' · '))}</div></td></tr>`
    )
    .join('');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.DIGEST_FROM || 'Resume Studio <onboarding@resend.dev>',
      to: [to],
      subject: jobs.length
        ? `${jobs.length} new job${jobs.length === 1 ? '' : 's'} for you · top match ${top[0].score}${withPrep?.due ? ` · ${withPrep.due} to revise` : ''}`
        : withPrep?.upcoming.length
          ? `Interview prep: ${withPrep.upcoming[0].company} ${withPrep.upcoming[0].days === 0 ? 'today' : `in ${withPrep.upcoming[0].days} days`}`
          : `Interview prep: ${withPrep!.due} question${withPrep!.due === 1 ? '' : 's'} to revise today`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px">${prepHtml}
        ${jobs.length ? `<h2 style="margin:0 0 8px">New jobs for you</h2>
        <p style="color:#475569;margin:0 0 12px">${jobs.length} new posting(s) matched your filters. The best ones:</p>
        <table style="width:100%;border-collapse:collapse">${rows}</table>` : ''}</div>`,
    }),
  });
  return res.ok ? `sent ${top.length} jobs` : `failed: HTTP ${res.status}`;
}
