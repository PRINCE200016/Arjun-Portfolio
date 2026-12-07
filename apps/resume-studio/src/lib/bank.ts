// Question bank, spaced revision, DSA tracker, timed practice and STAR stories.
// Pure functions only, so both the pages and the daily email can use them.
import type { Application } from './types';
import type { StudyState } from './studyPlan';

export type Level = 'easy' | 'medium' | 'hard';

export interface BankQuestion {
  id: string;
  sec: string;
  sub: string;
  lvl: Level;
  /** Question text (HTML from the book) */
  q: string;
  samjho?: string;
  bolo?: string;
  code?: string;
  diagram?: string;
  trap?: string;
  practice?: { label: string; url: string };
}

export interface BankData {
  sections: { id: string; title: string; count: number }[];
  questions: BankQuestion[];
}

/** Revision state of one question (Leitner boxes). */
export interface CardState {
  box: number; // 0 = learning … 6 = well known
  due: string; // YYYY-MM-DD
  first: string; // day it was first reviewed
  last: string;
  seen: number;
  lapses: number;
  /** Times he revealed the answer and hid it again, or rated himself (one revision each) */
  revisions?: number;
}

export interface DsaState {
  status: 'todo' | 'solved' | 'redo';
  solves: number;
  lastAt?: string;
  /** When to solve it again from scratch */
  due?: string;
}

/** A question he wrote himself, e.g. one he got stuck on in a real interview. */
export interface CustomQuestion {
  id: string; // starts with "X"
  q: string;
  answer: string;
  source: string; // e.g. "Amazon · Round 1"
  appId?: string;
  createdAt: string;
}

export interface PracticeSession {
  id: string;
  at: string;
  kind: 'oa' | 'design';
  items: string[]; // question ids
  minutes: number;
  usedMinutes: number;
  /** OA: problems solved; design: self score 1-5 */
  solved?: string[];
  selfScore?: number;
  notes?: Record<string, string>;
}

export interface BankState {
  version: 1;
  cards: Record<string, CardState>;
  dsa: Record<string, DsaState>;
  custom: CustomQuestion[];
  /** Questions reviewed per day */
  activity: Record<string, number>;
  practice: PracticeSession[];
  settings: { newPerDay: number };
}

export const emptyBankState = (): BankState => ({
  version: 1, cards: {}, dsa: {}, custom: [], activity: {}, practice: [], settings: { newPerDay: 10 },
});

export function normalizeBank(x: Partial<BankState> | null | undefined): BankState {
  const e = emptyBankState();
  if (!x || x.version !== 1) return e;
  return { ...e, ...x, settings: { ...e.settings, ...x.settings } };
}

// ─── Dates (local calendar days) ───────────────────────────────────
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function addDaysKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

export function daysBetween(fromKey: string, toKey: string): number {
  const [a, b] = [fromKey, toKey].map((k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); });
  return Math.round((b - a) / 864e5);
}

// ─── Spaced revision ───────────────────────────────────────────────
/** Days until the next review after answering correctly from each box. */
export const INTERVALS = [1, 2, 4, 7, 15, 30, 60];
export const MAX_BOX = INTERVALS.length - 1;

/** "I know this" moves the card up one box; "Revise" sends it back to box 0 for tomorrow. */
export function review(s: BankState, id: string, knew: boolean, today = dayKey()): BankState {
  const prev = s.cards[id];
  const box = knew ? Math.min((prev ? prev.box : 0) + (prev ? 1 : 2), MAX_BOX) : 0;
  const card: CardState = {
    box,
    due: addDaysKey(today, knew ? INTERVALS[box] : 1),
    first: prev?.first ?? today,
    last: today,
    seen: (prev?.seen ?? 0) + 1,
    lapses: (prev?.lapses ?? 0) + (knew ? 0 : 1),
    revisions: (prev?.revisions ?? 0) + (prev ? 1 : 0),
  };
  return { ...s, cards: { ...s.cards, [id]: card }, activity: { ...s.activity, [today]: (s.activity[today] ?? 0) + 1 } };
}

/** First read: the answer gets hidden and the question enters revision (comes back tomorrow). */
export function markRead(s: BankState, id: string, today = dayKey()): BankState {
  if (s.cards[id]) return s;
  const card: CardState = { box: 1, due: addDaysKey(today, 1), first: today, last: today, seen: 1, lapses: 0, revisions: 0 };
  return { ...s, cards: { ...s.cards, [id]: card }, activity: { ...s.activity, [today]: (s.activity[today] ?? 0) + 1 } };
}

