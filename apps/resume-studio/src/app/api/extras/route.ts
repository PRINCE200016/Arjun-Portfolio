import { NextResponse } from 'next/server';
import { coverLetter, interviewPrep, outreach } from '@/lib/ai';
import { errorResponse, loadProfile, readJson } from '@/lib/server';
import type { JobAnalysis } from '@/lib/types';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { kind, jobText, analysis, overrides } = await readJson<{
      kind?: 'cover' | 'outreach' | 'interview';
      jobText?: string;
      analysis?: JobAnalysis;
      overrides?: unknown;
    }>(req);
    if (!jobText || !analysis) throw new Error('Analyze the job first.');
    const profile = await loadProfile(overrides);
    if (kind === 'cover') return NextResponse.json(await coverLetter(jobText, analysis, profile));
    if (kind === 'outreach') return NextResponse.json({ outreach: await outreach(analysis, profile) });
    if (kind === 'interview') return NextResponse.json({ interview: await interviewPrep(jobText, analysis, profile) });
    throw new Error('Unknown request.');
  } catch (e) {
    return errorResponse(e);
  }
}
