import type { JobPrefs, WatchCompany } from '../types';

// Companies verified (Dec 2026) to publish jobs on a public ATS board.
export const DEFAULT_WATCHLIST: WatchCompany[] = [
  // Hiring in India
  { ats: 'greenhouse', slug: 'groww', name: 'Groww' },
  { ats: 'greenhouse', slug: 'slice', name: 'slice' },
  { ats: 'lever', slug: 'fampay', name: 'FamPay' },
  { ats: 'ashby', slug: 'navi', name: 'Navi' },
  { ats: 'greenhouse', slug: 'druva', name: 'Druva' },
  { ats: 'lever', slug: 'cred', name: 'CRED' },
  { ats: 'lever', slug: 'zeta', name: 'Zeta' },
  { ats: 'greenhouse', slug: 'hackerrank', name: 'HackerRank' },
  { ats: 'greenhouse', slug: 'mongodb', name: 'MongoDB' },
  { ats: 'greenhouse', slug: 'databricks', name: 'Databricks' },
  { ats: 'greenhouse', slug: 'stripe', name: 'Stripe' },
  { ats: 'greenhouse', slug: 'rubrik', name: 'Rubrik' },
  { ats: 'greenhouse', slug: 'gitlab', name: 'GitLab' },
  { ats: 'greenhouse', slug: 'twilio', name: 'Twilio' },
  { ats: 'greenhouse', slug: 'coinbase', name: 'Coinbase' },
  { ats: 'greenhouse', slug: 'airbnb', name: 'Airbnb' },
  { ats: 'greenhouse', slug: 'elastic', name: 'Elastic' },
  { ats: 'greenhouse', slug: 'samsara', name: 'Samsara' },
  // Remote-first or hiring abroad
  { ats: 'ashby', slug: 'notion', name: 'Notion' },
  { ats: 'ashby', slug: 'ramp', name: 'Ramp' },
  { ats: 'ashby', slug: 'linear', name: 'Linear' },
  { ats: 'ashby', slug: 'openai', name: 'OpenAI' },
  { ats: 'ashby', slug: 'supabase', name: 'Supabase' },
  { ats: 'ashby', slug: 'posthog', name: 'PostHog' },
  { ats: 'greenhouse', slug: 'cloudflare', name: 'Cloudflare' },
  { ats: 'greenhouse', slug: 'figma', name: 'Figma' },
  { ats: 'lever', slug: 'spotify', name: 'Spotify' },
];

export const DEFAULT_PREFS: JobPrefs = {
  roleKeywords: [
    'software engineer', 'software developer', 'software development engineer', 'sde', 'backend', 'back-end', 'back end',
    'full stack', 'full-stack', 'fullstack', 'java', 'spring', 'developer', 'member of technical staff', 'programmer',
    'application engineer', 'platform engineer', 'graduate engineer', 'associate engineer', 'product engineer',
  ],
  excludeKeywords: [
    'senior', 'sr.', 'sr ', 'staff', 'principal', 'lead', 'manager', 'director', 'head of', 'architect', 'vp ',
    'vice president', 'intern', 'internship', 'iii', ' iv', 'sales', 'marketing', 'recruit', 'designer', 'account executive',
    'data scientist', 'research scientist', 'phd', 'solutions engineer', 'sales engineer', 'support engineer', 'consultant',
  ],
  // Eligible when a job asks up to this many years; one more year is shown as a stretch.
  maxYears: 1,
  graduationYear: 2025,
  includeIndia: true,
  includeRemote: true,
  includeAbroadVisa: true,
  maxAgeDays: 30,
  adzunaCountries: ['in', 'gb', 'de', 'nl', 'sg', 'ca', 'au'],
  useRemotive: true,
  useArbeitnow: true,
  watchlist: DEFAULT_WATCHLIST,
};

export function withDefaults(p: Partial<JobPrefs> | null | undefined): JobPrefs {
  const merged = { ...DEFAULT_PREFS, ...(p ?? {}) };
  // Preferences saved before eligibility checks existed used maxYears as a loose limit; reset it once.
  if (p && p.graduationYear === undefined) merged.maxYears = DEFAULT_PREFS.maxYears;
  return merged;
}

export const ADZUNA_COUNTRIES: Record<string, string> = {
  in: 'India', gb: 'United Kingdom', de: 'Germany', nl: 'Netherlands', sg: 'Singapore',
  ca: 'Canada', au: 'Australia', us: 'United States', fr: 'France', pl: 'Poland', at: 'Austria', ch: 'Switzerland',
  be: 'Belgium', es: 'Spain', it: 'Italy', nz: 'New Zealand',
};
