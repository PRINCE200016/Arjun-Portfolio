// Guards against AI hallucination: every number in a bullet must come from the facts it cites
// (or at least from the profile), and every skill must be in the allowed list.
import type { Fact, Profile, ResumeBullet, ResumeData, ValidationNote } from './types';

const NUM_RE = /\d[\d,]*(?:\.\d+)?\+?/g;

const normNum = (n: string) => n.replace(/,/g, '').replace(/\+$/, '');

export function numbersIn(text: string): string[] {
  return (text.match(NUM_RE) ?? []).map(normNum).filter((n) => n.length > 0);
}

function allFacts(p: Profile): Fact[] {
  return [...p.experience.flatMap((e) => e.facts), ...p.projects.flatMap((x) => x.facts), ...p.achievements];
}

export function profileText(p: Profile): string {
  return [
    p.education.degree, p.education.field, p.education.school, String(p.education.year), ...p.education.coursework,
    ...p.experience.flatMap((e) => [e.company, e.role, e.start, e.end, ...e.tech, ...e.facts.map((f) => f.text)]),
    ...p.projects.flatMap((x) => [x.name, x.tagline, ...x.tech, ...x.facts.map((f) => f.text)]),
    ...p.achievements.map((a) => a.text),
    ...p.skills,
  ].join('\n');
}

/** True when every number in `text` appears in `source`. Years (e.g. 2024-2026) are allowed if in the profile. */
export function numbersSupported(text: string, source: string): string[] {
  const available = new Set(numbersIn(source));
  return numbersIn(text).filter((n) => !available.has(n));
}

export function validateBullets(
  bullets: ResumeBullet[] | undefined,
  owner: { facts: Fact[] },
  profileAll: string,
  notes: ValidationNote[],
  label: string
): ResumeBullet[] {
  const byId = new Map(owner.facts.map((f) => [f.id, f]));
  const out: ResumeBullet[] = [];
  for (const b of bullets ?? []) {
    const text = (b.text ?? '').replace(/\s+/g, ' ').replace(/[–—]/g, '-').trim();
    const sources = (b.sourceIds ?? []).map((id) => byId.get(id)).filter((f): f is Fact => Boolean(f));
    if (!text || sources.length === 0) {
      notes.push({ level: 'warn', message: `${label}: dropped a line with no matching source fact.` });
      continue;
    }
    const srcText = sources.map((s) => s.text).join(' ');
    const unsupported = numbersSupported(text, srcText).filter((n) => numbersSupported(n, profileAll).length > 0);
    if (unsupported.length) {
      notes.push({
        level: 'warn',
        message: `${label}: AI used number(s) ${unsupported.join(', ')} that are not in your facts, so the original fact was restored.`,
      });
      out.push({ text: sources[0].text, sourceIds: [sources[0].id], restored: true });
      continue;
    }
    out.push({ text, sourceIds: sources.map((s) => s.id) });
  }
  return out;
}

export function canonicalSkills(items: string[], allowed: string[], notes: ValidationNote[]): string[] {
  const map = new Map(allowed.map((s) => [s.toLowerCase(), s]));
  const result: string[] = [];
  const rejected: string[] = [];
  for (const raw of items) {
    const key = raw.trim().toLowerCase();
    const compact = key.replace(/[^a-z0-9]/g, '');
    const hit =
      map.get(key) ??
      allowed.find((s) => s.toLowerCase().replace(/[^a-z0-9]/g, '') === compact) ??
      // e.g. "Debugging" -> "Production Debugging"; only for words long enough to be specific
      (compact.length >= 5 ? allowed.find((s) => s.toLowerCase().split(/[^a-z0-9]+/).includes(key)) : undefined);
    if (hit) {
      if (!result.includes(hit)) result.push(hit);
    } else if (raw.trim()) {
      rejected.push(raw.trim());
    }
  }
  if (rejected.length) {
    notes.push({ level: 'info', message: `Skipped skills that are not in your profile: ${rejected.join(', ')}.` });
  }
  return result;
}

/** Final pass over a resume edited by hand or by AI: flag numbers that are not in the profile. */
export function auditResume(resume: ResumeData, profile: Profile): ValidationNote[] {
  const notes: ValidationNote[] = [];
  const all = profileText(profile);
  const check = (text: string, where: string) => {
    const bad = numbersSupported(text, all);
    if (bad.length) notes.push({ level: 'warn', message: `${where}: ${bad.join(', ')} is not in your profile facts. Double-check it.` });
  };
  check(resume.summary, 'Summary');
  resume.experience.forEach((e) => e.bullets.forEach((b) => check(b.text, e.company)));
  resume.projects.forEach((p) => p.bullets.forEach((b) => check(b.text, p.name)));
  return notes;
}

export { allFacts };
