import { NextResponse } from 'next/server';
import { loadPrefs, refreshFeed, sendDigest } from '@/lib/jobs/refresh';
import { cloudStoreEnabled, readKey } from '@/lib/store';
import type { Application, FeedData } from '@/lib/types';
import { prepSummary, type BankState } from '@/lib/bank';
import type { StudyState } from '@/lib/studyPlan';
import bankIndex from '@/lib/bankIndex.json';
import { LEVEL_LABEL, normalizeMock, weakSubs, type MockState } from '@/lib/mockTopics';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// Called by Vercel Cron once a day (see vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!cloudStoreEnabled()) {
    return NextResponse.json({ error: 'Cloud storage (Upstash) is required for the daily refresh.' }, { status: 501 });
  }
  const prefs = await loadPrefs();
  const previous = (await readKey('feed').catch(() => null)) as FeedData | null;
  const { feed, newJobs } = await refreshFeed(prefs, previous);
  const email = prefs.digestEmail || process.env.DIGEST_EMAIL;
  // Revision reminder for the same email: due questions, DSA re-solves and interviews this week.
  const [bank, study, apps, mock] = await Promise.all([
    readKey('bank').catch(() => null) as Promise<BankState | null>,
    readKey('study').catch(() => null) as Promise<StudyState | null>,
    readKey('applications').catch(() => null) as Promise<Application[] | null>,
    readKey('mock').catch(() => null) as Promise<MockState | null>,
  ]);
  // The cron runs in UTC; use the Indian date so "today" matches his day.
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const todayIst = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
  const prep = prepSummary(bank, study, apps, bankIndex, todayIst);
  prep.weakTests = weakSubs(normalizeMock(mock), 3).map((w) => `${w.title} (${LEVEL_LABEL[w.level]} ${w.score}%)`);
  const appUrl = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  const digest = email ? await sendDigest(email, newJobs, prep, appUrl) : 'skipped: no email set';
  return NextResponse.json({ ok: true, jobs: feed.jobs.length, newJobs: newJobs.length, revisionDue: prep.due, digest });
}
