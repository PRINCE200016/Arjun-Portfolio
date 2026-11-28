// Turns a job URL into plain job-description text.
// Uses each job board's public JSON endpoint where one exists, because those pages
// are usually rendered with JavaScript and the HTML is empty.

// Identify honestly. If a site blocks automated requests, the user pastes the text or a screenshot instead.
const UA = 'ResumeStudio/1.0 (personal job-application helper)';

export interface FetchedJob {
  text: string;
  title?: string;
  company?: string;
  source: string;
}

export class JobFetchError extends Error {}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'",
  rdquo: '"', ldquo: '"', ndash: '-', mdash: '-', bull: '•', hellip: '...', middot: '·', times: '×', copy: '©', reg: '®', trade: '™',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|head|nav|header|footer|form|button)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|ul|ol|h[1-6]|tr|section|article)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .replace(/ *\n */g, '\n')
    .trim();
}

async function get(url: string, accept = 'text/html,application/json'): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, {
      headers: { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'en-US,en;q=0.9' },
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function workday(u: URL): Promise<FetchedJob | null> {
  // https://{tenant}.wd5.myworkdayjobs.com/[en-US/]{site}/job/{rest}
  const m = u.hostname.match(/^([^.]+)\.wd\d+\.myworkdayjobs\.com$/);
  if (!m) return null;
  const segs = u.pathname.split('/').filter(Boolean);
  if (/^[a-z]{2}-[A-Z]{2}$/.test(segs[0] ?? '')) segs.shift();
  const jobIdx = segs.indexOf('job');
  if (jobIdx < 1) return null;
  const site = segs[0];
  const rest = segs.slice(jobIdx).join('/');
  const res = await get(`https://${u.hostname}/wday/cxs/${m[1]}/${site}/${rest}`, 'application/json');
  if (!res.ok) return null;
  const data = (await res.json()) as {
    jobPostingInfo?: { title?: string; jobDescription?: string; location?: string; additionalLocations?: string[]; timeType?: string; remoteType?: string };
    hiringOrganization?: { name?: string };
  };
  const info = data.jobPostingInfo;
  if (!info?.jobDescription) return null;
  const header = [
    info.title && `Job title: ${info.title}`,
    info.location && `Location: ${[info.location, ...(info.additionalLocations ?? [])].join('; ')}`,
    info.timeType && `Type: ${info.timeType}`,
    info.remoteType && `Work mode: ${info.remoteType}`,
    data.hiringOrganization?.name && `Company: ${data.hiringOrganization.name}`,
  ].filter(Boolean);
  return {
    text: `${header.join('\n')}\n\n${htmlToText(info.jobDescription)}`,
    title: info.title,
    company: data.hiringOrganization?.name,
    source: 'Workday',
  };
}

async function greenhouse(u: URL): Promise<FetchedJob | null> {
  if (!/greenhouse\.io$/.test(u.hostname)) return null;
  const m = u.pathname.match(/^\/([^/]+)\/jobs\/(\d+)/);
  const company = m?.[1] ?? u.searchParams.get('for');
  const id = m?.[2] ?? u.searchParams.get('token') ?? u.searchParams.get('gh_jid');
  if (!company || !id) return null;
  const res = await get(`https://boards-api.greenhouse.io/v1/boards/${company}/jobs/${id}`, 'application/json');
  if (!res.ok) return null;
  const d = (await res.json()) as { title?: string; content?: string; location?: { name?: string } };
  if (!d.content) return null;
  return {
    text: `Job title: ${d.title ?? ''}\nCompany: ${company}\nLocation: ${d.location?.name ?? ''}\n\n${htmlToText(decodeEntities(d.content))}`,
    title: d.title,
    company,
    source: 'Greenhouse',
  };
}

async function lever(u: URL): Promise<FetchedJob | null> {
  if (u.hostname !== 'jobs.lever.co') return null;
  const [company, id] = u.pathname.split('/').filter(Boolean);
  if (!company || !id) return null;
  const res = await get(`https://api.lever.co/v0/postings/${company}/${id}`, 'application/json');
  if (!res.ok) return null;
  const d = (await res.json()) as {
    text?: string; descriptionPlain?: string; additionalPlain?: string;
    categories?: { location?: string; commitment?: string };
    lists?: { text: string; content: string }[];
  };
  const lists = (d.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join('\n\n');
  return {
    text: `Job title: ${d.text ?? ''}\nCompany: ${company}\nLocation: ${d.categories?.location ?? ''}\n\n${d.descriptionPlain ?? ''}\n\n${lists}\n\n${d.additionalPlain ?? ''}`,
    title: d.text,
    company,
    source: 'Lever',
  };
}

async function linkedin(u: URL): Promise<FetchedJob | null> {
  if (!/linkedin\.com$/.test(u.hostname)) return null;
  const id = u.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)/)?.[1] ?? u.searchParams.get('currentJobId');
  if (!id) return null;
  const res = await get(`https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${id}`);
  if (!res.ok) return null;
  const html = await res.text();
  const title = html.match(/<h2[^>]*top-card-layout__title[^>]*>([\s\S]*?)<\/h2>/)?.[1];
  const company = html.match(/topcard__org-name-link[^>]*>([\s\S]*?)<\/a>/)?.[1];
  const desc = html.match(/<div class="show-more-less-html__markup[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  if (!desc) return null;
  return {
    text: `Job title: ${htmlToText(title ?? '')}\nCompany: ${htmlToText(company ?? '')}\n\n${htmlToText(desc)}`,
    title: title && htmlToText(title),
    company: company && htmlToText(company),
    source: 'LinkedIn',
  };
}

function jsonLdJob(html: string): FetchedJob | null {
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  for (const block of blocks) {
    const raw = block.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');
    try {
      const parsed = JSON.parse(raw);
      const items: unknown[] = Array.isArray(parsed) ? parsed : parsed['@graph'] ?? [parsed];
      const job = items.find((x) => (x as { '@type'?: string })['@type'] === 'JobPosting') as
        | { title?: string; description?: string; hiringOrganization?: { name?: string }; jobLocation?: unknown; experienceRequirements?: unknown; qualifications?: unknown }
        | undefined;
      if (job?.description) {
        return {
          text: `Job title: ${job.title ?? ''}\nCompany: ${job.hiringOrganization?.name ?? ''}\n\n${htmlToText(decodeEntities(job.description))}`,
          title: job.title,
          company: job.hiringOrganization?.name,
          source: 'Job posting data',
        };
      }
    } catch {
      /* not JSON, try next block */
    }
  }
  return null;
}

export async function fetchJob(rawUrl: string): Promise<FetchedJob> {
  let u: URL;
  try {
    u = new URL(rawUrl.trim());
  } catch {
    throw new JobFetchError('That does not look like a valid link.');
  }
  if (!/^https?:$/.test(u.protocol)) throw new JobFetchError('Only http and https links are supported.');
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)) throw new JobFetchError('Private network links are not allowed.');

  for (const handler of [workday, greenhouse, lever, linkedin]) {
    try {
      const job = await handler(u);
      if (job && job.text.length > 200) return { ...job, text: job.text.slice(0, 30000) };
    } catch {
      /* fall through to the generic reader */
    }
  }

  let res: Response;
  try {
    res = await get(u.toString());
  } catch {
    throw new JobFetchError('Could not reach that page. Paste the job description or upload a screenshot instead.');
  }
  if (!res.ok) {
    throw new JobFetchError(`The site refused the request (HTTP ${res.status}). Paste the job description or upload a screenshot instead.`);
  }
  const html = await res.text();
  const fromLd = jsonLdJob(html);
  if (fromLd && fromLd.text.length > 200) return { ...fromLd, text: fromLd.text.slice(0, 30000) };

  // Prefer the page's main content area when it has one.
  const main = html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? html.match(/<article\b[\s\S]*?<\/article>/i)?.[0];
  const mainText = main ? htmlToText(main) : '';
  const text = mainText.length > 400 ? mainText : htmlToText(html);
  if (text.length < 300) {
    throw new JobFetchError(
      'This page loads its content with JavaScript or needs a login, so it could not be read. Paste the job description or upload a screenshot instead.'
    );
  }
  return { text: text.slice(0, 30000), source: u.hostname };
}
