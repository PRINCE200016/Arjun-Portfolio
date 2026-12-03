// Fetches postings from public job APIs. Every source here offers an API meant for listing jobs.
import { decodeEntities, htmlToText } from '../jobFetch';
import { classifyRegion, detectVisa, scorePosting, titleFits } from './match';
import type { JobPrefs, Posting, SourceStatus, WatchCompany } from '../types';

const UA = 'ResumeStudio/1.0 (personal job-application helper)';
const TIMEOUT = 12000;
const DESC_LIMIT = 6000;

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    throw new Error((e as Error).name === 'AbortError' ? 'timed out' : (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
}

type Draft = Omit<Posting, 'score' | 'reasons' | 'matched' | 'minYears' | 'stretch' | 'region' | 'visa' | 'eligibility' | 'blockers' | 'gradYears'> & { visa?: boolean | null };

/** Preferences plus the candidate's real experience, passed through every source. */
export type RunPrefs = JobPrefs & { candidateYears?: number };

function tooOld(date: string | undefined, prefs: JobPrefs): boolean {
  if (!date) return false;
  const t = new Date(date).getTime();
  return Number.isFinite(t) && Date.now() - t > prefs.maxAgeDays * 864e5;
}

/** Location/visa/experience filter + scoring. Returns null when the posting does not fit. */
export function finalize(d: Draft, prefs: JobPrefs, checkAge = true): Posting | null {
  // Company boards only list open roles, so their posting age does not matter.
  if (!titleFits(d.title, prefs) || (checkAge && tooOld(d.postedAt, prefs))) return null;
  const { region } = classifyRegion(d.location, d.remote);
  const visa = d.visa ?? detectVisa(d.description);
  if (region === 'india' && !prefs.includeIndia) return null;
  if (region === 'remote' && !prefs.includeRemote) return null;
  if (region === 'abroad' && !(prefs.includeAbroadVisa && visa === true)) return null;
  if (!region) return null;
  return scorePosting({ ...d, region, visa, description: d.description.slice(0, DESC_LIMIT) }, prefs, (prefs as RunPrefs).candidateYears ?? 0);
}

interface Result { status: SourceStatus; jobs: Posting[] }

async function run(name: string, fn: () => Promise<{ fetched: number; jobs: Posting[] }>): Promise<Result> {
  try {
    const { fetched, jobs } = await fn();
    return { status: { name, ok: true, fetched, kept: jobs.length }, jobs };
  } catch (e) {
    return { status: { name, ok: false, fetched: 0, kept: 0, error: (e as Error).message }, jobs: [] };
  }
}

// ─── Company boards ─────────────────────────────────────────────────

async function greenhouse(c: WatchCompany, prefs: JobPrefs) {
  const list = await getJson<{ jobs: { id: number; title: string; location?: { name?: string }; absolute_url: string; first_published?: string; updated_at?: string; application_deadline?: string | null }[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs`
  );
  // Cheap pre-filter on title and date before fetching descriptions.
  // India and open-remote roles first; abroad roles (kept only with visa sponsorship) after them.
  const rank = (loc: string) => {
    const { region } = classifyRegion(loc, /remote/i.test(loc));
    return region === 'india' ? 0 : region === 'remote' ? 1 : 2;
  };
  const candidates = list.jobs
    .filter((j) => titleFits(j.title, prefs))
    .filter((j) => rank(j.location?.name ?? '') < 2 || prefs.includeAbroadVisa)
    .sort((a, b) => rank(a.location?.name ?? '') - rank(b.location?.name ?? ''))
    .slice(0, 25);
  const jobs: Posting[] = [];
  await Promise.all(
    candidates.map(async (j) => {
      try {
        const d = await getJson<{ content?: string }>(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs/${j.id}`);
        const loc = j.location?.name ?? '';
        const p = finalize(
          {
            id: `greenhouse:${c.slug}:${j.id}`, source: 'greenhouse', sourceLabel: 'Greenhouse', company: c.name, title: j.title,
            location: loc, remote: /remote/i.test(loc), url: j.absolute_url, postedAt: j.first_published ?? j.updated_at,
            deadline: j.application_deadline ?? undefined, description: htmlToText(decodeEntities(d.content ?? '')),
          },
          prefs,
          false
        );
        if (p) jobs.push(p);
      } catch {
        /* skip this job */
      }
    })
  );
  return { fetched: list.jobs.length, jobs };
}

