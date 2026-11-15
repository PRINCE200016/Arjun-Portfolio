import { NextRequest, NextResponse } from 'next/server';
import { getBotResponse, ChatMessage } from '@/lib/chatbotEngine';
import { personalInfo, getContextForChatbot } from '@/data/portfolioData';

export const maxDuration = 30;

// Tried in order; retired or overloaded models are skipped automatically.
// Measured Nov 2026: the flash-lite models answer in ~1 s; gemini-3.5-flash takes ~19 s;
// gemini-2.5-flash is retired (404) and gemini-flash-latest timed out.
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
].filter((m): m is string => Boolean(m));

const PER_MODEL_TIMEOUT_MS = 8000;
const TOTAL_BUDGET_MS = 22000;

const contactInfo = {
  email: personalInfo.email,
  phone: personalInfo.phone,
  linkedin: personalInfo.linkedin,
  github: personalInfo.github,
};

type GeminiContent = { role: 'user' | 'model'; parts: { text: string }[] };

function toGeminiHistory(history: unknown): GeminiContent[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m): m is ChatMessage => !!m && typeof m === 'object' && typeof (m as ChatMessage).content === 'string')
    .slice(-6)
    .map((m) => ({ role: m.isUser ? 'user' : 'model', parts: [{ text: m.content.slice(0, 2000) }] }));
}

async function askGemini(
  apiKey: string,
  query: string,
  history: unknown
): Promise<{ answer: string; model: string } | { error: string }> {
  // Gemini requires the conversation to start with a user turn
  const past = toGeminiHistory(history);
  while (past.length && past[0].role !== 'user') past.shift();
  const contents: GeminiContent[] = [...past, { role: 'user', parts: [{ text: query.slice(0, 2000) }] }];

  const started = Date.now();
  const errors: string[] = [];

  for (const model of GEMINI_MODELS) {
    if (Date.now() - started > TOTAL_BUDGET_MS) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: getContextForChatbot() }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { error?: { message?: string } })?.error?.message ?? res.statusText;
        errors.push(`${model}: ${res.status} ${String(msg).slice(0, 120)}`);
        // A bad key will fail the same way on every model
        if (res.status === 400 && /api key/i.test(String(msg))) break;
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      if (text) return { answer: text, model };
      errors.push(`${model}: empty response`);
    } catch (e) {
      errors.push(`${model}: ${(e as Error).name === 'AbortError' ? 'timeout' : (e as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
  }
  return { error: errors.join(' | ') || 'no model available' };
}

export async function POST(request: NextRequest) {
  let body: { query?: unknown; history?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON in request body' }, { status: 400 });
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (!query) {
    return NextResponse.json({ error: 'Query is required' }, { status: 400 });
  }
  const history = Array.isArray(body.history) ? (body.history as ChatMessage[]) : [];

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || process.env.GOOGLE_API_KEY;

  let aiError: string | undefined;
  if (apiKey) {
    const result = await askGemini(apiKey, query, history);
    if ('answer' in result) {
      return NextResponse.json({ answer: result.answer, source: 'ai', model: result.model, contactInfo, query });
    }
    aiError = result.error;
    console.warn('Gemini unavailable, using local engine:', aiError);
  }

  // Deterministic local engine: always answers, even without an API key
  return NextResponse.json({
    answer: getBotResponse(query, history),
    source: 'local',
    aiStatus: apiKey ? `error: ${aiError}` : 'no api key configured',
    contactInfo,
    query,
  });
}
