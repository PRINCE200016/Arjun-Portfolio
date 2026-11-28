'use client';

import type { Application, ProfileOverrides } from './types';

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
type Key = 'applications' | 'overrides';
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
      if (res.status === 501) cloud = false;
      else if (res.ok) {
        cloud = true;
        return ((await res.json()) as { value: T | null }).value;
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
    if (res.status === 501) cloud = false;
    else if (!res.ok) throw new Error('Could not save to cloud storage.');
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
