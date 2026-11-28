import { NextResponse } from 'next/server';
import { tailorResume } from '@/lib/ai';
import { scoreResume } from '@/lib/ats';
import { errorResponse, loadProfile, readJson } from '@/lib/server';
import type { JobAnalysis } from '@/lib/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { jobText, analysis, overrides } = await readJson<{ jobText?: string; analysis?: JobAnalysis; overrides?: unknown }>(req);
    if (!jobText || !analysis) throw new Error('Analyze the job first.');
    const profile = await loadProfile(overrides);
    const { resume, notes } = await tailorResume(jobText, analysis, profile);
    return NextResponse.json({ resume, notes, ats: scoreResume(resume, analysis, profile) });
  } catch (e) {
    return errorResponse(e);
  }
}
