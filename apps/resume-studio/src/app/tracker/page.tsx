'use client';

import { useEffect, useMemo, useState } from 'react';
import { loadApplications, saveDraft, storageMode, storeSet } from '@/lib/client';
import type { Application, ApplicationStatus } from '@/lib/types';

const STATUSES: { id: ApplicationStatus; label: string }[] = [
  { id: 'saved', label: 'Saved' },
  { id: 'applied', label: 'Applied' },
  { id: 'oa', label: 'Online test' },
  { id: 'interview', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'rejected', label: 'Rejected' },
];

export default function Tracker() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [filter, setFilter] = useState<ApplicationStatus | 'all'>('all');
  const [error, setError] = useState('');
  const [mode, setMode] = useState('');

  useEffect(() => {
    loadApplications()
      .then((list) => {
        setApps(list);
        setMode(storageMode());
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  const persist = async (list: Application[]) => {
    setApps(list);
    try {
      await storeSet('applications', list);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const update = (id: string, patch: Partial<Application>) =>
    apps && persist(apps.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a)));

  const remove = (id: string) => {
    if (!apps) return;
    const app = apps.find((a) => a.id === id);
    if (app && confirm(`Delete ${app.title} at ${app.company}?`)) persist(apps.filter((a) => a.id !== id));
  };

  const open = (a: Application) => {
    saveDraft({
      appId: a.id,
      url: a.url ?? '',
      jobText: a.jobText,
      analysis: a.analysis ?? null,
      fit: a.fit ?? null,
      resume: a.resume ?? null,
      ats: null,
      notes: [],
      cover: a.coverLetter ?? '',
      coverNotes: [],
      outreach: a.outreach ?? null,
      interview: a.interview ?? null,
    });
    window.location.href = '/';
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(apps ?? [], null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `resume-studio-applications-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file?: File) => {
    if (!file) return;
    try {
      const list = JSON.parse(await file.text()) as Application[];
      if (!Array.isArray(list)) throw new Error('Not a valid backup file.');
      const byId = new Map((apps ?? []).map((a) => [a.id, a]));
      list.forEach((a) => a?.id && byId.set(a.id, a));
      await persist([...byId.values()].sort((x, y) => y.createdAt.localeCompare(x.createdAt)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: apps?.length ?? 0 };
    (apps ?? []).forEach((a) => (c[a.status] = (c[a.status] ?? 0) + 1));
    return c;
  }, [apps]);

  const shown = (apps ?? []).filter((a) => filter === 'all' || a.status === filter);

  return (
    <main className="container">
      <h1 className="page-title">Application tracker</h1>
      <p className="page-sub">
        Every job you saved from the Studio, with the exact resume you used.{' '}
        {mode && <span className="muted">Stored in: {mode === 'cloud' ? 'cloud (Upstash)' : 'this browser (export a backup now and then)'}.</span>}
      </p>
      {error && <div className="alert error">{error}</div>}

      <div className="row" style={{ marginBottom: 16 }}>
        <button type="button" className={`stat${filter === 'all' ? ' chip ok' : ''}`} style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => setFilter('all')}>
          <b>{counts.all}</b><span className="muted small">All</span>
        </button>
        {STATUSES.map((s) => (
          <button key={s.id} type="button" className="stat" style={{ cursor: 'pointer', textAlign: 'left', borderColor: filter === s.id ? 'var(--accent)' : undefined }} onClick={() => setFilter(s.id)}>
            <b>{counts[s.id] ?? 0}</b><span className="muted small">{s.label}</span>
          </button>
        ))}
        <span className="spacer" />
        <button type="button" className="btn sm" onClick={exportJson} disabled={!apps?.length}>Export backup</button>
        <label className="btn sm" style={{ cursor: 'pointer' }}>
          Import backup
          <input type="file" accept="application/json" hidden onChange={(e) => importJson(e.target.files?.[0])} />
        </label>
      </div>

      <section className="card" style={{ overflowX: 'auto' }}>
        {apps === null ? (
          <p className="muted">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="muted">No applications yet. Analyze a job in the Studio and press "Save to tracker".</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Role</th><th>Verdict</th><th>ATS</th><th>Status</th><th>Notes</th><th>Updated</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.title}</b>
                    <div className="muted">{a.company}</div>
                    {a.url && <a className="small" href={a.url} target="_blank" rel="noopener noreferrer">Job post ↗</a>}
                  </td>
                  <td>{a.verdict ? <span className={`chip ${a.verdict === 'apply' ? 'ok' : a.verdict === 'maybe' ? 'warn' : 'bad'}`}>{a.verdict}</span> : '-'}</td>
                  <td>{a.atsScore != null ? `${a.atsScore}%` : '-'}</td>
                  <td>
                    <select className="select" value={a.status} onChange={(e) => update(a.id, { status: e.target.value as ApplicationStatus })}>
                      {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </td>
                  <td style={{ minWidth: 200 }}>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 40 }}
                      defaultValue={a.notes}
                      placeholder="Referral, recruiter name, test date…"
                      onBlur={(e) => e.target.value !== a.notes && update(a.id, { notes: e.target.value })}
                    />
                  </td>
                  <td className="muted small">{new Date(a.updatedAt).toLocaleDateString()}</td>
                  <td>
                    <div className="stack">
                      <button type="button" className="btn sm" onClick={() => open(a)}>Open</button>
                      <button type="button" className="btn sm danger" onClick={() => remove(a.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
