import { NextResponse } from 'next/server';
import { buildBaseProfile, yearsOfExperience } from '@/lib/profile';
import { cloudStoreEnabled } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const base = buildBaseProfile();
  return NextResponse.json({
    base,
    yearsOfExperience: yearsOfExperience(base),
    cloudStore: cloudStoreEnabled(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || process.env.GOOGLE_API_KEY),
  });
}
