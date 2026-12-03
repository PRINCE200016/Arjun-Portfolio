import { NextResponse } from 'next/server';
import { loadPrefs, refreshFeed, sendDigest } from '@/lib/jobs/refresh';
import { cloudStoreEnabled, readKey } from '@/lib/store';
import type { FeedData } from '@/lib/types';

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
  const digest = email ? await sendDigest(email, newJobs) : 'skipped: no email set';
  return NextResponse.json({ ok: true, jobs: feed.jobs.length, newJobs: newJobs.length, digest });
}
