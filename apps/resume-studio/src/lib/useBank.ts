'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { storageMode, storeGet, storeSet } from './client';
import { normalizeBank, type BankData, type BankState } from './bank';

let dataPromise: Promise<BankData> | null = null;

/** The question bank itself (static file behind the login), fetched once per page load. */
export function loadBankData(): Promise<BankData> {
  if (!dataPromise) {
    dataPromise = fetch('/interview-book/questions.json', { cache: 'force-cache' }).then((r) => {
      if (!r.ok) throw new Error(`Could not load the question bank (${r.status}).`);
      return r.json() as Promise<BankData>;
    });
    dataPromise.catch(() => { dataPromise = null; });
  }
  return dataPromise;
}

/** Bank data + his revision state, with an update() that always starts from the latest state. */
export function useBank() {
  const [data, setData] = useState<BankData | null>(null);
  const [state, setState] = useState<BankState | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const latest = useRef<BankState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Promise.all([loadBankData(), storeGet<BankState>('bank')])
      .then(([d, s]) => {
        const st = normalizeBank(s);
        latest.current = st;
        setData(d);
        setState(st);
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  const update = useCallback((fn: (s: BankState) => BankState) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    latest.current = next;
    setState(next);
    // Save shortly after the last change so fast reviews do not send a request each.
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await storeSet('bank', latest.current);
        setSaved(storageMode() === 'cloud' ? 'Saved to cloud' : 'Saved in this browser');
        setTimeout(() => setSaved(''), 1500);
      } catch (e) {
        setError((e as Error).message);
      }
    }, 600);
  }, []);

  // Save immediately if the page is closed during the delay.
  useEffect(() => {
    const flush = () => {
      if (timer.current && latest.current) {
        clearTimeout(timer.current);
        timer.current = null;
        try { localStorage.setItem('rs:bank', JSON.stringify(latest.current)); } catch { /* ignore */ }
        navigator.sendBeacon?.('/api/store/bank', new Blob([JSON.stringify({ value: latest.current })], { type: 'application/json' }));
      }
    };
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, []);

  return { data, state, update, error, setError, saved };
}

/** Reads ?a=b parameters once (avoids a Suspense boundary for useSearchParams). */
export function useQueryParams(): URLSearchParams | null {
  const [p, setP] = useState<URLSearchParams | null>(null);
  useEffect(() => setP(new URLSearchParams(window.location.search)), []);
  return p;
}
