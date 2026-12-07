import { generateJson, generateText, S, type GeminiPart } from './gemini';
import { profileForPrompt, yearsOfExperience } from './profile';
import { prepForPrompt } from './projectPrep';
import { canonicalSkills, numbersSupported, profileText, validateBullets } from './validate';
import { containsKeyword, jobKeywords, norm, resumeText } from './ats';
import type {
  EligibilityCheck, FitReport, InterviewPrep, JobAnalysis, Outreach, Profile, ResumeData,
  ResumeExperienceItem, ResumeProjectItem, ValidationNote, Verdict,
} from './types';

const HONESTY = `STRICT RULES:
- Use ONLY the candidate facts provided. Never invent employers, projects, numbers, users, clients, dates, degrees or skills.
- Reuse numbers exactly as written in the facts.
- If the job asks for something the candidate does not have, do not claim it.`;

// ─── 1. Read a screenshot or PDF of a job post ──────────────────────
export async function extractJobFromMedia(mimeType: string, base64: string): Promise<string> {
  return generateText({
    system:
      'You transcribe job postings. Return the full job description as plain text: title, company, location, and every section (responsibilities, qualifications, benefits) with bullet points as "- ". Do not summarize or add anything. If the image or file is not a job posting, reply exactly: NOT_A_JOB_POST',
    parts: [{ inlineData: { mimeType, data: base64 } }, { text: 'Transcribe this job posting.' }],
    temperature: 0,
  });
}

// ─── 2. Analyze the job ─────────────────────────────────────────────
const ANALYSIS_SCHEMA = S.obj({
  company: S.str,
  title: S.str,
  locations: S.strArr,
  workMode: S.str,
  employmentType: S.str,
  seniority: S.str,
  minYears: S.num,
  maxYears: S.num,
  graduationYears: S.numArr,
  degree: S.str,
  requiredSkills: S.strArr,
  preferredSkills: S.strArr,
  keywords: S.strArr,
  responsibilities: S.strArr,
  summary: S.str,
});

export async function analyzeJob(jobText: string): Promise<JobAnalysis> {
  const a = await generateJson<JobAnalysis>({
    system: `You extract structured requirements from a job description for a candidate in India.
- company/title/locations exactly as written ("" or [] if absent).
- workMode: onsite | hybrid | remote | unknown. employmentType: full-time | internship | contract | unknown.
- seniority: intern | new grad | entry | mid | senior | unknown.
- minYears/maxYears: years of experience required (null if not stated). "0-2 years" => 0 and 2. "Bachelors + 0 years" => 0 and null.
- graduationYears: batches allowed, e.g. "2025 and 2026 graduates only" => [2025, 2026]. [] if not stated.
- degree: the degree requirement in a few words, e.g. "B.E./B.Tech in CS" or "Bachelor's in CS or related".
- requiredSkills: concrete technical skills from required/minimum/basic qualifications (short names, e.g. "Java", "Data Structures", "REST APIs").
  When the job lists alternatives ("such as C/C++, Python, Java or Perl", "Java/Go"), write them as ONE item joined with " or " (e.g. "C++ or Python or Java or Perl"), never as separate items.
- preferredSkills: from preferred/nice-to-have.
- keywords: 10-25 short ATS keywords and phrases a recruiter would search for (technologies, concepts, practices), excluding generic words.
- responsibilities: 3-8 short phrases.
- summary: 2 sentences on what the role is.`,
    parts: [{ text: jobText.slice(0, 30000) }],
    schema: ANALYSIS_SCHEMA,
    temperature: 0,
  });
  // "Bachelors + 0 years" sometimes comes back as min 0 / max 0; treat a max <= min as "no upper limit".
  const maxYears = a.maxYears != null && a.minYears != null && a.maxYears <= a.minYears ? null : a.maxYears;
  return {
    ...a,
    maxYears,
    locations: a.locations ?? [],
    graduationYears: (a.graduationYears ?? []).filter((y) => y > 1990 && y < 2100),
    requiredSkills: a.requiredSkills ?? [],
    preferredSkills: a.preferredSkills ?? [],
    keywords: a.keywords ?? [],
    responsibilities: a.responsibilities ?? [],
  };
}

