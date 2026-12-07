// Generates topic-wise MCQ mock tests and checks every answer with a second, independent pass.
import { generateJson, S } from './gemini';
import { qHash, QUESTIONS_PER_MOCK, subById, type MockLevel, type MockQuestion } from './mockTopics';

type Lvl = MockQuestion['level'];

const LEVEL_RULES: Record<Lvl, string> = {
  easy: 'EASY: definitions, basic rules and simple facts a fresher must know. One concept per question. Short code (if any) with an obvious flow.',
  medium: 'MEDIUM: behaviour and "what happens if" questions, predicting the output of short Java code, common pitfalls, choosing between two approaches. This is a typical SDE-1 technical screen.',
  hard: 'HARD (FAANG level): the difficulty of a Google/Amazon/Meta SDE-1/SDE-2 technical round. Tricky code output that combines two or more concepts, subtle edge cases, concurrency/memory-model semantics, performance and complexity trade-offs, and realistic production scenarios. Wrong options must be the mistakes strong candidates actually make. No trivia, no obscure API names, no questions that depend on memorising version numbers.',
};

const TYPES = ['concept', 'output', 'bug', 'scenario', 'complexity'] as const;

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const clean = (s: unknown, max: number) => String(s ?? '').trim().slice(0, max);

interface RawQ { level?: string; type?: string; question?: string; code?: string; options?: unknown[]; answer?: number; explanation?: string }