async function lever(c: WatchCompany, prefs: JobPrefs) {
  const list = await getJson<{ id: string; text: string; hostedUrl: string; createdAt?: number; descriptionPlain?: string; additionalPlain?: string; lists?: { text: string; content: string }[]; workplaceType?: string; categories?: { location?: string; allLocations?: string[] } }[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`
  );
  const jobs: Posting[] = [];
  for (const j of list) {
    const loc = j.categories?.allLocations?.join('; ') || j.categories?.location || '';
    const lists = (j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join('\n');
    const p = finalize(
      {
        id: `lever:${c.slug}:${j.id}`, source: 'lever', sourceLabel: 'Lever', company: c.name, title: j.text, location: loc,
        remote: j.workplaceType === 'remote' || /remote/i.test(loc), url: j.hostedUrl,
        postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
        description: `${j.descriptionPlain ?? ''}\n${lists}\n${j.additionalPlain ?? ''}`.trim(),
      },
      prefs,
      false
    );
    if (p) jobs.push(p);
  }
  return { fetched: list.length, jobs };
}

async function ashby(c: WatchCompany, prefs: JobPrefs) {
  const data = await getJson<{ jobs: { id: string; title: string; location?: string; secondaryLocations?: { location?: string }[]; isRemote?: boolean; jobUrl: string; publishedAt?: string; descriptionPlain?: string; isListed?: boolean }[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}`
  );
  const jobs: Posting[] = [];
  for (const j of data.jobs ?? []) {
    if (j.isListed === false) continue;
    const loc = [j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean).join('; ');
    const p = finalize(
      {
        id: `ashby:${c.slug}:${j.id}`, source: 'ashby', sourceLabel: 'Ashby', company: c.name, title: j.title, location: loc,
        remote: Boolean(j.isRemote), url: j.jobUrl, postedAt: j.publishedAt, description: j.descriptionPlain ?? '',
      },
      prefs,
      false
    );
    if (p) jobs.push(p);
  }
  return { fetched: data.jobs?.length ?? 0, jobs };
}

// ─── Aggregators ────────────────────────────────────────────────────

async function adzuna(country: string, prefs: JobPrefs) {
  const id = process.env.ADZUNA_APP_ID;
  const key = process.env.ADZUNA_APP_KEY;
  if (!id || !key) throw new Error('ADZUNA_APP_ID / ADZUNA_APP_KEY not set');
  const params = new URLSearchParams({
    app_id: id, app_key: key, results_per_page: '50', max_days_old: String(prefs.maxAgeDays), sort_by: 'date',
    what_or: 'java backend software developer engineer sde fullstack',
    what_exclude: 'senior lead principal staff manager intern',
    'content-type': 'application/json',
  });
  // Outside India only sponsorship-friendly postings are useful.
  if (country !== 'in') params.set('what_and', 'visa sponsorship');
  const data = await getJson<{ results: { id: string; title: string; description: string; redirect_url: string; created?: string; company?: { display_name?: string }; location?: { display_name?: string } }[] }>(
    `https://api.adzuna.com/v1/api/jobs/${country}/search/1?${params}`
  );
  const jobs: Posting[] = [];
  for (const j of data.results ?? []) {
    const loc = j.location?.display_name ?? '';
    const desc = htmlToText(j.description ?? '');
    const p = finalize(
      {
        id: `adzuna:${country}:${j.id}`, source: 'adzuna', sourceLabel: 'Adzuna', company: j.company?.display_name ?? 'Unknown',
        title: htmlToText(j.title), location: country === 'in' ? `${loc}, India` : loc, remote: /remote/i.test(`${j.title} ${desc}`),
        url: j.redirect_url, postedAt: j.created, description: desc,
        // Adzuna only returns a snippet; we searched for "visa sponsorship" outside India.
        visa: country === 'in' ? null : detectVisa(desc) ?? true,
      },
      prefs
    );
    if (p) jobs.push(p);
  }
  return { fetched: data.results?.length ?? 0, jobs };
}

