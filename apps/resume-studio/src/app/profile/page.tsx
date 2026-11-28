'use client';

import { useEffect, useState } from 'react';
import { api, loadOverrides, storageMode, storeSet, uid } from '@/lib/client';
import type { Profile, ProfileOverrides } from '@/lib/types';

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const commas = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function ProfilePage() {
  const [base, setBase] = useState<Profile | null>(null);
  const [yoe, setYoe] = useState(0);
  const [o, setO] = useState<ProfileOverrides>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [newSkills, setNewSkills] = useState('');
  const [draft, setDraft] = useState({ name: '', tagline: '', link: '', tech: '', facts: '' });

  useEffect(() => {
    api<{ base: Profile; yearsOfExperience: number }>('/api/profile')
      .then((r) => { setBase(r.base); setYoe(r.yearsOfExperience); })
      .catch((e) => setError((e as Error).message));
    loadOverrides().then(setO).catch(() => {});
  }, []);

  const save = async (next: ProfileOverrides) => {
    setO(next);
    setError('');
    try {
      await storeSet('overrides', next);
      setMsg(`Saved (${storageMode() === 'cloud' ? 'cloud' : 'this browser'}).`);
      setTimeout(() => setMsg(''), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!base) return <main className="container"><p className="muted">{error || 'Loading profile…'}</p></main>;

  const removed = new Set((o.removedSkills ?? []).map((s) => s.toLowerCase()));
  const hidden = new Set(o.hiddenProjects ?? []);

  return (
    <main className="container">
      <div className="row">
        <div>
          <h1 className="page-title">Your profile (fact bank)</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            Resumes are written only from these facts. Base data comes from your portfolio files; changes here are added on top.
          </p>
        </div>
        <span className="spacer" />
        {msg && <span className="chip ok">{msg}</span>}
      </div>
      {error && <div className="alert error">{error}</div>}
      <div className="alert info">
        For permanent changes to a project (new numbers, new features), update <code>src/data/galleryProjects.ts</code> in the portfolio.
        Then the portfolio site and this tool both update together.
      </div>

      <section className="card">
        <h2>Basics</h2>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 260px' }}>
            <label className="label">Phone on resumes (kept private, never in the public repo)</label>
            <input className="input" defaultValue={o.phone ?? ''} placeholder={base.phone ? 'Using PROFILE_PHONE from server' : '+91 …'}
              onBlur={(e) => e.target.value !== (o.phone ?? '') && save({ ...o, phone: e.target.value })} />
          </div>
          <div style={{ flex: '1 1 260px' }}>
            <label className="label">Default headline</label>
            <input className="input" defaultValue={o.headline ?? ''} placeholder={base.headline}
              onBlur={(e) => e.target.value !== (o.headline ?? '') && save({ ...o, headline: e.target.value })} />
          </div>
        </div>
        <p className="muted small">
          {base.name} · {base.email} · {base.education.degree} {base.education.field} ({base.education.year}) · {yoe} years of professional experience
        </p>
      </section>

      <section className="card">
        <h2>Skills</h2>
        <p className="muted small" style={{ marginTop: 0 }}>Click a skill to stop using it in resumes. The AI can only list skills shown in green.</p>
        <div>
          {[...base.skills, ...(o.extraSkills ?? [])].filter((s, i, a) => a.indexOf(s) === i).map((s) => {
            const off = removed.has(s.toLowerCase());
            return (
              <button key={s} type="button" className={`chip ${off ? 'bad' : 'ok'}`}
                onClick={() => save({ ...o, removedSkills: off ? (o.removedSkills ?? []).filter((x) => x.toLowerCase() !== s.toLowerCase()) : [...(o.removedSkills ?? []), s] })}>
                {off ? '✕ ' : ''}{s}
              </button>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <input className="input" style={{ flex: 1 }} placeholder="Add skills you really have, comma separated (e.g. Python, Linux)" value={newSkills} onChange={(e) => setNewSkills(e.target.value)} />
          <button type="button" className="btn" disabled={!newSkills.trim()}
            onClick={() => { save({ ...o, extraSkills: [...new Set([...(o.extraSkills ?? []), ...commas(newSkills)])] }); setNewSkills(''); }}>Add</button>
        </div>
      </section>

      <section className="card">
        <h2>Experience</h2>
        {base.experience.map((e) => (
          <div key={e.id} style={{ marginBottom: 12 }}>
            <b>{e.role}</b>, {e.company} <span className="muted">({e.start} - {e.end})</span>
            <details>
              <summary className="muted small" style={{ cursor: 'pointer' }}>{e.facts.length} facts</summary>
              <ul className="small">{e.facts.map((f) => <li key={f.id}>{f.text}</li>)}</ul>
            </details>
            <label className="label" style={{ marginTop: 6 }}>Extra facts (one per line, only true achievements with real numbers)</label>
            <textarea className="textarea" style={{ minHeight: 70 }} defaultValue={(o.extraFacts?.[e.id] ?? []).join('\n')}
              onBlur={(ev) => save({ ...o, extraFacts: { ...(o.extraFacts ?? {}), [e.id]: lines(ev.target.value) } })} />
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Projects</h2>
        {[...base.projects, ...(o.customProjects ?? []).map((c) => ({ ...c, facts: c.facts.map((t, i) => ({ id: `${c.id}.${i + 1}`, text: t })), custom: true }))].map((p) => (
          <div key={p.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
            <div className="row">
              <label className="row" style={{ gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={!hidden.has(p.id)}
                  onChange={(ev) => save({ ...o, hiddenProjects: ev.target.checked ? (o.hiddenProjects ?? []).filter((x) => x !== p.id) : [...(o.hiddenProjects ?? []), p.id] })} />
                <b>{p.name}</b>
              </label>
              <span className="muted">{p.tagline}</span>
              <span className="spacer" />
              {'custom' in p && (
                <button type="button" className="btn sm danger"
                  onClick={() => confirm(`Delete ${p.name}?`) && save({ ...o, customProjects: (o.customProjects ?? []).filter((c) => c.id !== p.id) })}>Delete</button>
              )}
            </div>
            <details>
              <summary className="muted small" style={{ cursor: 'pointer' }}>{p.facts.length} facts · {p.tech.join(', ')}</summary>
              <ul className="small">{p.facts.map((f) => <li key={f.id}>{f.text}</li>)}</ul>
            </details>
            <label className="label" style={{ marginTop: 6 }}>Extra facts (one per line)</label>
            <textarea className="textarea" style={{ minHeight: 60 }} defaultValue={(o.extraFacts?.[p.id] ?? []).join('\n')}
              onBlur={(ev) => save({ ...o, extraFacts: { ...(o.extraFacts ?? {}), [p.id]: lines(ev.target.value) } })} />
          </div>
        ))}

        <h3 style={{ marginTop: 18 }}>Add a new project</h3>
        <div className="stack">
          <div className="row">
            <input className="input" style={{ flex: '1 1 200px' }} placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <input className="input" style={{ flex: '2 1 300px' }} placeholder="One-line description" value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
          </div>
          <div className="row">
            <input className="input" style={{ flex: '1 1 200px' }} placeholder="Link (GitHub or live)" value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} />
            <input className="input" style={{ flex: '2 1 300px' }} placeholder="Tech, comma separated" value={draft.tech} onChange={(e) => setDraft({ ...draft, tech: e.target.value })} />
          </div>
          <textarea className="textarea" style={{ minHeight: 90 }} placeholder="Facts, one per line (what you built and measured results)" value={draft.facts} onChange={(e) => setDraft({ ...draft, facts: e.target.value })} />
          <div>
            <button type="button" className="btn" disabled={!draft.name.trim() || !lines(draft.facts).length}
              onClick={() => {
                save({
                  ...o,
                  extraSkills: [...new Set([...(o.extraSkills ?? []), ...commas(draft.tech)])],
                  customProjects: [...(o.customProjects ?? []), {
                    id: `custom-${uid()}`, name: draft.name.trim(), tagline: draft.tagline.trim(), link: draft.link.trim() || undefined,
                    tech: commas(draft.tech), facts: lines(draft.facts),
                  }],
                });
                setDraft({ name: '', tagline: '', link: '', tech: '', facts: '' });
              }}>Add project</button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Achievements and certifications</h2>
        <ul>{base.achievements.map((a) => <li key={a.id}>{a.text}</li>)}</ul>
        <label className="label">Extra achievements (one per line)</label>
        <textarea className="textarea" style={{ minHeight: 70 }} defaultValue={(o.extraAchievements ?? []).join('\n')}
          onBlur={(ev) => save({ ...o, extraAchievements: lines(ev.target.value) })} />
      </section>
    </main>
  );
}