export async function mockTest(subId: string, level: MockLevel, avoidStems: string[], avoidIds: string[]): Promise<{ questions: MockQuestion[]; unverified: number }> {
  const sub = subById(subId);
  if (!sub) throw new Error('Unknown topic.');
  // Ask for a few extra so questions that fail the answer check can be dropped.
  const plan: Record<Lvl, number> = level === 'mixed' ? { easy: 4, medium: 5, hard: 4 } : { easy: 0, medium: 0, hard: 0, [level]: QUESTIONS_PER_MOCK + 3 };
  const levels = (Object.keys(plan) as Lvl[]).filter((l) => plan[l] > 0);
  // Different emphasis each attempt so repeated tests on the same topic stay new.
  const points = sub.points.split(/[;,]\s*/).filter(Boolean);
  const focus = shuffle(points).slice(0, Math.min(3, points.length)).join(', ');
  const seed = Math.floor(Math.random() * 1e6);

  const raw = await generateJson<{ questions: RawQ[] }>({
    system: `You write multiple-choice questions for a Java backend software engineer preparing for interviews at top product companies.
Topic: ${sub.sectionTitle} → ${sub.title}
Cover: ${sub.points}${sub.whole ? '\nThis is a whole-section test: spread the questions across as many different sub-topics as possible.' : ''}
Variety seed ${seed}: this time focus especially on ${focus}. Prefer fresh angles and less common (but important) cases over the most famous textbook questions.

Write exactly ${levels.map((l) => `${plan[l]} ${l.toUpperCase()}`).join(', ')} questions.
${levels.map((l) => `- ${LEVEL_RULES[l]}`).join('\n')}

Rules:
- English only. Precise, unambiguous wording. Java 21 and current Spring Boot 3 / PostgreSQL behaviour unless the topic says otherwise.
- Mix the question types: concept, output (predict the output of code), bug (find the bug), scenario, complexity. At least a third should be "output" or "bug" when the topic is about code.
- "code": the Java/SQL snippet for the question, or "" if none. Keep code under 15 lines, properly indented, no markdown fences. Do not repeat the code inside "question".
- Exactly 4 options, exactly one correct. No "all/none of the above". Options of similar length; the correct one must not be the longest by habit.
- "answer": index 0-3 of the correct option.
- "explanation": 2-4 sentences: why the right answer is right, and why the most tempting wrong option is wrong.
- Every question must be on this topic and different from the others.${avoidStems.length ? `\n- Do NOT repeat or paraphrase these questions he has already seen; test the same ideas from a different angle if needed:\n${avoidStems.slice(-80).map((s) => `  * ${s}`).join('\n')}` : ''}`,
    parts: [{ text: `Write the questions for "${sub.title}" now.` }],
    schema: S.obj({
      questions: S.arr(S.obj({ level: S.str, type: S.str, question: S.str, code: S.str, options: S.strArr, answer: { type: 'INTEGER' }, explanation: S.str })),
    }),
    temperature: 0.9,
    maxOutputTokens: 12000,
    timeoutMs: 40000,
  });

  const avoid = new Set(avoidIds);
  const seenNow = new Set<string>();
  let qs: MockQuestion[] = (raw.questions ?? [])
    .filter((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4
      && Number.isInteger(q.answer) && (q.answer as number) >= 0 && (q.answer as number) < 4)
    .map((q) => {
      const code = clean(q.code, 1500);
      const question = clean(q.question, 1200);
      const lvl = (levels.includes(q.level as Lvl) ? q.level : levels[0]) as Lvl;
      const order = shuffle([0, 1, 2, 3]);
      return {
        id: qHash(question + code),
        level: lvl,
        type: (TYPES as readonly string[]).includes(String(q.type)) ? (q.type as MockQuestion['type']) : 'concept',
        question,
        code: code || undefined,
        options: order.map((i) => clean(q.options![i], 400)),
        answer: order.indexOf(q.answer as number),
        explanation: clean(q.explanation, 1200),
        verified: false,
      };
    })
    .filter((q) => {
      if (!q.question || q.options.some((o) => !o) || new Set(q.options).size < 4) return false;
      if (avoid.has(q.id) || seenNow.has(q.id)) return false;
      seenNow.add(q.id);
      return true;
    });

  // Second pass: solve each question independently; keep only those where both passes agree.
  let unverified = 0;
  try {
    const check = await generateJson<{ answers: { index: number; answer: number }[] }>({
      system: `You are a strict senior Java engineer checking an interview quiz. Solve every question yourself, carefully, step by step in your head (trace code exactly as the JVM would). Return the index (0-3) of the single correct option for each question. Do not trust any hint in the wording.`,
      parts: [{ text: qs.map((q, i) => `Q${i}: ${q.question}${q.code ? `\nCODE:\n${q.code}` : ''}\n${q.options.map((o, j) => `  ${j}) ${o}`).join('\n')}`).join('\n\n') }],
      schema: S.obj({ answers: S.arr(S.obj({ index: { type: 'INTEGER' }, answer: { type: 'INTEGER' } })) }),
      temperature: 0,
      maxOutputTokens: 1500,
      timeoutMs: 18000,
    });
    const byIndex = new Map((check.answers ?? []).map((a) => [a.index, a.answer]));
    qs = qs.filter((q, i) => byIndex.get(i) === q.answer).map((q) => ({ ...q, verified: true }));
  } catch {
    // The checker timed out or failed: keep the questions but say they were not double-checked.
    unverified = qs.length;
  }

  // Final selection: 10 questions, easiest first for a mixed test.
  const rank: Record<Lvl, number> = { easy: 0, medium: 1, hard: 2 };
  let picked: MockQuestion[];
  if (level === 'mixed') {
    const want: Record<Lvl, number> = { easy: 3, medium: 4, hard: 3 };
    picked = [];
    for (const l of levels) picked.push(...qs.filter((q) => q.level === l).slice(0, want[l]));
    for (const q of qs) if (picked.length < QUESTIONS_PER_MOCK && !picked.includes(q)) picked.push(q);
    picked.sort((a, b) => rank[a.level] - rank[b.level]);
  } else {
    picked = qs.slice(0, QUESTIONS_PER_MOCK);
  }
  if (picked.length < 7) throw new Error('Could not prepare enough checked questions this time. Please try again.');
  return { questions: picked, unverified: Math.min(unverified, picked.length) };
}
