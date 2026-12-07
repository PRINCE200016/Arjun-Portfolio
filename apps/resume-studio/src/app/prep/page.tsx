'use client';

import { useEffect, useState } from 'react';
import { api, loadOverrides, storageMode, storeSet } from '@/lib/client';
import { PROJECT_PREP } from '@/lib/projectPrep';
import type { Profile, ProfileOverrides } from '@/lib/types';

export default function PrepPage() {
  const [names, setNames] = useState<Record<string, string>>({});
  const [o, setO] = useState<ProfileOverrides>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ base: Profile }>('/api/profile')
      .then((r) => setNames(Object.fromEntries(r.base.projects.map((p) => [p.id, `${p.name} · ${p.tagline}`]))))
      .catch(() => {});
    loadOverrides()
      .then((x) => { setO(x); setNotes(x.prepNotes ?? {}); })
      .catch((e) => setError((e as Error).message));
  }, []);

  const saveNotes = async (id: string) => {
    setError('');
    const next: ProfileOverrides = { ...o, prepNotes: { ...(o.prepNotes ?? {}), [id]: notes[id] ?? '' } };
    try {
      await storeSet('overrides', next);
      setO(next);
      setMsg(`Notes saved (${storageMode() === 'cloud' ? 'cloud' : 'this browser'}).`);
      setTimeout(() => setMsg(''), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">Project notes</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            How each project works, why it was built that way, its honest limits and likely questions.
            The AI interview prep and the mock tests use these notes too.
          </p>
        </div>
        <span className="spacer" />
        {msg && <span className="chip ok">{msg}</span>}
      </div>
      {error && <div className="alert error">{error}</div>}

      <div className="stack" style={{ marginTop: 16 }}>
        {PROJECT_PREP.map((p) => (
          <section key={p.id} className="card">
            <h2>{names[p.id] ?? p.id}</h2>

            <span className="label">30-second pitch</span>
            <p style={{ marginTop: 0 }}>{p.pitch}</p>

            <details>
              <summary className="muted small">How it works ({p.flow.length} steps)</summary>
              <ol style={{ paddingLeft: 20 }}>{p.flow.map((f) => <li key={f}>{f}</li>)}</ol>
            </details>
            <details>
              <summary className="muted small">Design decisions and why ({p.decisions.length})</summary>
              <ul style={{ paddingLeft: 20 }}>{p.decisions.map((d) => <li key={d}>{d}</li>)}</ul>
            </details>
            <details>
              <summary className="muted small">Honest limits and what you would do next ({p.limits.length})</summary>
              <ul style={{ paddingLeft: 20 }}>{p.limits.map((l) => <li key={l}>{l}</li>)}</ul>
            </details>
            <details>
              <summary className="muted small">Likely questions ({p.questions.length})</summary>
              <div className="stack" style={{ marginTop: 8 }}>
                {p.questions.map((qa) => (
                  <div key={qa.q}>
                    <strong>{qa.q}</strong>
                    <p className="muted" style={{ margin: '4px 0 0' }}>{qa.a}</p>
                  </div>
                ))}
              </div>
            </details>

            <label className="label" htmlFor={`notes-${p.id}`} style={{ marginTop: 12 }}>
              Private notes (saved behind login, not in the public repo; used by the AI interview prep)
            </label>
            <textarea
              id={`notes-${p.id}`}
              className="textarea"
              style={{ minHeight: 90 }}
              value={notes[p.id] ?? ''}
              placeholder="Your own answers, stories, numbers you can defend…"
              onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
            />
            <div className="row" style={{ marginTop: 8 }}>
              <span className="spacer" />
              <button
                type="button"
                className="btn sm"
                disabled={(notes[p.id] ?? '') === (o.prepNotes?.[p.id] ?? '')}
                onClick={() => saveNotes(p.id)}
              >
                Save notes
              </button>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
