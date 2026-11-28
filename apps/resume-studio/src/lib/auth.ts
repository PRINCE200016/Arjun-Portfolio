// Signed session cookie using Web Crypto (works in middleware/edge and in Node route handlers).
export const SESSION_COOKIE = 'rs_session';
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

function secret(): string {
  return process.env.STUDIO_SECRET || process.env.STUDIO_PASSWORD || '';
}

async function hmac(message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function authConfigured(): boolean {
  return Boolean(process.env.STUDIO_PASSWORD);
}

export async function createSession(): Promise<string> {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `${expires}.${await hmac(`rs:${expires}`)}`;
}

export async function verifySession(token: string | undefined): Promise<boolean> {
  if (!token || !authConfigured()) return false;
  const [exp, sig] = token.split('.');
  const expires = Number(exp);
  if (!expires || expires < Date.now() || !sig) return false;
  return safeEqual(sig, await hmac(`rs:${expires}`));
}

export async function checkPassword(input: string): Promise<boolean> {
  const expected = process.env.STUDIO_PASSWORD;
  if (!expected) return false;
  // Compare HMACs so the comparison time does not depend on the password.
  return safeEqual(await hmac(`pw:${input}`), await hmac(`pw:${expected}`));
}