/** Revealed the answer and hid it again without rating: counts as one revision, schedule unchanged. */
export function countRevision(s: BankState, id: string, today = dayKey()): BankState {
  const prev = s.cards[id];
  if (!prev) return markRead(s, id, today);
  const card: CardState = { ...prev, last: today, revisions: (prev.revisions ?? 0) + 1 };
  return { ...s, cards: { ...s.cards, [id]: card }, activity: { ...s.activity, [today]: (s.activity[today] ?? 0) + 1 } };
}

export type CardStatus = 'new' | 'learning' | 'known' | 'weak';

/**
 * known = rated "I know this" enough times to reach box 3+;
 * weak = low confidence (rated "Revise" and not recovered) or read but not revised for 3+ days;
 * learning = everything in between.
 */
export function cardStatus(c?: CardState, today = dayKey()): CardStatus {
  if (!c) return 'new';
  if (c.box >= 3) return 'known';
  if (c.lapses > 0 && c.box <= 1) return 'weak';
  if (!(c.revisions ?? 0) && c.first && daysBetween(c.first, today) >= 3) return 'weak';
  return 'learning';
}

export const isDue = (c: CardState | undefined, today = dayKey()) => Boolean(c && c.due <= today);

/** Today's queue: due cards first (oldest first), then new ones up to the daily limit. */
export function todayQueue(s: BankState, ids: string[], today = dayKey()): { due: string[]; fresh: string[] } {
  const due = ids.filter((id) => isDue(s.cards[id], today)).sort((a, b) => s.cards[a].due.localeCompare(s.cards[b].due));
  const introducedToday = Object.values(s.cards).filter((c) => c.first === today).length;
  const room = Math.max(0, s.settings.newPerDay - introducedToday);
  const fresh = ids.filter((id) => !s.cards[id]).slice(0, room);
  return { due, fresh };
}

// ─── DSA tracker ───────────────────────────────────────────────────
/** Solved problems come back for a from-scratch re-solve after 3, then 7, 14 and 30 days. */
export const RESOLVE_DAYS = [3, 7, 14, 30];

export function markDsa(s: BankState, id: string, status: DsaState['status'], today = dayKey()): BankState {
  const prev = s.dsa[id] ?? { status: 'todo', solves: 0 };
  let next: DsaState;
  if (status === 'solved') {
    const solves = prev.solves + 1;
    next = { status, solves, lastAt: today, due: solves > RESOLVE_DAYS.length ? undefined : addDaysKey(today, RESOLVE_DAYS[solves - 1]) };
  } else if (status === 'redo') {
    next = { ...prev, status, lastAt: today, due: today };
  } else {
    next = { status: 'todo', solves: 0 };
  }
  return { ...s, dsa: { ...s.dsa, [id]: next } };
}

export const dsaDue = (d: DsaState | undefined, today = dayKey()) =>
  Boolean(d && (d.status === 'redo' || (d.status === 'solved' && d.due && d.due <= today)));

