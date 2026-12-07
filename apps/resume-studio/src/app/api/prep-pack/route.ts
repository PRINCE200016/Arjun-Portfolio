import { NextResponse } from 'next/server';
import { prepPack } from '@/lib/prepAi';
import { errorResponse, loadProfile, readJson } from '@/lib/server';
import type { Application } from '@/lib/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await readJson<{ app?: Partial<Application>; overrides?: unknown }>(req);
    const a = body.app;
    if (!a || typeof a.company !== 'string' || typeof a.title !== 'string') throw new Error('Pick a job first.');
    const app = {
      company: a.company.slice(0, 200),
      title: a.title.slice(0, 200),
      location: typeof a.location === 'string' ? a.location.slice(0, 200) : undefined,
      jobText: typeof a.jobText === 'string' ? a.jobText.slice(0, 15000) : '',
    } as Application;
    const profile = await loadProfile(body.overrides);
    return NextResponse.json({ pack: await prepPack(app, profile) });
  } catch (e) {
    return errorResponse(e);
  }
}
