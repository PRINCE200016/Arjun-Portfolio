import { NextResponse } from 'next/server';
import { starFeedback } from '@/lib/prepAi';
import { errorResponse, loadProfile, readJson } from '@/lib/server';
import type { StarStory } from '@/lib/bank';

export const maxDuration = 60;

const text = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');

export async function POST(req: Request) {
  try {
    const body = await readJson<{ story?: Partial<StarStory>; language?: string; overrides?: unknown }>(req);
    const s = body.story;
    if (!s) throw new Error('Write a story first.');
    const story: StarStory = {
      id: text(s.id, 40), title: text(s.title, 200), source: text(s.source, 200),
      principles: Array.isArray(s.principles) ? s.principles.filter((p) => typeof p === 'string').slice(0, 6) : [],
      situation: text(s.situation, 3000), task: text(s.task, 3000), action: text(s.action, 5000), result: text(s.result, 3000),
      updatedAt: new Date().toISOString(),
    };
    if ([story.situation, story.task, story.action, story.result].join('').trim().length < 60) {
      throw new Error('Write at least a few lines in Situation, Task, Action and Result first.');
    }
    const profile = await loadProfile(body.overrides);
    const feedback = await starFeedback(story, profile, body.language === 'english' ? 'english' : 'hinglish');
    return NextResponse.json({ feedback });
  } catch (e) {
    return errorResponse(e);
  }
}
