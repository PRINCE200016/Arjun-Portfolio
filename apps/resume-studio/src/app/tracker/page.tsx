'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  daysAgo, loadApplications, openInStudio, STATUS_META, STATUS_ORDER, storageMode, storeSet, uid, wasApplied, withStatus,
} from '@/lib/client';
import type { Application, ApplicationStatus } from '@/lib/types';

type View = 'board' | 'table';

interface UrlFilter { status?: ApplicationStatus[]; filter?: string; week?: string; source?: string }

const RESPONDED: ApplicationStatus[] = ['oa', 'interview', 'offer'];
const PRESET: Record<string, { label: string; test: (a: Application) => boolean }> = {
  applied: { label: 'Applied', test: wasApplied },
  responded: { label: 'Replied with a test, interview or offer', test: (a) => wasApplied(a) && (RESPONDED.includes(a.status) || (a.history ?? []).some((h) => RESPONDED.includes(h.status))) },
  interviews: { label: 'Reached interview', test: (a) => a.status === 'interview' || a.status === 'offer' || (a.history ?? []).some((h) => h.status === 'interview') },
  followup: { label: 'Follow-up due', test: (a) => a.status === 'applied' && Boolean(a.followUpAt) && new Date(a.followUpAt!).getTime() <= Date.now() },
  deadlines: { label: 'Deadline in the next 7 days', test: (a) => a.status === 'saved' && Boolean(a.deadline) && new Date(a.deadline!).getTime() - Date.now() < 7 * 864e5 && new Date(a.deadline!).getTime() >= Date.now() - 864e5 },
};