// ─── 3. Should I apply? ─────────────────────────────────────────────
export function eligibilityChecks(a: JobAnalysis, p: Profile): EligibilityCheck[] {
  const checks: EligibilityCheck[] = [];
  const yoe = yearsOfExperience(p);

  if (a.graduationYears.length) {
    const ok = a.graduationYears.includes(p.education.year);
    checks.push({
      label: 'Graduation year',
      status: ok ? 'pass' : 'fail',
      detail: `Job wants ${a.graduationYears.join('/')} graduates; you graduated in ${p.education.year}.`,
    });
  } else {
    checks.push({ label: 'Graduation year', status: 'pass', detail: 'No graduation-year limit mentioned.' });
  }

  if (a.minYears == null && a.maxYears == null) {
    checks.push({ label: 'Experience', status: 'pass', detail: `No experience requirement stated; you have ${yoe} years.` });
  } else {
    const min = a.minYears ?? 0;
    const max = a.maxYears;
    let status: EligibilityCheck['status'] = 'pass';
    if (yoe < min) status = min - yoe <= 1 ? 'warn' : 'fail';
    if (max != null && yoe > max + 0.5) status = 'fail';
    checks.push({
      label: 'Experience',
      status,
      detail: `Job asks for ${min}${max != null ? `-${max}` : '+'} years; you have ${yoe} years of professional experience.`,
    });
  }

  const deg = (a.degree || '').toLowerCase();
  if (/\b(m\.?tech|master|m\.?s\b|mca|phd|ph\.d)/.test(deg) && !/bachelor|b\.?\s?tech|b\.?e\b|or equivalent/.test(deg)) {
    checks.push({ label: 'Degree', status: 'fail', detail: `Job asks for: ${a.degree}. You have a ${p.education.degree} in ${p.education.field}.` });
  } else if (/b\.?\s?tech|b\.?e\b|btech/.test(deg) && !/b\.?sc|bachelor'?s? (degree|in)|any|equivalent|related/.test(deg)) {
    checks.push({
      label: 'Degree',
      status: 'warn',
      detail: `Job mentions ${a.degree}. Some companies accept only B.E./B.Tech; a B.Sc. may be filtered out. Check before applying.`,
    });
  } else {
    checks.push({ label: 'Degree', status: 'pass', detail: a.degree ? `Job asks for: ${a.degree}. Your B.Sc. Computer Science fits.` : 'No specific degree mentioned.' });
  }

  const prof = norm(profileText(p));
  const req = a.requiredSkills;
  if (req.length) {
    const have = req.filter((s) => containsKeyword(prof, s.replace(/\s*\(.*\)/, '')));
    const ratio = have.length / req.length;
    checks.push({
      label: 'Required skills',
      status: ratio >= 0.6 ? 'pass' : ratio >= 0.35 ? 'warn' : 'fail',
      detail: `You match ${have.length} of ${req.length} required skills${have.length ? ` (${have.slice(0, 6).join(', ')})` : ''}.`,
    });
  }

  checks.push({
    label: 'Location',
    status: 'unknown',
    detail: `${a.locations.length ? a.locations.join('; ') : 'Not stated'}${a.workMode && a.workMode !== 'unknown' ? ` · ${a.workMode}` : ''}. You are based in ${p.location}.`,
  });
  return checks;
}

const FIT_SCHEMA = S.obj({
  verdict: S.str,
  headline: S.str,
  strengths: S.strArr,
  gaps: S.strArr,
  tips: S.strArr,
});

export async function fitReport(jobText: string, a: JobAnalysis, p: Profile): Promise<FitReport> {
  const checks = eligibilityChecks(a, p);
  const ai = await generateJson<{ verdict: string; headline: string; strengths: string[]; gaps: string[]; tips: string[] }>({
    system: `You are a candid career coach advising the candidate below whether to apply to a job.
${HONESTY}
Return:
- verdict: "apply", "maybe" or "skip".
- headline: one sentence verdict in simple English.
- strengths: 3-4 specific reasons the candidate fits, each citing his real projects or experience.
- gaps: 0-4 honest gaps against the job (missing skills, degree, experience).
- tips: 2-4 concrete tips for this application (what to emphasize, what to prepare for the interview).
- Do not lower the verdict because of location or relocation; mention it in tips if relevant.
- If every hard check passes and the core skills match, the verdict should be "apply".

Hard eligibility checks already computed (trust these): ${JSON.stringify(checks)}

CANDIDATE:
${profileForPrompt(p)}`,
    parts: [{ text: `JOB ANALYSIS: ${JSON.stringify(a)}\n\nJOB DESCRIPTION:\n${jobText.slice(0, 20000)}` }],
    schema: FIT_SCHEMA,
    temperature: 0.2,
  });

  const fails = checks.filter((c) => c.status === 'fail').length;
  const warns = checks.filter((c) => c.status === 'warn').length;
  const aiVerdict: Verdict = ai.verdict === 'apply' || ai.verdict === 'skip' ? ai.verdict : 'maybe';
  let verdict: Verdict = aiVerdict;
  if (fails > 0) verdict = 'skip';
  else if (warns >= 2 && verdict === 'apply') verdict = 'maybe';

  return {
    verdict,
    headline:
      fails > 0
        ? `Skip this one: ${checks.filter((c) => c.status === 'fail').map((c) => c.detail).join(' ')}`
        : ai.headline,
    checks,
    strengths: ai.strengths ?? [],
    gaps: ai.gaps ?? [],
    tips: ai.tips ?? [],
  };
}

