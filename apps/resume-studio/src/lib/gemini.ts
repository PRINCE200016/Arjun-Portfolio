// Minimal Gemini REST client with a model fallback chain and JSON output.
// Measured Nov 2026: flash-lite models answer in ~1-3 s; gemini-3.5-flash is slower but stronger;
// gemini-2.5-flash is retired (404).
const MODELS = [
  process.env.GEMINI_MODEL,
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
].filter((m): m is string => Boolean(m));

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export class GeminiError extends Error {}

function apiKey(): string {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) throw new GeminiError('GEMINI_API_KEY is not set on the server.');
  return key;
}

interface CallOptions {
  system: string;
  parts: GeminiPart[];
  /** OpenAPI-style schema for structured JSON output */
  schema?: Record<string, unknown>;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

async function callOnce(model: string, opts: CallOptions, useSchema: boolean): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 45000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey() },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: 'user', parts: opts.parts }],
          generationConfig: {
            temperature: opts.temperature ?? 0.3,
            maxOutputTokens: opts.maxOutputTokens ?? 8192,
            ...(opts.schema ? { responseMimeType: 'application/json' } : {}),
            ...(opts.schema && useSchema ? { responseSchema: opts.schema } : {}),
          },
        }),
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      const err = new GeminiError(`${model}: ${res.status} ${body.error?.message ?? res.statusText}`);
      (err as GeminiError & { status?: number }).status = res.status;
      throw err;
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
    if (!text) throw new GeminiError(`${model}: empty response`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** Calls Gemini, trying each model in turn. Returns raw text. */
export async function generateText(opts: CallOptions): Promise<string> {
  const errors: string[] = [];
  for (const model of MODELS) {
    try {
      try {
        return await callOnce(model, opts, true);
      } catch (first) {
        // Busy or rate-limited ("high demand"): wait a moment and try the same model once more.
        const st = (first as { status?: number }).status;
        if (st !== 503 && st !== 429) throw first;
        await new Promise((r) => setTimeout(r, 1500));
        return await callOnce(model, opts, true);
      }
    } catch (e) {
      const status = (e as { status?: number }).status;
      // Some models reject responseSchema; retry once with plain JSON mode.
      if (opts.schema && status === 400 && !/api key/i.test(String((e as Error).message))) {
        try {
          return await callOnce(model, opts, false);
        } catch (e2) {
          errors.push(String((e2 as Error).message));
          continue;
        }
      }
      errors.push((e as Error).name === 'AbortError' ? `${model}: timeout` : String((e as Error).message));
      if (status === 401 || status === 403 || (status === 400 && /api key/i.test(String((e as Error).message)))) break;
    }
  }
  throw new GeminiError(`AI is unavailable right now. ${errors.join(' | ')}`);
}

/** Calls Gemini and parses a JSON object from the reply. */
export async function generateJson<T>(opts: CallOptions & { schema: Record<string, unknown> }): Promise<T> {
  const text = await generateText(opts);
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T;
    throw new GeminiError('The AI returned an unreadable answer. Please try again.');
  }
}

// Small helpers to keep schemas readable
export const S = {
  str: { type: 'STRING' },
  num: { type: 'NUMBER', nullable: true },
  strArr: { type: 'ARRAY', items: { type: 'STRING' } },
  numArr: { type: 'ARRAY', items: { type: 'NUMBER' } },
  obj: (properties: Record<string, unknown>, required?: string[]) => ({
    type: 'OBJECT',
    properties,
    required: required ?? Object.keys(properties),
  }),
  arr: (items: unknown) => ({ type: 'ARRAY', items }),
};
