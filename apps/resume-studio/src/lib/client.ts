'use client';

import type { Application, ApplicationStatus, FeedData, JobPrefs, JobState, Posting, ProfileOverrides } from './types';

export async function api<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body instanceof FormData || body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) {
    window.location.href = '/login';
    throw new Error('Please log in again.');
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & { data?: unknown };
    err.data = data;
    throw err;
  }
  return data;
}

// ─── Storage: cloud (Upstash) when configured, otherwise this browser ───
type Key = 'applications' | 'overrides' | 'feed' | 'prefs' | 'jobstate' | 'study' | 'bank' | 'stories' | 'mock';
let cloud: boolean | null = null;

function localGet<T>(key: Key): T | null {
  try {
    const raw = localStorage.getItem(`rs:${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function localSet(key: Key, value: unknown) {
  try {
    localStorage.setItem(`rs:${key}`, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

export async function storeGet<T>(key: Key): Promise<T | null> {
  if (cloud !== false) {
    try {
      const res = await fetch(`/api/store/${key}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { value: T | null; cloud?: boolean };
        if (data.cloud === false) cloud = false;
        else {
          cloud = true;
          return data.value;
        }
      }
    } catch {
      /* fall back to the browser */
    }
  }
  return localGet<T>(key);
}

export async function storeSet(key: Key, value: unknown): Promise<void> {
  localSet(key, value); // always keep a local copy
  if (cloud === false) return;
  try {
    const res = await fetch(`/api/store/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    });
    if (!res.ok) throw new Error('Could not save to cloud storage.');
    const data = (await res.json().catch(() => ({}))) as { cloud?: boolean };
    if (data.cloud === false) cloud = false;
  } catch (e) {
    if (cloud) throw e;
  }
}

export const storageMode = () => (cloud ? 'cloud' : 'browser');

export async function loadOverrides(): Promise<ProfileOverrides> {
  return (await storeGet<ProfileOverrides>('overrides')) ?? {};
}

export async function loadApplications(): Promise<Application[]> {
  return (await storeGet<Application[]>('applications')) ?? [];
}

export async function saveApplication(app: Application): Promise<Application[]> {
  const list = await loadApplications();
  const i = list.findIndex((a) => a.id === app.id);
  if (i >= 0) list[i] = app;
  else list.unshift(app);
  await storeSet('applications', list);
  return list;
}

// ─── Draft of the current job (survives a page refresh) ─────────────
export function loadDraft<T>(): T | null {
  try {
    const raw = localStorage.getItem('rs:draft');
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: unknown) {
  try {
    localStorage.setItem('rs:draft', JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem('rs:draft');
  } catch {
    /* ignore */
  }
}

// ─── Printing one element as a PDF ─────────────────────────────────
// The element is copied into a top-level #print-root and everything else is hidden with
// display:none, so the PDF is exactly one clean page without blank pages after it.
export function printElement(el: HTMLElement | null, fileName: string) {
  if (!el) return;
  document.getElementById('print-root')?.remove();
  const root = document.createElement('div');
  root.id = 'print-root';
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
  clone.classList.remove('overflow');
  root.appendChild(clone);
  document.body.appendChild(root);

  const prevTitle = document.title;
  document.title = fileName; // browsers suggest the page title as the PDF file name
  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    root.remove();
    document.title = prevTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 60000);
}

export const fileSafe = (s: string) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ─── Job feed, preferences and dismissed jobs ───────────────────────
export const loadFeed = async () => storeGet<FeedData>('feed');
export const saveFeed = (feed: FeedData) => storeSet('feed', feed);
export const loadPrefs = async () => storeGet<Partial<JobPrefs>>('prefs');
export const savePrefs = (prefs: JobPrefs) => storeSet('prefs', prefs);
export const loadJobState = async (): Promise<JobState> => (await storeGet<JobState>('jobstate')) ?? { dismissed: [] };
export const saveJobState = (s: JobState) => storeSet('jobstate', s);

// ─── Application helpers ────────────────────────────────────────────
export const STATUS_META: Record<ApplicationStatus, { label: string; color: string }> = {
  saved: { label: 'Apply later', color: '#64748b' },
  applied: { label: 'Applied', color: '#2563eb' },
  oa: { label: 'Online test', color: '#7c3aed' },
  interview: { label: 'Interview', color: '#b45309' },
  offer: { label: 'Offer', color: '#047857' },
  rejected: { label: 'Rejected', color: '#b91c1c' },
  skipped: { label: 'Not applying', color: '#94a3b8' },
};
export const STATUS_ORDER: ApplicationStatus[] = ['saved', 'applied', 'oa', 'interview', 'offer', 'rejected', 'skipped'];

/** Applications that were actually sent (declined or apply-later ones are not counted). */
export const wasApplied = (a: Application) =>
  Boolean(a.appliedAt) || ['applied', 'oa', 'interview', 'offer'].includes(a.status);

const addDays = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * 864e5).toISOString();

/** Returns the application with a new status, its history entry, and applied/follow-up dates. */
export function withStatus(app: Application, status: ApplicationStatus): Application {
  if (app.status === status) return app;
  const now = new Date().toISOString();
  const next: Application = { ...app, status, updatedAt: now, history: [...(app.history ?? []), { status, at: now }] };
  if (status === 'applied' && !app.appliedAt) {
    next.appliedAt = now;
    next.followUpAt = addDays(now, 7);
  }
  if (status !== 'applied') next.followUpAt = status === 'saved' ? app.followUpAt : undefined;
  return next;
}

export function appFromPosting(p: Posting): Application {
  const now = new Date().toISOString();
  return {
    id: uid(), createdAt: now, updatedAt: now, company: p.company, title: p.title, url: p.url, status: 'saved', notes: '',
    jobId: p.id, location: p.location, region: p.region, source: `Job feed (${p.sourceLabel})`, deadline: p.deadline,
    jobText: postingText(p), history: [{ status: 'saved', at: now }], priority: p.score >= 75 ? 'high' : 'normal',
  };
}

export function postingText(p: Posting): string {
  return `Job title: ${p.title}\nCompany: ${p.company}\nLocation: ${p.location}\n\n${p.description}`;
}

/** Job details carried into the Studio so "Save to tracker" creates a complete entry. */
export interface JobMeta {
  jobId?: string;
  location?: string;
  region?: Application['region'];
  source?: string;
  deadline?: string;
}

/** Opens a feed posting in the Studio WITHOUT adding it to the tracker; the Studio analyzes it automatically. */
export function openPostingInStudio(p: Posting) {
  saveDraft({
    url: p.url, jobText: postingText(p), analysis: null, fit: null, resume: null, ats: null, notes: [], cover: '', coverNotes: [],
    outreach: null, interview: null, autoAnalyze: true,
    jobMeta: { jobId: p.id, location: p.location, region: p.region, source: `Job feed (${p.sourceLabel})`, deadline: p.deadline } satisfies JobMeta,
  });
  window.location.href = '/studio';
}

/** Loads a job into the Studio and opens it; the Studio analyzes it automatically. */
export function openInStudio(app: Application) {
  saveDraft({
    appId: app.id, url: app.url ?? '', jobText: app.jobText, analysis: app.analysis ?? null, fit: app.fit ?? null,
    resume: app.resume ?? null, ats: null, notes: [], cover: app.coverLetter ?? '', coverNotes: [],
    outreach: app.outreach ?? null, interview: app.interview ?? null, autoAnalyze: !app.analysis,
  });
  window.location.href = '/studio';
}

export function daysAgo(iso?: string): string {
  if (!iso) return '';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`;
}

// ─── Real PDF files (rendered on the server; works on phones too) ───
/**
 * Sends a clean copy of the resume/letter element to /api/pdf and downloads or opens the PDF.
 * "view" opens the tab before the request so mobile pop-up blockers allow it.
 */
export async function exportPdf(el: HTMLElement | null, fileName: string, kind: 'resume' | 'letter', action: 'download' | 'view') {
  if (!el) throw new Error('Nothing to export yet.');
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
  clone.querySelectorAll('.r-x, .r-tools, .no-print').forEach((n) => n.remove());
  clone.classList.remove('overflow');

  const win = action === 'view' ? window.open('', '_blank') : null;
  if (win) win.document.write('<p style="font-family:sans-serif;padding:24px">Preparing your PDF…</p>');
  try {
    const res = await fetch('/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html: clone.outerHTML, fileName, kind }),
    });
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Please log in again.');
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || `Could not create the PDF (${res.status}).`);
    }
    const url = URL.createObjectURL(await res.blob());
    if (action === 'view') {
      if (win) win.location.href = url;
      else window.location.href = url; // pop-up blocked: open in this tab
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
