import { NextResponse } from 'next/server';
import { authConfigured, checkPassword, createSession, SESSION_COOKIE, SESSION_DAYS } from '@/lib/auth';

// Small in-memory throttle against password guessing (per server instance).
const attempts = new Map<string, { count: number; until: number }>();

export async function POST(req: Request) {
  if (!authConfigured()) {
    return NextResponse.json({ error: 'STUDIO_PASSWORD is not set on the server.' }, { status: 500 });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const entry = attempts.get(ip);
  if (entry && entry.until > Date.now()) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a few minutes.' }, { status: 429 });
  }
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !(await checkPassword(password))) {
    const count = (entry?.count ?? 0) + 1;
    attempts.set(ip, { count, until: count >= 5 ? Date.now() + 5 * 60 * 1000 : 0 });
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }
  attempts.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return res;
}
