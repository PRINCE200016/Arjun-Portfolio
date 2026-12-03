import { NextResponse } from 'next/server';
import { loadPrefs, refreshFeed } from '@/lib/jobs/refresh';
import { cloudStoreEnabled, readKey } from '@/lib/store';
import { errorResponse, readJson } from '@/lib/server';
import type { FeedData } from '@/lib/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { prefs, previous } = await readJson<{ prefs?: unknown; previous?: FeedData | null }>(req);
    const p = await loadPrefs(prefs);
    let prev = previous ?? null;
    if (cloudStoreEnabled()) {
      try {
        prev = ((await readKey('feed')) as FeedData | null) ?? prev;
      } catch {
        /* use the browser copy */
      }
    }
    const { feed, newJobs } = await refreshFeed(p, prev);
    return NextResponse.json({ feed, newCount: newJobs.length, adzuna: Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY) });
  } catch (e) {
    return errorResponse(e);
  }
}
