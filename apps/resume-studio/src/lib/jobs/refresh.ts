import { fetchAllJobs } from './sources';
import { buildBaseProfile, yearsOfExperience } from '../profile';
import { withDefaults } from './prefs';
import { cloudStoreEnabled, readKey, writeKey } from '../store';
import type { FeedData, JobPrefs, Posting } from '../types';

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
export async function sendDigest(to: string, jobs: Posting[]): Promise<string> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 'skipped: RESEND_API_KEY not set';
  if (!jobs.length) return 'skipped: no new jobs';
  const top = [...jobs].sort((a, b) => b.score - a.score).slice(0, 10);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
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
      subject: `${jobs.length} new job${jobs.length === 1 ? '' : 's'} for you · top match ${top[0].score}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="margin:0 0 8px">New jobs for you</h2>
        <p style="color:#475569;margin:0 0 12px">${jobs.length} new posting(s) matched your filters. The best ones:</p>
        <table style="width:100%;border-collapse:collapse">${rows}</table></div>`,
    }),
  });
  return res.ok ? `sent ${top.length} jobs` : `failed: HTTP ${res.status}`;
}
