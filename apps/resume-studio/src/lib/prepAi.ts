// AI for interview preparation: a prep pack for one job, and feedback on STAR stories.
import { generateJson, S } from './gemini';
import { profileForPrompt } from './profile';
import type { StarFeedback, StarStory } from './bank';
import type { Application, PrepPack, Profile } from './types';
import bankIndex from './bankIndex.json';

const SECTIONS = (bankIndex as { sections: { id: string; title: string }[] }).sections;
const SECTION_IDS = new Set(SECTIONS.map((s) => s.id));

const clean = (s: unknown, max = 600) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanList = (xs: unknown, n: number, max = 400) =>
  (Array.isArray(xs) ? xs : []).map((x) => clean(x, max)).filter(Boolean).slice(0, n);

export async function prepPack(app: Application, profile: Profile): Promise<PrepPack> {
  const jd = (app.jobText || '').slice(0, 12000);
  const raw = await generateJson<Omit<PrepPack, 'createdAt'>>({
    system: `You prepare a Java backend / full-stack candidate for the interviews of ONE specific job.
Use the job description and the candidate facts. Rules:
- overview: 3-4 sentences in simple English: what this role needs most and how his background fits; name the 2 biggest gaps honestly.
- process: the interview rounds this company TYPICALLY runs for this level, 3-6 short lines. This is general knowledge, so start the first line with "Typically:" and add a last line "Confirm the exact rounds with the recruiter." If you do not know the company, give the usual process for a company of that kind and say so.
- technical: 10-12 questions most likely for THIS job description (its skills and responsibilities), each with a short hint on what a strong answer covers, and sectionId = the most relevant question-bank section id from the list below (or "" if none).
- behavioral: 4-5 likely behavioral questions; story = which of his real projects or his job to use (only from the candidate facts).
- revise: 3-5 question-bank sections to revise first, most important first, each with a one-line reason tied to the job description. Use only ids from the list.
- questionsToAsk: 4 good questions for the interviewer, specific to this team or role.
- checklist: 6-8 concrete preparation tasks for the days before the interview (e.g. "Solve 2 medium graph problems", "Re-read the JD and map each skill to a project").
- Never invent facts about the candidate. Do not claim experience he does not have.

QUESTION-BANK SECTIONS:
${SECTIONS.map((s) => `${s.id}: ${s.title}`).join('\n')}

CANDIDATE FACTS:
${profileForPrompt(profile)}`,
    parts: [{ text: `Company: ${app.company}\nRole: ${app.title}\nLocation: ${app.location ?? 'not stated'}\n\nJOB DESCRIPTION:\n${jd || '(no job description saved; use the role title)'}` }],
    schema: S.obj({
      overview: S.str,
      process: S.strArr,
      technical: S.arr(S.obj({ question: S.str, hint: S.str, sectionId: S.str })),
      behavioral: S.arr(S.obj({ question: S.str, story: S.str })),
      revise: S.arr(S.obj({ sectionId: S.str, why: S.str })),
      questionsToAsk: S.strArr,
      checklist: S.strArr,
    }),
    temperature: 0.4,
    maxOutputTokens: 6000,
    timeoutMs: 55000,
  });
  const pack: PrepPack = {
    createdAt: new Date().toISOString(),
    overview: clean(raw.overview, 1200),
    process: cleanList(raw.process, 7, 300),
    technical: (Array.isArray(raw.technical) ? raw.technical : []).slice(0, 14).map((t) => ({
      question: clean(t?.question, 400),
      hint: clean(t?.hint, 500),
      sectionId: SECTION_IDS.has(String(t?.sectionId)) ? String(t.sectionId) : undefined,
    })).filter((t) => t.question),
    behavioral: (Array.isArray(raw.behavioral) ? raw.behavioral : []).slice(0, 6).map((b) => ({ question: clean(b?.question, 300), story: clean(b?.story, 300) })).filter((b) => b.question),
    revise: (Array.isArray(raw.revise) ? raw.revise : []).filter((r) => SECTION_IDS.has(String(r?.sectionId))).slice(0, 5).map((r) => ({ sectionId: String(r.sectionId), why: clean(r.why, 300) })),
    questionsToAsk: cleanList(raw.questionsToAsk, 6, 300),
    checklist: cleanList(raw.checklist, 10, 200),
  };
  if (!pack.technical.length) throw new Error('The AI returned an empty prep pack. Please try again.');
  return pack;
}

const numbersIn = (s: string) => new Set((s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '')));

export async function starFeedback(story: StarStory, profile: Profile, language: 'english' | 'hinglish'): Promise<StarFeedback> {
  const own = [story.situation, story.task, story.action, story.result].join('\n');
  const raw = await generateJson<Omit<StarFeedback, 'at' | 'newNumbers'>>({
    system: `You coach a software engineer on behavioral interview answers (STAR format, Amazon Leadership Principles).
Judge his story honestly and help him improve it.
- score: 0-10 for how well it would do in a real FAANG behavioral round.
- checks: 6-8 checks, each with status pass / warn / fail and a one-line detail. Always include: Situation is brief and clear; Task states HIS responsibility; Action is specific and uses "I" not "we" (and is the longest part); Result is measurable or clearly stated; Lesson learned; Fits the chosen principles (${story.principles.join(', ') || 'none chosen'}); Length speakable in about 2 minutes.
- improved: rewrite each part in first-person spoken English, concise. Use ONLY facts from his story and the candidate facts. Never invent numbers, names or outcomes; where a number or detail is missing, write a placeholder like [how much time it saved].
- followUps: 4 follow-up questions an interviewer would ask about this story.
- tip: one most important thing to fix.
- "detail" texts and "tip": ${language === 'hinglish' ? 'simple Hinglish (Hindi in Latin script, technical words in English)' : 'simple English'}. "improved" and "followUps": English.

CANDIDATE FACTS:
${profileForPrompt(profile)}`,
    parts: [{ text: `Story title: ${story.title}\nFrom: ${story.source}\n\nSITUATION:\n${story.situation}\n\nTASK:\n${story.task}\n\nACTION:\n${story.action}\n\nRESULT:\n${story.result}` }],
    schema: S.obj({
      score: { type: 'NUMBER' },
      checks: S.arr(S.obj({ label: S.str, status: S.str, detail: S.str })),
      improved: S.obj({ situation: S.str, task: S.str, action: S.str, result: S.str }),
      followUps: S.strArr,
      tip: S.str,
    }),
    temperature: 0.3,
    maxOutputTokens: 4000,
  });
  const improved = {
    situation: clean(raw.improved?.situation, 1500),
    task: clean(raw.improved?.task, 1500),
    action: clean(raw.improved?.action, 3000),
    result: clean(raw.improved?.result, 1500),
  };
  // Flag any number the AI used that is not in his own story or profile.
  const allowed = new Set([...numbersIn(own), ...numbersIn(profileForPrompt(profile))]);
  const used = numbersIn(Object.values(improved).join(' '));
  const newNumbers = [...used].filter((n) => !allowed.has(n));
  return {
    at: new Date().toISOString(),
    score: Math.max(0, Math.min(10, Math.round(Number(raw.score) || 0))),
    checks: (Array.isArray(raw.checks) ? raw.checks : []).slice(0, 10).map((c) => ({
      label: clean(c?.label, 120),
      status: (c?.status === 'pass' || c?.status === 'fail' ? c.status : 'warn') as 'pass' | 'warn' | 'fail',
      detail: clean(c?.detail, 400),
    })).filter((c) => c.label),
    improved,
    followUps: cleanList(raw.followUps, 6, 300),
    tip: clean(raw.tip, 500),
    newNumbers,
  };
}
