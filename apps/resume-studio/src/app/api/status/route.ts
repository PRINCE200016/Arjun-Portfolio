import { NextResponse } from 'next/server';
import { cloudStoreEnabled } from '@/lib/store';

export const dynamic = 'force-dynamic';

// Which optional services are configured (names only, never values).
export async function GET() {
  const has = (...k: string[]) => k.every((x) => Boolean(process.env[x]));
  return NextResponse.json({
    ai: has('GEMINI_API_KEY') || has('GOOGLE_GENAI_API_KEY') || has('GOOGLE_API_KEY'),
    cloud: cloudStoreEnabled(),
    adzuna: has('ADZUNA_APP_ID', 'ADZUNA_APP_KEY'),
    email: has('RESEND_API_KEY'),
    cron: has('CRON_SECRET'),
    phone: has('PROFILE_PHONE'),
  });
}
