// Decides whether a posting fits (role, location, visa, experience) and scores it against the profile.
import type { JobPrefs, Posting, Region } from '../types';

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

/** Minimum years asked for, from sentences that talk about experience. */
export function detectMinYears(text: string): number | null {
  const found: number[] = [];
  const sentences = text.split(/(?<=[.!?\n•])\s+/);
  for (const s of sentences) {
    if (!/experience|exp\b/i.test(s)) continue;
    const re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|yrs?)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s))) {
      const lo = Number(m[1]);
      if (lo <= 15) found.push(lo);
    }
  }
  return found.length ? Math.max(...found) : null;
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

export function scorePosting(
  p: Omit<Posting, 'score' | 'reasons' | 'matched' | 'minYears' | 'stretch'> & { minYears?: number | null },
  prefs: JobPrefs
): Posting | null {
  const text = `${p.title}\n${p.description}`;
  const minYears = p.minYears ?? detectMinYears(p.description);
  let stretch = false;
  if (minYears != null && minYears > prefs.maxYears) {
    if (minYears > prefs.maxYears + 1) return null;
    stretch = true;
  }
  if (/\bii\b|\b2\b(?=\s*$)/i.test(p.title)) stretch = true; // "Engineer II" usually asks for 2-4 years

  const reasons: string[] = [];
  const matched: string[] = [];
  let score = 40;
  const t = p.title.toLowerCase();

  if (/java|backend|back-end|back end|full[\s-]?stack|spring/.test(t)) { score += 14; reasons.push('Backend / Java role'); }
  else if (/software (engineer|developer)|\bsde\b|developer/.test(t)) { score += 8; reasons.push('Software engineering role'); }
  if (/new grad|graduate|entry|junior|\bjr\b|associate|engineer i\b|\bsde[\s-]?1\b|\bsde i\b|early career|fresher|campus/i.test(text)) {
    score += 12; reasons.push('Entry level / new grad');
  }

  let skillPoints = 0;
  for (const [name, re, w] of SKILLS) {
    if (re.test(text)) { matched.push(name); skillPoints += w; }
  }
  score += Math.min(32, skillPoints);
  if (matched.length) reasons.push(`Matches ${matched.slice(0, 5).join(', ')}`);

  if (minYears != null) reasons.push(minYears === 0 ? 'No experience required' : `Asks ${minYears}+ years`);
  if (stretch) { score -= 15; reasons.push('Stretch: may want more experience'); }
  if (p.visa === true) reasons.push('Visa sponsorship mentioned');
  if (p.postedAt && Date.now() - new Date(p.postedAt).getTime() < 3 * 864e5) { score += 3; reasons.push('Posted in the last 3 days'); }

  return { ...p, minYears, stretch, score: Math.max(1, Math.min(99, Math.round(score))), reasons, matched };
}
