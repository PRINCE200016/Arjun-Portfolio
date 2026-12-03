// Decides whether a posting fits (role, location, visa, experience, graduation batch, degree)
// and scores it against the profile.
import type { Eligibility, JobPrefs, Posting, Region } from '../types';

const INDIA_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|gurgaon|gurugram|noida|mumbai|chennai|delhi|ncr|kolkata|ahmedabad|jaipur|kochi|indore|bhopal|chandigarh|coimbatore|thiruvananthapuram|trivandrum|mysore|mysuru|nagpur|lucknow)\b/i;
const OPEN_REMOTE_RE = /\b(anywhere|worldwide|world wide|global|globally|apac|asia|india|international)\b/i;

const VISA_NO =
  /(no|not|unable to|cannot|can't|won't|will not|does not|do not|are not able to)\s+(currently\s+)?(offer|provide|support|sponsor)\w*\s*(any\s+)?(visa|work\s+permit|sponsorship|immigration)|without\s+(the\s+need\s+for\s+)?(visa\s+)?sponsorship|sponsorship\s+(is\s+)?not\s+(available|offered|provided)|must\s+(already\s+)?(be|have)\s+(legally\s+)?(authori[sz]ed|the\s+right)\s+to\s+work/i;
const VISA_YES =
  /visa\s+sponsorship\s+(is\s+)?(available|provided|offered|possible)|(we|will|can|do)\s+(happily\s+)?sponsor|sponsor(ing|ship)?\s+(of\s+)?(your\s+)?(work\s+)?visas?|visa\s+(support|assistance|and\s+relocation)|relocation\s+(and|&)\s+visa|(open\s+to|offer)\s+(visa\s+)?sponsorship|sponsorship\s+available/i;

export function detectVisa(text: string): boolean | null {
  if (VISA_NO.test(text)) return false;
  if (VISA_YES.test(text)) return true;
  return null;
}

const WORD_NUM: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

/**
 * Minimum years of experience asked for. Looks at every "N years", "N+ yrs", "N-M years", "three (3) years"
 * that sits next to words about experience or work, and returns the highest lower bound.
 */
export function detectMinYears(raw: string): number | null {
  const text = raw
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b\s*(\(\s*\d+\s*\))?/gi, (_m, w: string) => ` ${WORD_NUM[w.toLowerCase()]} `)
    .replace(/\s+/g, ' ');
  const re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|yrs?)['’]?/gi;
  const found: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const lo = Number(m[1]);
    if (lo > 15) continue;
    const before = text.slice(Math.max(0, m.index - 60), m.index).toLowerCase();
    const after = text.slice(re.lastIndex, re.lastIndex + 70).toLowerCase();
    if (/^\s*(old|of age)|history|in business|since|founded|anniversary|warranty|contract|tenure|vesting/.test(after)) continue;
    const aboutExperience =
      /experien|\bexp\b|relevant|professional|industry|hands[\s-]?on|working|\bwork\b|in (software|backend|back-end|java|development|engineering|building|programming|coding|a |the )|of (software|backend|java|development|engineering|programming|coding|building|designing)/.test(after) ||
      /experien|\bexp\b|minimum|at least|atleast|requires?|must have/.test(before);
    if (aboutExperience) found.push(lo);
  }
  return found.length ? Math.max(...found) : null;
}

/** Graduation batches the posting is limited to, e.g. "2026/2027 graduates" -> [2026, 2027]. */
export function detectGradYears(title: string, text: string): number[] {
  const years = new Set<number>();
  const grab = (s: string) => (s.match(/20[1-3]\d/g) ?? []).forEach((y) => years.add(Number(y)));
  const LIST = '(20[1-3]\\d(?:\\s*(?:,|\\/|&|and|or|-|–)\\s*20[1-3]\\d)*)';
  const KEY = '(batch(?:es)?|class of|graduat\\w*|grads?\\b|pass(?:ing)?[\\s-]?out|passouts?|freshers?|degree completion|graduation year)';
  const a = new RegExp(`${KEY}[^.\\n]{0,30}?${LIST}`, 'gi');
  const b = new RegExp(`${LIST}\\s*(?:-\\s*)?(batch(?:es)?|grads?\\b|graduates?|graduating|pass[\\s-]?outs?|passouts?|freshers?)`, 'gi');
  for (const re of [a, b]) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) grab(m[0]);
  }
  // "Software Engineer - 2027 Grad", "New Grad 2026"
  if (/grad|batch|class|campus|university|early career/i.test(title)) grab(title);
  return [...years].filter((y) => y >= 2018 && y <= 2035).sort();
}