// ─── 4. Tailored resume ─────────────────────────────────────────────
const BULLET = S.obj({ text: S.str, sourceIds: S.strArr });
const TAILOR_SCHEMA = S.obj({
  headline: S.str,
  summary: S.str,
  experience: S.arr(S.obj({ id: S.str, bullets: S.arr(BULLET) })),
  projects: S.arr(S.obj({ id: S.str, bullets: S.arr(BULLET) })),
  skills: S.arr(S.obj({ category: S.str, items: S.strArr })),
});

const shortLink = (link?: string) => link?.replace(/^https?:\/\/(www\.)?/, '').replace(/\.git$/, '').replace(/\/$/, '');

interface TailorRaw {
  headline: string;
  summary: string;
  experience: { id: string; bullets: { text: string; sourceIds: string[] }[] }[];
  projects: { id: string; bullets: { text: string; sourceIds: string[] }[] }[];
  skills: { category: string; items: string[] }[];
}

export async function tailorResume(
  jobText: string,
  a: JobAnalysis,
  p: Profile
): Promise<{ resume: ResumeData; notes: ValidationNote[] }> {
  // Job keywords the candidate genuinely has somewhere in the fact bank.
  const profNorm = norm(profileText(p));
  const mustUse = jobKeywords(a).map((k) => k.keyword).filter((k) => containsKeyword(profNorm, k));

  const raw = await generateJson<TailorRaw>({
    system: `You are an expert technical resume writer who tailors a one-page, ATS-friendly resume to a job description.
${HONESTY}
- Every bullet MUST list the fact ids it is based on in sourceIds (e.g. ["hydrapay.2"]). A bullet may combine 1-2 facts of the SAME experience/project.
- Rewrite facts in the job's vocabulary (use the job's keywords where the fact truly supports them), starting with a strong past-tense action verb, results and numbers first. No first person. Plain ASCII hyphens only.
- headline: role-aligned, e.g. "Software Engineer | Java | Distributed Systems" (use the job's title wording where it fits the candidate).
- summary: 2 sentences, max 45 words, aimed at this job, using only facts.
- experience: include EVERY experience id with 3-4 bullets.
- projects: choose the 3 projects most relevant to this job (by id), 2-4 bullets each. Total bullets across the resume: 12-15 so it fits on one page. Each bullet max ~30 words.
- skills: 5-6 categories (e.g. "Languages", "Backend and Distributed Systems", "Databases", "Testing and Tools", "CS Fundamentals"), items ONLY from the allowed skills list, most job-relevant first, max 9 items per category.
- MUST-USE KEYWORDS (the candidate truly has these; work every one into a bullet, the summary or the skills list, wording them as the job does): ${mustUse.join(', ') || 'none'}

CANDIDATE FACTS:
${profileForPrompt(p)}`,
    parts: [{ text: `JOB ANALYSIS: ${JSON.stringify(a)}\n\nJOB DESCRIPTION:\n${jobText.slice(0, 20000)}` }],
    schema: TAILOR_SCHEMA,
    temperature: 0.35,
    maxOutputTokens: 6000,
  });

  const notes: ValidationNote[] = [];
  const all = profileText(p);

  const experience: ResumeExperienceItem[] = p.experience.map((e) => {
    const fromAi = raw.experience?.find((x) => x.id === e.id);
    let bullets = validateBullets(fromAi?.bullets, e, all, notes, e.company);
    if (bullets.length === 0) {
      bullets = e.facts.slice(0, 4).map((f) => ({ text: f.text, sourceIds: [f.id] }));
      notes.push({ level: 'info', message: `${e.company}: used your standard bullets.` });
    }
    return { id: e.id, company: e.company, role: e.role, location: e.location, dates: `${e.start} - ${e.end}`, bullets };
  });

  const visible = p.projects.filter((x) => !x.hidden);
  const projects: ResumeProjectItem[] = [];
  for (const rp of raw.projects ?? []) {
    const pr = visible.find((x) => x.id === rp.id);
    if (!pr || projects.some((x) => x.id === pr.id) || projects.length >= 4) continue;
    const bullets = validateBullets(rp.bullets, pr, all, notes, pr.name);
    if (!bullets.length) continue;
    projects.push({ id: pr.id, name: pr.name, tagline: pr.tagline, link: shortLink(pr.link), tech: pr.tech, bullets });
  }
  if (projects.length < 2) {
    notes.push({ level: 'info', message: 'Added your top projects with their standard bullets.' });
    for (const pr of visible) {
      if (projects.length >= 3) break;
      if (projects.some((x) => x.id === pr.id)) continue;
      projects.push({
        id: pr.id, name: pr.name, tagline: pr.tagline, link: shortLink(pr.link), tech: pr.tech,
        bullets: pr.facts.slice(0, 3).map((f) => ({ text: f.text, sourceIds: [f.id] })),
      });
    }
  }

  // Hard caps so the page fits on one A4 sheet even when the model writes too much.
  experience.forEach((e) => (e.bullets = e.bullets.slice(0, 4)));
  projects.splice(3);
  projects.forEach((pr, i) => (pr.bullets = pr.bullets.slice(0, i === 0 ? 4 : 3)));

  const skills = (raw.skills ?? [])
    .map((s) => ({ category: s.category.trim(), items: canonicalSkills(s.items ?? [], p.skills, notes).slice(0, 9) }))
    .filter((s) => s.category && s.items.length)
    .slice(0, 6);

  // Safety net: add any must-use keyword the model skipped, if it is one of the allowed skills.
  const draftText = norm(
    [raw.summary, ...experience.flatMap((e) => e.bullets.map((b) => b.text)), ...projects.flatMap((x) => [...x.tech, ...x.bullets.map((b) => b.text)]),
      ...skills.flatMap((s) => s.items)].join('\n')
  );
  const missing = mustUse.filter((k) => !containsKeyword(draftText, k));
  const addable = canonicalSkills(missing, p.skills, []).filter((s) => !skills.some((c) => c.items.includes(s)));
  if (addable.length) {
    if (skills.length < 6) skills.push({ category: 'Additional Skills', items: addable.slice(0, 9) });
    else if (skills.length) skills[skills.length - 1].items.push(...addable.slice(0, Math.max(0, 11 - skills[skills.length - 1].items.length)));
  }

  let summary = (raw.summary ?? '').replace(/[–—]/g, '-').trim();
  if (!summary || numbersSupported(summary, all).length) {
    if (summary) notes.push({ level: 'warn', message: 'The AI summary had unsupported numbers, so a standard summary was used.' });
    summary = `Software engineer (${p.education.degree.replace(/ \(.*\)/, '')} ${p.education.field}, ${p.education.year}) with production experience building backend systems in Java and Spring Boot with PostgreSQL, Redis and Kafka.`;
  }

  const early = /intern|new grad|entry|unknown/.test((a.seniority || '').toLowerCase()) || (a.minYears ?? 0) <= 1;
  const contact1 = [p.location, p.phone, p.email].filter(Boolean).join(' | ');
  const contact2 = [p.linkedin, p.github, p.portfolio].filter(Boolean).join(' | ');

  return {
    notes,
    resume: {
      name: p.name.toUpperCase(),
      headline: (raw.headline || p.headline).replace(/[–—]/g, '-').trim(),
      contactLine1: contact1,
      contactLine2: contact2,
      summary,
      education: {
        line: `${p.education.degree}, ${p.education.field} - ${p.education.school}`,
        year: String(p.education.year),
        coursework: `Coursework: ${p.education.coursework.join(', ')}`,
      },
      sectionOrder: early
        ? ['education', 'experience', 'projects', 'skills', 'achievements']
        : ['experience', 'projects', 'skills', 'education', 'achievements'],
      experience,
      projects,
      skills: skills.length
        ? skills
        : [{ category: 'Skills', items: p.skills.slice(0, 20) }],
      achievements: p.achievements.map((x) => x.text),
    },
  };
}

