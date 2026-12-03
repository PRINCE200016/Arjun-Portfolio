import { NextResponse } from 'next/server';
import { errorResponse, readJson } from '@/lib/server';

// Checks that a company's public job board exists before adding it to the watchlist.
export async function POST(req: Request) {
  try {
    const { ats, slug } = await readJson<{ ats?: string; slug?: string }>(req);
    const s = encodeURIComponent((slug ?? '').trim().toLowerCase());
    if (!s) throw new Error('Enter the company board name.');
    const url =
      ats === 'greenhouse' ? `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`
      : ats === 'lever' ? `https://api.lever.co/v0/postings/${s}?mode=json`
      : ats === 'ashby' ? `https://api.ashbyhq.com/posting-api/job-board/${s}`
      : null;
    if (!url) throw new Error('Unknown job board type.');
    const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'ResumeStudio/1.0' } });
    if (!res.ok) return NextResponse.json({ ok: false, count: 0, message: `Not found on ${ats} (HTTP ${res.status}).` });
    const data = (await res.json()) as unknown;
    const count = Array.isArray(data) ? data.length : ((data as { jobs?: unknown[] }).jobs?.length ?? 0);
    return NextResponse.json({ ok: true, count, message: `Found ${count} open job${count === 1 ? '' : 's'}.` });
  } catch (e) {
    return errorResponse(e);
  }
}