function describe(f: UrlFilter): string {
  const parts: string[] = [];
  if (f.status?.length) parts.push(f.status.map((s) => STATUS_META[s]?.label ?? s).join(' or '));
  if (f.filter && PRESET[f.filter]) parts.push(PRESET[f.filter].label);
  if (f.week) parts.push(`Applied in the week of ${new Date(`${f.week}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`);
  if (f.source) parts.push(`Source: ${f.source}`);
  return parts.join(' · ');
}

const toDateInput = (iso?: string) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');
const fromDateInput = (v: string) => (v ? new Date(`${v}T09:00:00`).toISOString() : undefined);

function StatusSelect({ value, onChange, id }: { value: ApplicationStatus; onChange: (s: ApplicationStatus) => void; id?: string }) {
  return (
    <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value as ApplicationStatus)}>
      {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
    </select>
  );
}

export default function Tracker() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [view, setView] = useState<View>('board');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('');
  const [urlFilter, setUrlFilter] = useState<UrlFilter | null>(null);

  useEffect(() => {
    loadApplications()
      .then((list) => {
        setApps(list);
        setMode(storageMode());
        const params = new URLSearchParams(window.location.search);
        const want = params.get('open');
        if (want && list.some((a) => a.id === want)) setOpenId(want);
        const f: UrlFilter = {
          status: params.get('status')?.split(',').filter((x): x is ApplicationStatus => (STATUS_ORDER as string[]).includes(x)),
          filter: params.get('filter') ?? undefined,
          week: params.get('week') ?? undefined,
          source: params.get('source') ?? undefined,
        };
        if (f.status?.length || f.filter || f.week || f.source) {
          setUrlFilter(f);
          setView('table');
        }
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  const persist = useCallback(async (list: Application[]) => {
    setApps(list);
    try {
      await storeSet('applications', list);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const update = (id: string, fn: (a: Application) => Application) =>
    apps && persist(apps.map((a) => (a.id === id ? { ...fn(a), updatedAt: new Date().toISOString() } : a)));
  const setStatus = (id: string, s: ApplicationStatus) => update(id, (a) => withStatus(a, s));

  const remove = (id: string) => {
    const a = apps?.find((x) => x.id === id);
    if (a && confirm(`Delete "${a.title}" at ${a.company}? This cannot be undone.`)) {
      setOpenId(null);
      persist((apps ?? []).filter((x) => x.id !== id));
    }
  };

  const addManual = () => {
    const now = new Date().toISOString();
    const app: Application = {
      id: uid(), createdAt: now, updatedAt: now, company: 'New company', title: 'New role', status: 'saved', notes: '', jobText: '',
      source: 'Company site', history: [{ status: 'saved', at: now }],
    };
    persist([app, ...(apps ?? [])]);
    setOpenId(app.id);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(apps ?? [], null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `applications-${new Date().toISOString().slice(0, 10)}.json`;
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

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = urlFilter;
    const weekFrom = f?.week ? new Date(`${f.week}T00:00:00`).getTime() : 0;
    return (apps ?? []).filter((a) => {
      if (needle && !`${a.title} ${a.company} ${a.location ?? ''} ${a.notes}`.toLowerCase().includes(needle)) return false;
      if (!f) return true;
      if (f.status?.length && !f.status.includes(a.status)) return false;
      if (f.filter && PRESET[f.filter] && !PRESET[f.filter].test(a)) return false;
      if (f.week) {
        const t = a.appliedAt ? new Date(a.appliedAt).getTime() : NaN;
        if (!(t >= weekFrom && t < weekFrom + 7 * 864e5)) return false;
      }
      if (f.source && (a.source ?? 'Other').replace(/ (.*)$/, '') !== f.source) return false;
      return true;
    });
  }, [apps, q, urlFilter]);

  const open = apps?.find((a) => a.id === openId) ?? null;

  const onDrop = (s: ApplicationStatus, id?: string) => {
    const target = id || dragId;
    if (target) setStatus(target, s);
    setDragId(null);
    setOverCol(null);
  };

  const followUpDue = (a: Application) => a.status === 'applied' && a.followUpAt && new Date(a.followUpAt).getTime() <= Date.now();

  return (
    <main className="container" style={{ maxWidth: 1600 }}>
      <div className="page-head">
        <div>
          <h1 className="page-title">Applications</h1>
          <p className="page-sub">
            Drag cards between columns or open one to update it.{' '}
            {mode && <span>Stored in {mode === 'cloud' ? 'the cloud' : 'this browser (export a backup now and then)'}.</span>}
          </p>
        </div>
        <span className="spacer" />
        <div className="seg" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>Board</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Table</button>
        </div>
        <button type="button" className="btn primary" onClick={addManual}><Icon name="plus" /> Add application</button>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      <div className="toolbar">
        <label className="input-icon" style={{ display: 'block', flex: '1 1 260px' }}>
          <Icon name="search" />
          <input className="input" placeholder="Search role, company, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search applications" />
        </label>
        <button type="button" className="btn sm" onClick={exportJson} disabled={!apps?.length}><Icon name="download" size={14} /> Export</button>
        <label className="btn sm"><Icon name="upload" size={14} /> Import
          <input type="file" accept="application/json" hidden onChange={(e) => importJson(e.target.files?.[0])} />
        </label>
      </div>

      {urlFilter && (
        <div className="filter-bar" role="status">
          <span className="chip accent"><Icon name="filter" size={13} /> {describe(urlFilter)} · {filtered.length}</span>
          <button type="button" className="btn sm ghost" onClick={() => { setUrlFilter(null); window.history.replaceState(null, '', '/tracker'); }}>
            <Icon name="x" size={13} /> Clear filter
          </button>
        </div>
      )}

      {apps === null ? (
        <p className="muted">Loading…</p>
      ) : view === 'board' ? (
        <div className="board">
          {STATUS_ORDER.map((s) => {
            const items = filtered.filter((a) => a.status === s);
            return (
              <section
                key={s}
                className={`col${overCol === s ? ' drop-target' : ''}`}
                aria-label={STATUS_META[s].label}
                onDragOver={(e) => { e.preventDefault(); setOverCol(s); }}
                onDragLeave={() => setOverCol((c) => (c === s ? null : c))}
                onDrop={(e) => { e.preventDefault(); onDrop(s, e.dataTransfer.getData('text/plain')); }}
              >
                <div className="col-head">
                  <span className="status-dot" style={{ background: STATUS_META[s].color }} />
                  {STATUS_META[s].label}
                  <span className="col-count">{items.length}</span>
                </div>
                <div className="col-body">
                  {items.length === 0 && <p className="muted small" style={{ margin: 4 }}>Drop cards here</p>}
                  {items.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`app-card${dragId === a.id ? ' dragging' : ''}`}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; setDragId(a.id); }}
                      onDragEnd={() => { setDragId(null); setOverCol(null); }}
                      onClick={() => setOpenId(a.id)}
                    >
                      <div className="app-card-title">{a.title}</div>
                      <div className="app-card-co">{a.company}{a.location ? ` · ${a.location}` : ''}</div>
                      <div className="app-card-foot">
                        {a.priority === 'high' && <span className="chip warn"><Icon name="flag" size={11} /> High</span>}
                        {a.referral && <span className="chip ok">Referral</span>}
                        {followUpDue(a) && <span className="chip info">Follow up</span>}
                        {a.deadline && a.status === 'saved' && <span className="chip warn">Due {new Date(a.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
                        {a.atsScore != null && <span className="chip">ATS {a.atsScore}%</span>}
                        <span className="muted small" style={{ marginLeft: 'auto' }}>{daysAgo(a.updatedAt)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="card" style={{ padding: 0, overflowX: 'auto' }}>
          {filtered.length === 0 ? (
            <div className="empty" style={{ margin: 18 }}>No applications yet. Save jobs from Find jobs, or add one manually.</div>
          ) : (
            <table className="table">
              <thead><tr><th>Role</th><th>Status</th><th>Applied</th><th>Source</th><th>ATS</th><th>Updated</th></tr></thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id} onClick={() => setOpenId(a.id)} style={{ cursor: 'pointer' }}>
                    <td><b>{a.title}</b><div className="muted small">{a.company}{a.location ? ` · ${a.location}` : ''}</div></td>
                    <td><span className="row" style={{ gap: 7 }}><span className="status-dot" style={{ background: STATUS_META[a.status].color }} />{STATUS_META[a.status].label}</span></td>
                    <td className="muted">{a.appliedAt ? new Date(a.appliedAt).toLocaleDateString() : '-'}</td>
                    <td className="muted">{a.source ?? '-'}</td>
                    <td className="num">{a.atsScore != null ? `${a.atsScore}%` : '-'}</td>
                    <td className="muted small">{daysAgo(a.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {open && (
        <>
          <div className="drawer-backdrop" onClick={() => setOpenId(null)} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={`${open.title} at ${open.company}`}
            onKeyDown={(e) => e.key === 'Escape' && setOpenId(null)}>
            <div className="drawer-head">
              <div style={{ flex: 1, minWidth: 0 }}>
                <input className="input" style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }} defaultValue={open.title} key={`t${open.id}`}
                  onBlur={(e) => e.target.value !== open.title && update(open.id, (a) => ({ ...a, title: e.target.value }))} aria-label="Role" />
                <input className="input" defaultValue={open.company} key={`c${open.id}`}
                  onBlur={(e) => e.target.value !== open.company && update(open.id, (a) => ({ ...a, company: e.target.value }))} aria-label="Company" />
              </div>
              <button type="button" className="icon-btn" onClick={() => setOpenId(null)} aria-label="Close" autoFocus><Icon name="x" /></button>
            </div>
            <div className="drawer-body">
              <div className="form-grid">
                <div className="field"><label className="label" htmlFor="st">Status</label><StatusSelect id="st" value={open.status} onChange={(s) => setStatus(open.id, s)} /></div>
                <div className="field">
                  <label className="label" htmlFor="pr">Priority</label>
                  <select id="pr" className="select" value={open.priority ?? 'normal'} onChange={(e) => update(open.id, (a) => ({ ...a, priority: e.target.value as Application['priority'] }))}>
                    <option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option>
                  </select>
                </div>
                <div className="field"><label className="label" htmlFor="dl">Application deadline</label>
                  <input id="dl" type="date" className="input" value={toDateInput(open.deadline)} onChange={(e) => update(open.id, (a) => ({ ...a, deadline: fromDateInput(e.target.value) }))} /></div>
                <div className="field"><label className="label" htmlFor="fu">Follow up on</label>
                  <input id="fu" type="date" className="input" value={toDateInput(open.followUpAt)} onChange={(e) => update(open.id, (a) => ({ ...a, followUpAt: fromDateInput(e.target.value) }))} /></div>
                <div className="field"><label className="label" htmlFor="ap">Applied on</label>
                  <input id="ap" type="date" className="input" value={toDateInput(open.appliedAt)} onChange={(e) => update(open.id, (a) => ({ ...a, appliedAt: fromDateInput(e.target.value) }))} /></div>
                <div className="field"><label className="label" htmlFor="src">Source</label>
                  <input id="src" className="input" list="sources" defaultValue={open.source ?? ''} key={`s${open.id}`} placeholder="LinkedIn, referral…"
                    onBlur={(e) => update(open.id, (a) => ({ ...a, source: e.target.value || undefined }))} />
                  <datalist id="sources"><option value="Job feed" /><option value="LinkedIn" /><option value="Naukri" /><option value="Company site" /><option value="Referral" /><option value="Campus" /></datalist></div>
                <div className="field"><label className="label" htmlFor="loc">Location</label>
                  <input id="loc" className="input" defaultValue={open.location ?? ''} key={`l${open.id}`} onBlur={(e) => update(open.id, (a) => ({ ...a, location: e.target.value || undefined }))} /></div>
                <div className="field"><label className="label" htmlFor="sal">Salary / CTC</label>
                  <input id="sal" className="input" defaultValue={open.salary ?? ''} key={`m${open.id}`} placeholder="e.g. 12 LPA" onBlur={(e) => update(open.id, (a) => ({ ...a, salary: e.target.value || undefined }))} /></div>
              </div>
              <div className="field"><label className="label" htmlFor="url">Job post link</label>
                <input id="url" className="input" defaultValue={open.url ?? ''} key={`u${open.id}`} placeholder="https://…" onBlur={(e) => update(open.id, (a) => ({ ...a, url: e.target.value || undefined }))} /></div>

              <div>
                <span className="label">Recruiter / contact</span>
                <div className="form-grid">
                  <input className="input" placeholder="Name" defaultValue={open.contact?.name ?? ''} key={`cn${open.id}`} aria-label="Contact name"
                    onBlur={(e) => update(open.id, (a) => ({ ...a, contact: { ...a.contact, name: e.target.value || undefined } }))} />
                  <input className="input" placeholder="Email" type="email" defaultValue={open.contact?.email ?? ''} key={`ce${open.id}`} aria-label="Contact email"
                    onBlur={(e) => update(open.id, (a) => ({ ...a, contact: { ...a.contact, email: e.target.value || undefined } }))} />
                </div>
                <input className="input" style={{ marginTop: 8 }} placeholder="LinkedIn profile link" defaultValue={open.contact?.link ?? ''} key={`cl${open.id}`} aria-label="Contact LinkedIn"
                  onBlur={(e) => update(open.id, (a) => ({ ...a, contact: { ...a.contact, link: e.target.value || undefined } }))} />
              </div>

              <label className="switch"><input type="checkbox" checked={Boolean(open.referral)} onChange={(e) => update(open.id, (a) => ({ ...a, referral: e.target.checked }))} /> Applied through a referral</label>

              <div className="field"><label className="label" htmlFor="nt">Notes</label>
                <textarea id="nt" className="textarea" style={{ minHeight: 90 }} defaultValue={open.notes} key={`n${open.id}`} placeholder="Test date, interview rounds, questions asked…"
                  onBlur={(e) => e.target.value !== open.notes && update(open.id, (a) => ({ ...a, notes: e.target.value }))} /></div>

              <div>
                <span className="label">Timeline</span>
                <ul className="timeline">
                  <li>Added {new Date(open.createdAt).toLocaleDateString()}{open.source ? ` from ${open.source}` : ''}</li>
                  {(open.history ?? []).filter((h, i) => !(i === 0 && h.status === 'saved')).map((h, i) => (
                    <li key={i}>{STATUS_META[h.status].label} · {new Date(h.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</li>
                  ))}
                </ul>
              </div>

              {(open.verdict || open.atsScore != null) && (
                <div className="row">
                  {open.verdict && <span className={`chip ${open.verdict === 'apply' ? 'ok' : open.verdict === 'maybe' ? 'warn' : 'bad'}`}>Verdict: {open.verdict}</span>}
                  {open.atsScore != null && <span className="chip">ATS {open.atsScore}%</span>}
                  {open.resume && <span className="chip ok">Tailored resume saved</span>}
                  {open.coverLetter && <span className="chip ok">Cover letter saved</span>}
                </div>
              )}
            </div>
            <div className="drawer-foot">
              <button type="button" className="btn primary" onClick={() => openInStudio(open)}>
                <Icon name="wand" size={15} /> {open.resume ? 'Open resume' : 'Prepare resume'}
              </button>
              {['applied', 'oa', 'interview', 'offer'].includes(open.status) && (
                <a className="btn" href={`/pack?id=${open.id}`}><Icon name="flag" size={15} /> Prep pack{open.interviewAt ? ` · ${new Date(open.interviewAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}</a>
              )}
              {open.url && <a className="btn" href={open.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={15} /> Job post</a>}
              {open.status === 'saved' && <button type="button" className="btn" onClick={() => setStatus(open.id, 'applied')}><Icon name="check" size={15} /> Mark applied</button>}
              {open.status === 'saved' && <button type="button" className="btn ghost" onClick={() => setStatus(open.id, 'skipped')}>Not applying</button>}
              <span className="spacer" />
              <button type="button" className="btn ghost danger" onClick={() => remove(open.id)}><Icon name="trash" size={15} /> Delete</button>
            </div>
          </aside>
        </>
      )}
    </main>
  );
}