const STUDENT_ONLY =
  /(currently\s+(enrolled|pursuing)|pursuing\s+(a|an|your)?\s*(bachelor|master|degree|b\.?\s?tech|b\.?e\b)|final[\s-]year\s+students?|penultimate[\s-]year|must\s+be\s+(a\s+)?(current\s+)?student|enrolled\s+in\s+(a|an)\s+(bachelor|master|university|degree|undergraduate)|returning\s+to\s+(school|university))/i;

function degreeCheck(text: string): { block?: string; check?: string } {
  const t = text.toLowerCase();
  const bachelorOk = /bachelor|b\.?\s?sc|\bbca\b|any (graduate|degree)|graduate degree|equivalent|related field|similar field|or (higher|above)|undergraduate/.test(t);
  if (/(master'?s|m\.?\s?tech|\bm\.?s\.?\b|ph\.?\s?d)[^.\n]{0,40}(required|mandatory|must)/.test(t) && !bachelorOk) {
    return { block: "Requires a Master's or PhD" };
  }
  // "B.E." needs its dot (plain "be" is an English word); uppercase "BE" only next to a degree hint.
  const mentionsBTech = /\bb\.\s?e\.?(?=[\s/,)]|$)|\bb\.?\s?tech\b/i.test(text) || /\bBE\b(?=\s*(\/|in\b|\(|degree|-))/.test(text);
  if (mentionsBTech && !bachelorOk) return { check: 'Mentions B.E./B.Tech only; confirm a B.Sc. is accepted' };
  return {};
}

export function classifyRegion(location: string, remote: boolean): { region: Region | null; remoteOk: boolean } {
  if (INDIA_RE.test(location)) return { region: 'india', remoteOk: true };
  if (remote) {
    const loc = location.replace(/remote/gi, '').replace(/[-–,()/|]/g, ' ').trim();
    if (!loc || OPEN_REMOTE_RE.test(location)) return { region: 'remote', remoteOk: true };
    return { region: 'abroad', remoteOk: false }; // e.g. "Remote - US": needs local work authorization
  }
  return { region: 'abroad', remoteOk: false };
}

export function titleFits(title: string, prefs: JobPrefs): boolean {
  const t = ` ${title.toLowerCase()} `;
  if (prefs.excludeKeywords.some((k) => t.includes(k.toLowerCase()))) return false;
  // Level 3+ ("Software Engineer 3", "Engineer III") means several years of experience.
  if (/\b(3|4|5|iii|iv)\b\s*(?=$|[,(\-–|])/i.test(title.trim())) return false;
  if (!/engineer|developer|\bsde\b|programmer|technical staff|\bmts\b/.test(t)) return false;
  return prefs.roleKeywords.some((k) => t.includes(k.toLowerCase()));
}

const ENTRY_TITLE = /new grad|graduate|entry|junior|\bjr\b|associate|engineer\s*(i|1)\b|\bsde[\s-]?(1|i)\b|early career|fresher|campus|trainee|apprentice/i;

// Skills from the profile that recruiters search for, with weights.
const SKILLS: [string, RegExp, number][] = [
  ['Java', /\bjava\b(?!script)/i, 9],
  ['Spring Boot', /spring\s*boot|\bspring\b/i, 8],
  ['Kafka', /kafka/i, 6],
  ['PostgreSQL', /postgres/i, 5],
  ['SQL', /\bsql\b|mysql|relational/i, 3],
  ['Redis', /redis/i, 4],
  ['Microservices', /micro-?services/i, 3],
  ['Distributed systems', /distributed\s+systems?/i, 4],
  ['REST APIs', /\brest(ful)?\b|\bapis?\b/i, 3],
  ['React', /\breact\b/i, 4],
  ['TypeScript', /typescript/i, 3],
  ['JavaScript', /javascript|\bnode(\.js)?\b/i, 2],
  ['Docker', /docker|container/i, 3],
  ['Testing', /\bjunit\b|unit test|integration test|testing/i, 2],
  ['Data structures', /data\s+structures|algorithms/i, 2],
  ['CI/CD', /ci\/cd|github actions|continuous integration/i, 2],
  ['AI/LLM', /\bllm\b|generative ai|gen ai|openai|gemini/i, 2],
];

type ScoreInput = Omit<Posting, 'score' | 'reasons' | 'matched' | 'minYears' | 'stretch' | 'eligibility' | 'blockers' | 'gradYears'> & {
  minYears?: number | null;
};

/** candidateYears: the candidate's real professional experience in years (e.g. 0.4). */
export function scorePosting(p: ScoreInput, prefs: JobPrefs, candidateYears: number): Posting {
  const text = `${p.title}\n${p.description}`;
  const minYears = p.minYears ?? detectMinYears(p.description);
  const gradYears = detectGradYears(p.title, p.description);
  const blockers: string[] = [];
  const checks: string[] = [];
  const entryTitle = ENTRY_TITLE.test(p.title) || /new grad|entry[\s-]level|fresher|freshers|0\s*-\s*[12]\s*years|recent graduate/i.test(p.description);
  const exp = candidateYears < 1 ? `about ${Math.max(1, Math.round(candidateYears * 12))} months` : `${candidateYears} years`;

  // Experience: eligible up to maxYears, one more year is a stretch, beyond that is not eligible.
  let stretch = false;
  if (minYears != null) {
    if (minYears > prefs.maxYears + 1) blockers.push(`Asks ${minYears}+ years of experience (you have ${exp})`);
    else if (minYears > prefs.maxYears) {
      stretch = true;
      checks.push(`Asks ${minYears}+ years; you have ${exp} plus strong projects (stretch)`);
    }
  } else if (!entryTitle) {
    checks.push('Experience not stated; check the posting');
  }
  if (/\bii\b|\b2\b(?=\s*$)/i.test(p.title) && minYears == null) {
    stretch = true;
    checks.push('Level II role usually wants about 2+ years');
  }

  // Graduation batch
  if (gradYears.length && !gradYears.includes(prefs.graduationYear)) {
    blockers.push(`Only for ${gradYears.join('/')} graduates (you graduated in ${prefs.graduationYear})`);
  } else if (!gradYears.includes(prefs.graduationYear) && STUDENT_ONLY.test(p.description)) {
    blockers.push('Only for current students');
  }

  // Degree
  const deg = degreeCheck(p.description);
  if (deg.block) blockers.push(deg.block);
  if (deg.check) checks.push(deg.check);

  const eligibility: Eligibility = blockers.length ? 'ineligible' : checks.length ? 'check' : 'eligible';

  // Score
  const reasons: string[] = [];
  const matched: string[] = [];
  let score = 40;
  const t = p.title.toLowerCase();
  if (/java|backend|back-end|back end|full[\s-]?stack|spring/.test(t)) { score += 14; reasons.push('Backend / Java role'); }
  else if (/software (engineer|developer)|\bsde\b|developer/.test(t)) { score += 8; reasons.push('Software engineering role'); }
  if (entryTitle) { score += 12; reasons.push('Entry level / new grad'); }

  let skillPoints = 0;
  for (const [name, re, w] of SKILLS) {
    if (re.test(text)) { matched.push(name); skillPoints += w; }
  }
  score += Math.min(32, skillPoints);
  if (matched.length) reasons.push(`Matches ${matched.slice(0, 5).join(', ')}`);
  if (minYears != null && minYears <= prefs.maxYears) reasons.push(minYears === 0 ? 'No experience required' : `Asks ${minYears} year${minYears === 1 ? '' : 's'}`);
  if (gradYears.includes(prefs.graduationYear)) { score += 6; reasons.push(`Open to ${prefs.graduationYear} graduates`); }
  if (p.visa === true) reasons.push('Visa sponsorship mentioned');
  if (p.postedAt && Date.now() - new Date(p.postedAt).getTime() < 3 * 864e5) { score += 3; reasons.push('Posted in the last 3 days'); }
  if (stretch) score -= 12;
  if (eligibility === 'check' && !stretch) score -= 4;
  if (eligibility === 'ineligible') score = Math.min(score, 35);

  return {
    ...p, minYears, stretch, gradYears, eligibility, blockers: [...blockers, ...checks],
    score: Math.max(1, Math.min(99, Math.round(score))), reasons, matched,
  };
}