// ─── Activity and streak (question bank + study plan) ──────────────
export function combinedActivity(bank: BankState | null, study: StudyState | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const src of [bank?.activity, study?.activity]) {
    for (const [k, v] of Object.entries(src ?? {})) out[k] = (out[k] ?? 0) + (v || 0);
  }
  for (const p of bank?.practice ?? []) {
    const k = dayKey(new Date(p.at));
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export function streakOf(activity: Record<string, number>, today = dayKey()): number {
  let n = 0;
  let k = (activity[today] ?? 0) > 0 ? today : addDaysKey(today, -1); // today not done yet does not break it
  while ((activity[k] ?? 0) > 0) { n++; k = addDaysKey(k, -1); }
  return n;
}

// ─── STAR stories ──────────────────────────────────────────────────
export interface StarFeedback {
  at: string;
  score: number; // 0-10
  checks: { label: string; status: 'pass' | 'warn' | 'fail'; detail: string }[];
  improved: { situation: string; task: string; action: string; result: string };
  followUps: string[];
  tip: string;
  /** Numbers the AI used that are not in his own text (should be checked) */
  newNumbers: string[];
}

export interface StarStory {
  id: string;
  title: string;
  source: string; // which project or job it comes from
  principles: string[];
  situation: string;
  task: string;
  action: string;
  result: string;
  updatedAt: string;
  feedback?: StarFeedback;
}

export interface StoriesState {
  version: 1;
  stories: StarStory[];
}

export const LEADERSHIP_PRINCIPLES = [
  'Customer Obsession', 'Ownership', 'Invent and Simplify', 'Are Right, A Lot', 'Learn and Be Curious', 'Hire and Develop the Best',
  'Insist on the Highest Standards', 'Think Big', 'Bias for Action', 'Frugality', 'Earn Trust', 'Dive Deep',
  'Have Backbone; Disagree and Commit', 'Deliver Results', 'Strive to be Earth\'s Best Employer', 'Success and Scale Bring Broad Responsibility',
];

/** The six stories from the question bank (section 14), with only the facts he already has. He fills in the rest. */
export function starterStories(now = new Date().toISOString()): StarStory[] {
  const base = (id: string, title: string, source: string, principles: string[], hint: Partial<StarStory>): StarStory => ({
    id, title, source, principles, situation: '', task: '', action: '', result: '', updatedAt: now, ...hint,
  });
  return [
    base('s1', 'Exactly-once payments', 'HydraPay', ['Dive Deep', 'Insist on the Highest Standards'], {
      result: '600 concurrent transfers and a 16-way duplicate storm in tests: 0 double debits, 0 deadlocks; 444 req/s at 97 ms P99.',
    }),
    base('s2', 'Solo SaaS owner', 'SYNO', ['Ownership', 'Deliver Results', 'Bias for Action'], {
      result: 'Web + Android product with 1,100+ automated tests, built as the sole developer.',
    }),
    base('s3', 'The AI that broke', 'TripMind AI', ['Learn and Be Curious', 'Are Right, A Lot'], {
      result: '3-source verification (typically 7-8 of 8 places verified) and a model fallback chain with timeouts.',
    }),
    base('s4', 'Client delivery', 'D-Table Analytics', ['Customer Obsession', 'Earn Trust'], {}),
    base('s5', 'Production bug', 'D-Table Analytics', ['Dive Deep', 'Ownership'], {}),
    base('s6', 'Data migration', 'D-Table Analytics', ['Insist on the Highest Standards'], {}),
  ];
}

export function storyComplete(s: StarStory): boolean {
  return [s.situation, s.task, s.action, s.result].every((x) => x.trim().length >= 20);
}

// ─── Summary for the daily email ───────────────────────────────────
export interface PrepSummary {
  due: number;
  newToday: number;
  streak: number;
  dsaDue: string[];
  sample: string[];
  weakSections: string[];
  /** Weakest topic mock tests, e.g. "Polymorphism (Hard 40%)" */
  weakTests?: string[];
  upcoming: { company: string; title: string; date: string; days: number }[];
}

export function prepSummary(
  bank: BankState | null,
  study: StudyState | null,
  apps: Application[] | null,
  index: { sections: { id: string; title: string }[]; questions: { id: string; sec: string; q: string }[] },
  today = dayKey()
): PrepSummary {
  const b = normalizeBank(bank);
  const ids = index.questions.map((q) => q.id);
  const { due, fresh } = todayQueue(b, ids, today);
  const customDue = b.custom.filter((c) => isDue(b.cards[c.id], today));
  const text = new Map(index.questions.map((q) => [q.id, q.q]));
  const dsa = index.questions.filter((q) => q.sec === 'dsa' && dsaDue(b.dsa[q.id], today)).map((q) => q.q);

  const weakBySec: Record<string, number> = {};
  for (const q of index.questions) if (cardStatus(b.cards[q.id]) === 'weak') weakBySec[q.sec] = (weakBySec[q.sec] ?? 0) + 1;
  const title = new Map(index.sections.map((s) => [s.id, s.title.replace(/^\d+\.\s*/, '')]));
  const weakSections = Object.entries(weakBySec).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id, n]) => `${title.get(id) ?? id} (${n})`);

  const upcoming = (apps ?? [])
    .filter((a) => a.interviewAt && ['applied', 'oa', 'interview'].includes(a.status))
    .map((a) => ({ company: a.company, title: a.title, date: dayKey(new Date(a.interviewAt!)), days: daysBetween(today, dayKey(new Date(a.interviewAt!))) }))
    .filter((x) => x.days >= 0 && x.days <= 7)
    .sort((x, y) => x.days - y.days);

  return {
    due: due.length + customDue.length,
    newToday: fresh.length,
    streak: streakOf(combinedActivity(b, study), today),
    dsaDue: dsa,
    sample: [...customDue.map((c) => c.q), ...due.map((id) => text.get(id) ?? id)].slice(0, 5),
    weakSections,
    upcoming,
  };
}

export const hasPrepNews = (p: PrepSummary) => p.due > 0 || p.dsaDue.length > 0 || p.upcoming.length > 0;
