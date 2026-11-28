import { NextResponse } from 'next/server';
import { scoreResume } from '@/lib/ats';
import { auditResume } from '@/lib/validate';
import { errorResponse, loadProfile, readJson } from '@/lib/server';
import type { JobAnalysis, ResumeData } from '@/lib/types';

export async function POST(req: Request) {
  try {
    const { resume, analysis, overrides } = await readJson<{ resume?: ResumeData; analysis?: JobAnalysis; overrides?: unknown }>(req);
    if (!resume || !analysis) throw new Error('Missing resume or job analysis.');
    const profile = await loadProfile(overrides);
    return NextResponse.json({ ats: scoreResume(resume, analysis, profile), notes: auditResume(resume, profile) });
  } catch (e) {
    return errorResponse(e);
  }
}
