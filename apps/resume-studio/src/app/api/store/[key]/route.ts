import { NextResponse } from 'next/server';
import { cloudStoreEnabled, readKey, STORE_KEYS, writeKey, type StoreKey } from '@/lib/store';

export const dynamic = 'force-dynamic';

function keyOf(raw: string): StoreKey | null {
  return (STORE_KEYS as readonly string[]).includes(raw) ? (raw as StoreKey) : null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const key = keyOf((await params).key);
  if (!key) return NextResponse.json({ error: 'Unknown key' }, { status: 404 });
  if (!cloudStoreEnabled()) return NextResponse.json({ cloud: false, value: null });
  try {
    return NextResponse.json({ value: await readKey(key) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const key = keyOf((await params).key);
  if (!key) return NextResponse.json({ error: 'Unknown key' }, { status: 404 });
  if (!cloudStoreEnabled()) return NextResponse.json({ cloud: false, value: null });
  try {
    const { value } = (await req.json()) as { value: unknown };
    if (JSON.stringify(value ?? null).length > 900_000) {
      return NextResponse.json({ error: 'Too much data to store.' }, { status: 413 });
    }
    await writeKey(key, value ?? null);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}

// sendBeacon (used when a page closes mid-save) can only POST.
export const POST = PUT;