async function remotive(prefs: JobPrefs) {
  const data = await getJson<{ jobs: { id: number; url: string; title: string; company_name: string; publication_date?: string; candidate_required_location?: string; description?: string }[] }>(
    'https://remotive.com/api/remote-jobs?category=software-dev'
  );
  const jobs: Posting[] = [];
  for (const j of data.jobs ?? []) {
    const loc = `Remote${j.candidate_required_location ? ` - ${j.candidate_required_location}` : ''}`;
    const p = finalize(
      {
        id: `remotive:${j.id}`, source: 'remotive', sourceLabel: 'Remotive', company: j.company_name, title: j.title, location: loc,
        remote: true, url: j.url, postedAt: j.publication_date, description: htmlToText(j.description ?? ''),
      },
      prefs
    );
    if (p) jobs.push(p);
  }
  return { fetched: data.jobs?.length ?? 0, jobs };
}

async function arbeitnow(prefs: JobPrefs) {
  const data = await getJson<{ data: { slug: string; company_name: string; title: string; description: string; remote: boolean; url: string; location: string; created_at?: number }[] }>(
    'https://www.arbeitnow.com/api/job-board-api'
  );
  const jobs: Posting[] = [];
  for (const j of data.data ?? []) {
    const p = finalize(
      {
        id: `arbeitnow:${j.slug}`, source: 'arbeitnow', sourceLabel: 'Arbeitnow', company: j.company_name, title: j.title,
        location: `${j.location}${j.remote ? ' (Remote)' : ''}`, remote: j.remote, url: j.url,
        postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined, description: htmlToText(j.description ?? ''),
      },
      prefs
    );
    if (p) jobs.push(p);
  }
  return { fetched: data.data?.length ?? 0, jobs };
}

// ─── Orchestration ──────────────────────────────────────────────────

async function limited<T>(tasks: (() => Promise<T>)[], size: number): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < tasks.length; i += size) {
    out.push(...(await Promise.all(tasks.slice(i, i + size).map((t) => t()))));
  }
  return out;
}

export async function fetchAllJobs(prefs: RunPrefs): Promise<{ jobs: Posting[]; sources: SourceStatus[] }> {
  const tasks: (() => Promise<Result>)[] = [];
  for (const c of prefs.watchlist) {
    const fn = c.ats === 'greenhouse' ? greenhouse : c.ats === 'lever' ? lever : ashby;
    tasks.push(() => run(`${c.name} (${c.ats})`, () => fn(c, prefs)));
  }
  if (process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY) {
    for (const country of prefs.adzunaCountries) tasks.push(() => run(`Adzuna ${country.toUpperCase()}`, () => adzuna(country, prefs)));
  }
  if (prefs.useRemotive) tasks.push(() => run('Remotive', () => remotive(prefs)));
  if (prefs.useArbeitnow) tasks.push(() => run('Arbeitnow (Europe)', () => arbeitnow(prefs)));

  const results = await limited(tasks, 8);

  // De-duplicate the same role posted in several places; keep the best-scored copy.
  const byKey = new Map<string, Posting>();
  for (const job of results.flatMap((r) => r.jobs)) {
    const key = `${job.company}|${job.title}|${job.region}`.toLowerCase().replace(/[^a-z0-9|]+/g, '');
    const prev = byKey.get(key);
    if (!prev || job.score > prev.score) byKey.set(key, job);
  }
  const rank = { eligible: 0, check: 1, ineligible: 2 } as const;
  const jobs = [...byKey.values()]
    .sort((a, b) => rank[a.eligibility] - rank[b.eligibility] || b.score - a.score || (b.postedAt ?? '').localeCompare(a.postedAt ?? ''))
    .slice(0, 220)
    .map((j) => ({ ...j, description: j.description.slice(0, 3500) }));
  return { jobs, sources: results.map((r) => r.status) };
}
