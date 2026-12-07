import { NextResponse } from 'next/server';
import { mockTest } from '@/lib/mockAi';
import { subById, type MockLevel } from '@/lib/mockTopics';
import { errorResponse, readJson } from '@/lib/server';

export const maxDuration = 60;

const LEVELS: MockLevel[] = ['easy', 'medium', 'hard', 'mixed'];
const strings = (x: unknown, n: number, max: number) =>
  (Array.isArray(x) ? x : []).filter((s): s is string => typeof s === 'string').slice(-n).map((s) => s.slice(0, max));

export async function POST(req: Request) {
  try {
    const body = await readJson<{ subId?: string; level?: string; avoidStems?: unknown; avoidIds?: unknown }>(req);
    if (!body.subId || !subById(body.subId)) throw new Error('Pick a topic first.');
    const level = LEVELS.includes(body.level as MockLevel) ? (body.level as MockLevel) : 'easy';
    const result = await mockTest(body.subId, level, strings(body.avoidStems, 80, 110), strings(body.avoidIds, 600, 20));
    return NextResponse.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
