'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { api, loadPrefs, savePrefs, storageMode } from '@/lib/client';
import { ADZUNA_COUNTRIES, DEFAULT_PREFS, DEFAULT_WATCHLIST, withDefaults } from '@/lib/jobs/prefs';
import type { JobPrefs, WatchCompany } from '@/lib/types';

interface Status { ai: boolean; cloud: boolean; adzuna: boolean; email: boolean; cron: boolean; phone: boolean }

const csv = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function Conn({ ok, name, children }: { ok: boolean; name: string; children: React.ReactNode }) {
  return (
    <div className="status-line" style={{ alignItems: 'flex-start' }}>
      <span className="status-dot" style={{ background: ok ? 'var(--ok)' : 'var(--warn)', marginTop: 6 }} />
      <div>
        <b>{name}</b> <span className={`chip ${ok ? 'ok' : 'warn'}`} style={{ marginLeft: 6 }}>{ok ? 'Connected' : 'Not set'}</span>
        <div className="muted small">{children}</div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const [p, setP] = useState<JobPrefs | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<WatchCompany>({ ats: 'greenhouse', slug: '', name: '' });
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    loadPrefs().then((x) => setP(withDefaults(x))).catch(() => setP(DEFAULT_PREFS));
    api<Status>('/api/status').then(setStatus).catch(() => {});
  }, []);

  const save = async (next: JobPrefs) => {
    setP(next);
    setError('');
    try {
      await savePrefs(next);
      setMsg(`Saved (${storageMode() === 'cloud' ? 'cloud' : 'this browser'})`);
      setTimeout(() => setMsg(''), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!p) return <main className="container"><p className="muted">Loading…</p></main>;

  const testBoard = async () => {
    setTesting(true);
    setTest(null);
    try {
      setTest(await api<{ ok: boolean; message: string }>('/api/jobs/test-board', { ats: draft.ats, slug: draft.slug }));
    } catch (e) {
      setTest({ ok: false, message: (e as Error).message });
    } finally {
      setTesting(false);
    }
  };

  const addCompany = () => {
    const slug = draft.slug.trim().toLowerCase();
    if (!slug) return;
    const name = draft.name.trim() || slug;
    if (p.watchlist.some((c) => c.ats === draft.ats && c.slug === slug)) return;
    save({ ...p, watchlist: [...p.watchlist, { ats: draft.ats, slug, name }] });
    setDraft({ ats: draft.ats, slug: '', name: '' });
    setTest(null);
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">What jobs to look for, where to look, and which services are connected.</p>
        </div>
        <span className="spacer" />
        {msg && <span className="chip ok" role="status"><Icon name="check" size={13} /> {msg}</span>}
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="settings-grid">
        <section className="card">
          <h2><Icon name="filter" /> Job preferences</h2>
          <div className="stack">
            <div className="field">
              <label className="label" htmlFor="roles">Role keywords (title must contain one)</label>
              <textarea id="roles" className="textarea" style={{ minHeight: 70 }} defaultValue={p.roleKeywords.join(', ')}
                onBlur={(e) => save({ ...p, roleKeywords: csv(e.target.value) })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="excl">Skip titles containing</label>
              <textarea id="excl" className="textarea" style={{ minHeight: 70 }} defaultValue={p.excludeKeywords.join(', ')}
                onBlur={(e) => save({ ...p, excludeKeywords: csv(e.target.value) })} />
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="yrs">Eligible if a job asks up to (years)</label>
                <input id="yrs" type="number" min={0} max={10} className="input" value={p.maxYears} onChange={(e) => save({ ...p, maxYears: Number(e.target.value) })} />
                <span className="help">One year more is shown as &quot;Check&quot; (stretch); more than that is hidden. Your experience is counted from your profile.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="grad">Your graduation year</label>
                <input id="grad" type="number" min={2015} max={2035} className="input" value={p.graduationYear} onChange={(e) => save({ ...p, graduationYear: Number(e.target.value) })} />
                <span className="help">Jobs only for other batches (for example &quot;2027 graduates&quot;) are hidden.</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="age">Posted within (days, search sites)</label>
                <input id="age" type="number" min={1} max={90} className="input" value={p.maxAgeDays} onChange={(e) => save({ ...p, maxAgeDays: Number(e.target.value) })} />
              </div>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <label className="switch"><input type="checkbox" checked={p.includeIndia} onChange={(e) => save({ ...p, includeIndia: e.target.checked })} /> Jobs in India</label>
              <label className="switch"><input type="checkbox" checked={p.includeRemote} onChange={(e) => save({ ...p, includeRemote: e.target.checked })} /> Remote jobs open to India / worldwide</label>
              <label className="switch"><input type="checkbox" checked={p.includeAbroadVisa} onChange={(e) => save({ ...p, includeAbroadVisa: e.target.checked })} /> Jobs abroad that mention visa sponsorship</label>
            </div>
          </div>
        </section>

        <section className="card">
          <h2><Icon name="globe" /> Search sites</h2>
          <div className="stack">
            <label className="switch"><input type="checkbox" checked={p.useRemotive} onChange={(e) => save({ ...p, useRemotive: e.target.checked })} /> Remotive (remote software jobs worldwide)</label>
            <label className="switch"><input type="checkbox" checked={p.useArbeitnow} onChange={(e) => save({ ...p, useArbeitnow: e.target.checked })} /> Arbeitnow (Europe, many English-speaking teams)</label>
            <div>
              <span className="label">Adzuna countries {status && !status.adzuna && <span className="chip warn" style={{ marginLeft: 6 }}>Needs API key</span>}</span>
              <div>
                {Object.entries(ADZUNA_COUNTRIES).map(([code, name]) => {
                  const on = p.adzunaCountries.includes(code);
                  return (
                    <button key={code} type="button" className={`chip ${on ? 'accent' : ''}`} aria-pressed={on}
                      onClick={() => save({ ...p, adzunaCountries: on ? p.adzunaCountries.filter((c) => c !== code) : [...p.adzunaCountries, code] })}>
                      {name}
                    </button>
                  );
                })}
              </div>
              <span className="help">Outside India, only postings that mention visa sponsorship are searched.</span>
            </div>
          </div>
        </section>

        <section className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}><Icon name="jobs" /> Company watchlist</h2>
            <span className="muted small">{p.watchlist.length} companies checked on every refresh</span>
            <span className="spacer" />
            <button type="button" className="btn sm ghost" onClick={() => confirm('Restore the default company list?') && save({ ...p, watchlist: DEFAULT_WATCHLIST })}>Restore defaults</button>
          </div>
          <div style={{ marginBottom: 14 }}>
            {p.watchlist.map((c) => (
              <span key={`${c.ats}:${c.slug}`} className="chip" style={{ paddingRight: 4 }}>
                {c.name} <span className="muted">· {c.ats}</span>
                <button type="button" className="icon-btn" style={{ width: 22, height: 22, border: 0, background: 'none' }} aria-label={`Remove ${c.name}`}
                  onClick={() => save({ ...p, watchlist: p.watchlist.filter((x) => !(x.ats === c.ats && x.slug === c.slug)) })}>
                  <Icon name="x" size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ width: 150 }}>
              <label className="label" htmlFor="ats">Job board</label>
              <select id="ats" className="select" value={draft.ats} onChange={(e) => setDraft({ ...draft, ats: e.target.value as WatchCompany['ats'] })}>
                <option value="greenhouse">Greenhouse</option><option value="lever">Lever</option><option value="ashby">Ashby</option>
              </select>
            </div>
            <div className="field" style={{ flex: '1 1 180px' }}>
              <label className="label" htmlFor="slug">Board name</label>
              <input id="slug" className="input" placeholder="e.g. stripe" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} />
            </div>
            <div className="field" style={{ flex: '1 1 180px' }}>
              <label className="label" htmlFor="cname">Display name</label>
              <input id="cname" className="input" placeholder="e.g. Stripe" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <button type="button" className="btn" onClick={testBoard} disabled={!draft.slug.trim() || testing}>{testing && <span className="spinner" />} Test</button>
            <button type="button" className="btn primary" onClick={addCompany} disabled={!draft.slug.trim()}><Icon name="plus" /> Add</button>
          </div>
          {test && <div className={`alert ${test.ok ? 'info' : 'warn'}`}>{test.message}</div>}
          <p className="help" style={{ marginBottom: 0 }}>
            The board name is in the company&apos;s careers link: boards.greenhouse.io/<b>name</b>, jobs.lever.co/<b>name</b> or jobs.ashbyhq.com/<b>name</b>.
          </p>
        </section>

        <section className="card">
          <h2><Icon name="mail" /> Daily email</h2>
          <div className="field">
            <label className="label" htmlFor="em">Send new matches every morning to</label>
            <input id="em" type="email" className="input" placeholder="you@example.com" defaultValue={p.digestEmail ?? ''}
              onBlur={(e) => save({ ...p, digestEmail: e.target.value.trim() || undefined })} />
            <span className="help">Needs cloud storage, CRON_SECRET and RESEND_API_KEY. Resend&apos;s test sender can only email the address you signed up with.</span>
          </div>
        </section>

        <section className="card">
          <h2><Icon name="link" /> Connections</h2>
          {!status ? <p className="muted">Checking…</p> : (
            <div className="stack" style={{ gap: 4 }}>
              <Conn ok={status.ai} name="Gemini AI">GEMINI_API_KEY: job analysis, resumes, cover letters.</Conn>
              <Conn ok={status.cloud} name="Cloud storage (Upstash)">UPSTASH_REDIS_REST_URL + TOKEN: sync across devices and enable the daily refresh.</Conn>
              <Conn ok={status.adzuna} name="Adzuna job search">ADZUNA_APP_ID + ADZUNA_APP_KEY (free at developer.adzuna.com): many more jobs in India and abroad.</Conn>
              <Conn ok={status.cron} name="Daily refresh">CRON_SECRET: lets Vercel refresh jobs every morning at 8:00 IST.</Conn>
              <Conn ok={status.email} name="Email (Resend)">RESEND_API_KEY (free at resend.com): morning email with new matches.</Conn>
              <Conn ok={status.phone} name="Phone on resumes">PROFILE_PHONE, or set it on the Profile page.</Conn>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
