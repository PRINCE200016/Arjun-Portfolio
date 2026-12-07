// Optional cloud storage (Upstash Redis REST). Without it, the browser keeps the data.
// Accept both the Upstash names and the ones Vercel's Upstash integration creates.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const STORE_KEYS = ['applications', 'overrides', 'feed', 'prefs', 'jobstate', 'study', 'bank', 'stories', 'mock'] as const;
export type StoreKey = (typeof STORE_KEYS)[number];

export function cloudStoreEnabled(): boolean {
  return Boolean(URL_ && TOKEN);
}

async function command(args: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL_!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Storage error ${res.status}`);
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

export async function readKey(key: StoreKey): Promise<unknown> {
  const raw = await command(['GET', `resume-studio:${key}`]);
  return typeof raw === 'string' ? JSON.parse(raw) : null;
}

export async function writeKey(key: StoreKey, value: unknown): Promise<void> {
  await command(['SET', `resume-studio:${key}`, JSON.stringify(value)]);
}
