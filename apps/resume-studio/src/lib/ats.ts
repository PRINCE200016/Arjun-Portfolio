// Deterministic keyword-coverage score: how many of the job's keywords appear on the resume.
import type { AtsReport, JobAnalysis, Profile, ResumeData } from './types';
import { profileText } from './validate';

const SYNONYMS: Record<string, string[]> = {
  javascript: ['js'],
  typescript: ['ts'],
  postgresql: ['postgres'],
  'object oriented': ['oop', 'object-oriented', 'ood', 'object oriented design', 'object oriented programming'],
  'rest api': ['rest apis', 'restful', 'rest'],
  'data structures': ['dsa', 'data structure'],
  algorithms: ['algorithm', 'dsa', 'algorithm design'],
  'software engineer': ['software engineering', 'software development', 'software developer'],
  'ci cd': ['ci/cd', 'continuous integration', 'github actions'],
  'spring boot': ['springboot', 'spring'],
  kafka: ['apache kafka'],
  'unit testing': ['unit tests', 'unit test', 'junit'],
  testing: ['tests', 'test'],
  sql: ['postgresql', 'mysql', 'relational databases'],
  'relational databases': ['postgresql', 'mysql', 'sql', 'relational database', 'rdbms'],
  'distributed systems': ['distributed', 'distributed computing', 'distributed system'],
  'fault tolerance': ['fault tolerant', 'fault-tolerant', 'resilience'],
  microservices: ['microservice'],
  'problem solving': ['problem-solving'],
  agile: ['scrum'],
  docker: ['containerized', 'containers'],
  'machine learning': ['ml'],
  'artificial intelligence': ['ai', 'gemini', 'openai'],
};

// Light singularisation so "requirements" matches "requirement" and "APIs" matches "API".
const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

export function norm(s: string): string {
  const words = s.toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(singular);
  return ` ${words.join(' ')} `;
}

function variants(keyword: string): string[] {
  const k = norm(keyword).trim();
  const list = new Set([k]);
  for (const [base, alts] of Object.entries(SYNONYMS)) {
    const b = norm(base).trim();
    const a = alts.map((x) => norm(x).trim());
    // A base keyword is satisfied by any of its alternates; an alternate only by its base.
    if (b === k) a.forEach((x) => list.add(x));
    else if (a.includes(k)) list.add(b);
  }
  return [...list].filter(Boolean);
}

export function containsKeyword(haystackNorm: string, keyword: string): boolean {
  // "C++ or Python or Java" is satisfied by any one of the alternatives.
  const options = keyword.split(/\s+or\s+/i).map((x) => x.trim()).filter(Boolean);
  return options.some((opt) => variants(opt).some((v) => haystackNorm.includes(` ${v} `)));
}

export function resumeText(r: ResumeData): string {
  return [
    r.headline, r.summary, r.education.line, r.education.coursework,
    ...r.experience.flatMap((e) => [e.company, e.role, ...e.bullets.map((b) => b.text)]),
    ...r.projects.flatMap((p) => [p.name, p.tagline, ...p.tech, ...p.bullets.map((b) => b.text)]),
    ...r.skills.flatMap((s) => [s.category, ...s.items]),
    ...r.achievements,
  ].join('\n');
}

export function jobKeywords(a: JobAnalysis): { keyword: string; weight: number }[] {
  // The company's own name is not a skill keyword.
  const seen = new Set<string>(a.company ? [norm(a.company).trim()] : []);
  const out: { keyword: string; weight: number }[] = [];
  const add = (k: string, w: number) => {
    const key = norm(k).trim();
    if (!key || key.length < 2 || seen.has(key)) return;
    seen.add(key);
    out.push({ keyword: k.trim(), weight: w });
  };
  a.requiredSkills.forEach((k) => add(k, 2));
  a.preferredSkills.forEach((k) => add(k, 1));
  a.keywords.forEach((k) => add(k, 1));
  return out;
}

export function scoreResume(resume: ResumeData, analysis: JobAnalysis, profile: Profile): AtsReport {
  const text = norm(resumeText(resume));
  const prof = norm(profileText(profile));
  const kws = jobKeywords(analysis);
  let total = 0;
  let got = 0;
  const matched: string[] = [];
  const missingInProfile: string[] = [];
  const missingNotInProfile: string[] = [];
  for (const { keyword, weight } of kws) {
    total += weight;
    if (containsKeyword(text, keyword)) {
      got += weight;
      matched.push(keyword);
    } else if (containsKeyword(prof, keyword)) {
      missingInProfile.push(keyword);
    } else {
      missingNotInProfile.push(keyword);
    }
  }
  return {
    score: total ? Math.round((got / total) * 100) : 0,
    matched,
    missingInProfile,
    missingNotInProfile,
  };
}
