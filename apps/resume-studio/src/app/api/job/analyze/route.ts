import { NextResponse } from 'next/server';
import { analyzeJob, fitReport } from '@/lib/ai';
import { errorResponse, loadProfile, readJson } from '@/lib/server';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const { jobText, overrides } = await readJson<{ jobText?: string; overrides?: unknown }>(req);
    if (!jobText || jobText.length < 80) throw new Error('The job description is too short.');
    const profile = await loadProfile(overrides);
    const analysis = await analyzeJob(jobText);
    const fit = await fitReport(jobText, analysis, profile);
    return NextResponse.json({ analysis, fit });
  } catch (e) {
    return errorResponse(e);
  }
}
