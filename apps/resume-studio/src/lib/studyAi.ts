// AI help for the interview study plan: section mock tests (MCQ) and topic explanations.
import { generateJson, generateText, S } from './gemini';
import { profileForPrompt } from './profile';
import { prepForPrompt } from './projectPrep';
import { QUESTIONS_PER_TEST, sectionById, type StudySection } from './studyPlan';
import type { Profile } from './types';

export interface McqQuestion {
  topicId: string;
  question: string;
  options: string[];
  answer: number; // index into options
  explanation: string;
}

type Language = 'english' | 'hinglish';

const langRule = (l: Language) =>
  l === 'hinglish'
    ? 'Write in simple Hinglish (Hindi in Latin script mixed with English). Keep every technical term in English.'
    : 'Write in simple, clear English.';

/** Project facts are only needed for the projects and behavioral sections. */
const candidateContext = (sec: StudySection, profile: Profile) =>
  sec.id === 'projects' || sec.id === 'behavioral'
    ? `\n\nCANDIDATE FACTS (questions about his projects must use only these facts):\n${profileForPrompt(profile)}\n\nPROJECT DEEP DIVES:\n${prepForPrompt(profile.prepNotes)}`
    : '';

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function mockTest(sectionId: string, focusTopics: string[], language: Language, profile: Profile): Promise<McqQuestion[]> {
  const sec = sectionById(sectionId);
  if (!sec) throw new Error('Unknown section.');
  const validIds = new Set(sec.topics.map((t) => t.id));
  const focus = focusTopics.filter((id) => validIds.has(id));
  const topicList = sec.topics.map((t) => `[${t.id}] ${t.title}: ${t.points}`).join('\n');

  const raw = await generateJson<{ questions: McqQuestion[] }>({
    system: `You write a mock interview test (multiple choice) for a Java backend / full-stack software engineer candidate preparing for SDE interviews in India.
Section: ${sec.title}.
- Exactly ${QUESTIONS_PER_TEST} questions, interview level (not trivia), mixing concept, "what happens if", code-output and scenario questions.
- Cover as many different topics as possible.${focus.length ? ` He failed earlier on these topics, so put at least ${Math.min(focus.length * 2, 6)} questions on them: ${focus.join(', ')}.` : ''}
- Each question: topicId (one of the ids below), question, exactly 4 options, answer = index (0-3) of the single correct option, explanation (2-3 sentences: why the answer is right and why the most tempting wrong option is wrong).
- Exactly one option must be correct. No "all of the above" / "none of the above". Options similar in length.
- Code in questions: short Java snippets inline in the text, no markdown fences.
- ${langRule(language)}

TOPICS:
${topicList}${candidateContext(sec, profile)}`,
    parts: [{ text: `Write the ${QUESTIONS_PER_TEST}-question test for "${sec.title}" now.` }],
    schema: S.obj({
      questions: S.arr(S.obj({ topicId: S.str, question: S.str, options: S.strArr, answer: { type: 'INTEGER' }, explanation: S.str })),
    }),
    temperature: 0.8,
    maxOutputTokens: 8000,
    timeoutMs: 55000,
  });

  const questions = (raw.questions ?? [])
    .filter((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .slice(0, QUESTIONS_PER_TEST)
    .map((q) => {
      // Shuffle options so the correct answer is not always in the same position.
      const order = shuffle([0, 1, 2, 3]);
      return {
        topicId: validIds.has(q.topicId) ? q.topicId : sec.topics[0].id,
        question: q.question.trim(),
        options: order.map((i) => String(q.options[i]).trim()),
        answer: order.indexOf(q.answer),
        explanation: String(q.explanation ?? '').trim(),
      };
    });
  if (questions.length < Math.ceil(QUESTIONS_PER_TEST * 0.8)) {
    throw new Error('The AI returned an incomplete test. Please try again.');
  }
  return questions;
}

export async function explainTopic(
  sectionId: string,
  topicId: string,
  language: Language,
  profile: Profile,
  doubt?: string
): Promise<string> {
  const sec = sectionById(sectionId);
  const topic = sec?.topics.find((t) => t.id === topicId);
  if (!sec || !topic) throw new Error('Unknown topic.');
  return generateText({
    system: `You are a friendly senior engineer helping a Java backend candidate prepare for SDE interviews.
${langRule(language)}
Plain text only: no markdown symbols like #, * or backticks. Use short paragraphs and lines starting with "- " for lists. Code: short Java lines, indented by 4 spaces.
${doubt
  ? 'Answer his doubt directly and correctly first, then add one tip on how this comes up in interviews. Under 250 words.'
  : `Teach the topic for interview revision, under 400 words, in this order:
1. Simple explanation (with a real-world analogy)
2. Key points to remember
3. A tiny Java example if it helps
4. Two likely interview questions with crisp answers
5. Common mistakes candidates make`}
If the topic is about his own projects, use only the candidate facts given.${candidateContext(sec, profile)}`,
    parts: [{ text: `Section: ${sec.title}\nTopic: ${topic.title} (${topic.points})${doubt ? `\n\nHis doubt: ${doubt.slice(0, 1500)}` : ''}` }],
    temperature: 0.4,
    maxOutputTokens: 2000,
  });
}
