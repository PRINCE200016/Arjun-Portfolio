import { NextResponse } from 'next/server';
import { explainTopic, mockTest } from '@/lib/studyAi';
import { errorResponse, loadProfile, readJson } from '@/lib/server';

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await readJson<{
      kind?: 'test' | 'explain';
      sectionId?: string;
      topicId?: string;
      focusTopics?: string[];
      doubt?: string;
      language?: 'english' | 'hinglish';
      overrides?: unknown;
    }>(req);
    const language = body.language === 'english' ? 'english' : 'hinglish';
    if (!body.sectionId) throw new Error('Pick a section first.');
    const profile = await loadProfile(body.overrides);
    if (body.kind === 'test') {
      const focus = Array.isArray(body.focusTopics) ? body.focusTopics.filter((x) => typeof x === 'string').slice(0, 20) : [];
      return NextResponse.json({ questions: await mockTest(body.sectionId, focus, language, profile) });
    }
    if (body.kind === 'explain') {
      if (!body.topicId) throw new Error('Pick a topic first.');
      const doubt = typeof body.doubt === 'string' && body.doubt.trim() ? body.doubt.trim() : undefined;
      return NextResponse.json({ text: await explainTopic(body.sectionId, body.topicId, language, profile, doubt) });
    }
    throw new Error('Unknown request.');
  } catch (e) {
    return errorResponse(e);
  }
}