// ─── 5. Cover letter ────────────────────────────────────────────────
export async function coverLetter(jobText: string, a: JobAnalysis, p: Profile): Promise<{ text: string; notes: ValidationNote[] }> {
  const text = await generateText({
    system: `Write a concise, specific cover letter (220-300 words) from the candidate for this job.
${HONESTY}
- Plain text, no markdown. Start with "Dear Hiring Manager," (or the hiring team name if the job gives one).
- Paragraph 1: the role and why this company/team (only from the job text). Paragraph 2-3: 2-3 pieces of evidence from his real projects and experience mapped to the job's needs, with numbers. Last: short close inviting a conversation.
- Sign off with "Sincerely," then the candidate's name. Confident, warm, no clichés like "I am writing to express".

CANDIDATE FACTS:
${profileForPrompt(p)}
Contact: ${p.email}${p.phone ? ` | ${p.phone}` : ''} | ${p.linkedin}`,
    parts: [{ text: `JOB: ${a.title} at ${a.company}\n\n${jobText.slice(0, 15000)}` }],
    temperature: 0.5,
    maxOutputTokens: 1500,
  });
  const notes: ValidationNote[] = [];
  const bad = numbersSupported(text, profileText(p) + ' ' + jobText);
  if (bad.length) notes.push({ level: 'warn', message: `Check these numbers, they are not in your facts: ${bad.join(', ')}` });
  return { text: text.replace(/\*\*/g, '').trim(), notes };
}

