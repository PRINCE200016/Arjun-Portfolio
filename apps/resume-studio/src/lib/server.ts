import { NextResponse } from 'next/server';
import { applyOverrides, buildBaseProfile } from './profile';
import { cloudStoreEnabled, readKey } from './store';
import { GeminiError } from './gemini';
import type { Profile, ProfileOverrides } from './types';

/** Profile with the user's edits applied. Cloud-stored edits win over ones sent by the browser. */
export async function loadProfile(clientOverrides?: unknown): Promise<Profile> {
  let overrides: ProfileOverrides | null = null;
  if (cloudStoreEnabled()) {
    try {
      overrides = (await readKey('overrides')) as ProfileOverrides | null;
    } catch {
      overrides = null;
    }
  }
  if (!overrides && clientOverrides && typeof clientOverrides === 'object') {
    overrides = clientOverrides as ProfileOverrides;
  }
  return applyOverrides(buildBaseProfile(), overrides);
}

export function errorResponse(e: unknown, fallback = 'Something went wrong.') {
  const message = e instanceof Error ? e.message : fallback;
  console.error('[resume-studio]', message);
  return NextResponse.json({ error: message || fallback }, { status: e instanceof GeminiError ? 503 : 400 });
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error('Invalid request.');
  }
}