// ─── 6. Recruiter outreach ──────────────────────────────────────────
export async function outreach(a: JobAnalysis, p: Profile): Promise<Outreach> {
  const o = await generateJson<Outreach>({
    system: `Write short outreach messages from the candidate about this job.
${HONESTY}
- linkedinNote: a LinkedIn connection note to a recruiter, MAX 280 characters, mentions the role and one strong proof point.
- emailSubject: under 70 characters.
- emailBody: 90-140 words to a recruiter or hiring manager; mention the role, 2 proof points with numbers, link to portfolio (${p.portfolio}) and say the resume is attached; sign off with his name.
- referralAsk: 60-90 words asking an employee at the company for a referral, polite, specific.
Plain text, no markdown.

CANDIDATE FACTS:
${profileForPrompt(p)}`,
    parts: [{ text: `ROLE: ${a.title} at ${a.company}. Summary: ${a.summary}. Key skills: ${[...a.requiredSkills, ...a.preferredSkills].join(', ')}` }],
    schema: S.obj({ linkedinNote: S.str, emailSubject: S.str, emailBody: S.str, referralAsk: S.str }),
    temperature: 0.5,
  });
  return { ...o, linkedinNote: o.linkedinNote.slice(0, 300) };
}

// ─── 7. Interview prep ──────────────────────────────────────────────
export async function interviewPrep(jobText: string, a: JobAnalysis, p: Profile): Promise<InterviewPrep> {
  return generateJson<InterviewPrep>({
    system: `Prepare the candidate for interviews for this job.
${HONESTY}
- technical: 8 likely technical questions for this role and company (mix: the job's core skills, CS fundamentals such as data structures/algorithms/OOP/DBMS/OS/networks where relevant, and deep-dive questions on his own projects). Each with a short "tip" on how to answer.
- behavioral: 5 likely behavioral questions (if the company is Amazon, map them to Amazon Leadership Principles and name the principle). Each "answer" is a STAR-format answer (Situation, Task, Action, Result) of 70-110 words built ONLY from his real experience and projects.
- questionsToAsk: 4 smart questions he can ask the interviewer about this role.
- focusAreas: 4-6 topics to revise before the interview.
Plain text inside the JSON strings, no markdown.
For project deep-dive questions, use the PROJECT DEEP DIVES below: base tips on his real design decisions, and include at least one question on a known limit with a tip on how to answer it honestly (what he would do next). Deep-dive notes are for preparation only; never present a known limit as a feature.

CANDIDATE FACTS:
${profileForPrompt(p)}

PROJECT DEEP DIVES:
${prepForPrompt(p.prepNotes, new Set(p.projects.filter((x) => !x.hidden).map((x) => x.id)))}`,
    parts: [{ text: `JOB ANALYSIS: ${JSON.stringify(a)}\n\nJOB DESCRIPTION:\n${jobText.slice(0, 15000)}` }],
    schema: S.obj({
      technical: S.arr(S.obj({ question: S.str, tip: S.str })),
      behavioral: S.arr(S.obj({ question: S.str, answer: S.str })),
      questionsToAsk: S.strArr,
      focusAreas: S.strArr,
    }),
    temperature: 0.4,
    maxOutputTokens: 6000,
  });
}

export type { GeminiPart };
