'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ResumeView from '@/components/ResumeView';
import FitToWidth from '@/components/FitToWidth';
import Extras from '@/components/Extras';
import {
  api, clearDraft, exportPdf, fileSafe, loadApplications, loadDraft, loadJobState, loadOverrides, printElement, saveApplication, saveDraft,
  saveJobState, storeSet, uid, withStatus, type JobMeta,
} from '@/lib/client';
import type {
  Application, AtsReport, FitReport, InterviewPrep, JobAnalysis, Outreach, ProfileOverrides, ResumeData, ValidationNote,
} from '@/lib/types';

type Mode = 'url' | 'text' | 'file';
type Busy = 'extract' | 'analyze' | 'tailor' | 'cover' | 'outreach' | 'interview' | 'save' | null;

interface Draft {
  appId?: string;
  /** Set by the job feed / tracker: analyze the job as soon as the Studio opens */
  autoAnalyze?: boolean;
  /** Details of a feed posting, used when it is first saved to the tracker */
  jobMeta?: JobMeta;
  url: string;
  jobText: string;
  source?: string;
  analysis: JobAnalysis | null;
  fit: FitReport | null;
  resume: ResumeData | null;
  ats: AtsReport | null;
  notes: ValidationNote[];
  cover: string;
  coverNotes: ValidationNote[];
  outreach: Outreach | null;
  interview: InterviewPrep | null;
}

const EMPTY: Draft = {
  url: '', jobText: '', analysis: null, fit: null, resume: null, ats: null, notes: [],
  cover: '', coverNotes: [], outreach: null, interview: null,
};

const VERDICT_LABEL = { apply: 'APPLY', maybe: 'MAYBE', skip: 'SKIP' } as const;

export default function Studio() {
  const [d, setD] = useState<Draft>(EMPTY);
  const [mode, setMode] = useState<Mode>('url');
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');
  const [needsManual, setNeedsManual] = useState(false);
  const [saved, setSaved] = useState('');
  const [fits, setFits] = useState(true);
  const [overrides, setOverrides] = useState<ProfileOverrides>({});
  const [status, setStatus] = useState<{ ai: boolean; cloud: boolean } | null>(null);
  const resumeRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    const draft = loadDraft<Draft>();
    if (draft) {
      setD({ ...EMPTY, ...draft, autoAnalyze: undefined });
      if (draft.autoAnalyze && draft.jobText && !draft.analysis) {
        setMode('text');
        void analyze(draft.jobText);
      }
    }
    loaded.current = true;
    loadOverrides().then(setOverrides).catch(() => {});
    api<{ aiConfigured: boolean; cloudStore: boolean }>('/api/profile')
      .then((r) => setStatus({ ai: r.aiConfigured, cloud: r.cloudStore }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (loaded.current) saveDraft(d);
  }, [d]);

  const patch = (p: Partial<Draft>) => setD((prev) => ({ ...prev, ...p }));

  const run = async <T,>(what: Busy, fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(what);
    setError('');
    try {
      return await fn();
    } catch (e) {
      setError((e as Error).message);
      return undefined;
    } finally {
      setBusy(null);
    }
  };

  // ─── Step 1 + 2: read the job and analyze it ───
  const analyze = async (jobText: string) => {
    const r = await run('analyze', () =>
      api<{ analysis: JobAnalysis; fit: FitReport }>('/api/job/analyze', { jobText, overrides })
    );
    if (r) patch({ analysis: r.analysis, fit: r.fit, resume: null, ats: null, notes: [], cover: '', coverNotes: [], outreach: null, interview: null });
  };

  const readJob = async () => {
    setNeedsManual(false);
    const form = new FormData();
    if (mode === 'url') form.set('url', d.url);
    if (mode === 'text') form.set('text', d.jobText);
    if (mode === 'file' && file) form.set('file', file);
    setBusy('extract');
    setError('');
    try {
      const r = await api<{ jobText: string; source: string }>('/api/job/extract', form);
      patch({ jobText: r.jobText, source: r.source, appId: undefined });
      setBusy(null);
      await analyze(r.jobText);
    } catch (e) {
      const data = (e as { data?: { needsManual?: boolean } }).data;
      if (data?.needsManual) {
        setNeedsManual(true);
        setMode('text');
      }
      setError((e as Error).message);
      setBusy(null);
    }
  };

  // ─── Step 3: resume ───
  const tailor = async () => {
    if (!d.analysis) return;
    const r = await run('tailor', () =>
      api<{ resume: ResumeData; notes: ValidationNote[]; ats: AtsReport }>('/api/resume', { jobText: d.jobText, analysis: d.analysis, overrides })
    );
    if (r) {
      trimmed.current = 0;
      patch({ resume: r.resume, notes: r.notes, ats: r.ats });
    }
  };

  // Re-score after manual edits (debounced)
  const recheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onResumeChange = (resume: ResumeData) => {
    patch({ resume });
    if (recheckTimer.current) clearTimeout(recheckTimer.current);
    recheckTimer.current = setTimeout(async () => {
      if (!d.analysis) return;
      try {
        const r = await api<{ ats: AtsReport; notes: ValidationNote[] }>('/api/ats', { resume, analysis: d.analysis, overrides });
        patch({ ats: r.ats, notes: r.notes });
      } catch {
        /* keep the previous score */
      }
    }, 700);
  };

  // Still too long at the smallest text size: drop the least important line and try again.
  const trimmed = useRef(0);
  const onTooLong = useCallback(() => {
    if (trimmed.current >= 15) return;
    setD((prev) => {
      if (!prev.resume) return prev;
      const r = structuredClone(prev.resume);
      const byLength = [...r.projects].reverse().sort((a, b) => b.bullets.length - a.bullets.length);
      const target = byLength.find((p) => p.bullets.length > 2);
      if (target) target.bullets.pop();
      else if (r.projects.length > 2) r.projects.pop();
      else if (r.experience[0] && r.experience[0].bullets.length > 2) r.experience[0].bullets.pop();
      else if (r.skills.length > 4) r.skills.pop();
      else return prev;
      trimmed.current += 1;
      const note = { level: 'info' as const, message: `Removed ${trimmed.current} line(s) so the resume fits on one page. Regenerate or edit to change which ones.` };
      return { ...prev, resume: r, notes: [...prev.notes.filter((n) => !n.message.startsWith('Removed ')), note] };
    });
  }, []);

  const pdfName = () => `Arjun_Rajawat_Resume_${fileSafe(d.analysis?.company || 'Company')}`;
  const [pdfBusy, setPdfBusy] = useState<'download' | 'view' | null>(null);
  const pdf = async (action: 'download' | 'view') => {
    if (!d.resume) return;
    setPdfBusy(action);
    setError('');
    try {
      await exportPdf(resumeRef.current, pdfName(), 'resume', action);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPdfBusy(null);
    }
  };
  const print = () => d.resume && printElement(resumeRef.current, pdfName());

  // ─── Step 4: extras ───
  const extras = async (kind: 'cover' | 'outreach' | 'interview') => {
    if (!d.analysis) return;
    const r = await run(kind, () =>
      api<{ text?: string; notes?: ValidationNote[]; outreach?: Outreach; interview?: InterviewPrep }>('/api/extras', {
        kind, jobText: d.jobText, analysis: d.analysis, overrides,
      })
    );
    if (!r) return;
    if (kind === 'cover') patch({ cover: r.text ?? '', coverNotes: r.notes ?? [] });
    if (kind === 'outreach' && r.outreach) patch({ outreach: r.outreach });
    if (kind === 'interview' && r.interview) patch({ interview: r.interview });
  };

  // ─── Save to tracker ───
  const save = async () => {
    if (!d.analysis) return;
    const now = new Date().toISOString();
    const id = d.appId ?? uid();
    const app: Application = {
      id,
      createdAt: now,
      updatedAt: now,
      company: d.analysis.company || 'Unknown company',
      title: d.analysis.title || 'Role',
      url: d.url || undefined,
      status: 'saved',
      notes: '',
      verdict: d.fit?.verdict,
      atsScore: d.ats?.score,
      jobText: d.jobText,
      analysis: d.analysis,
      fit: d.fit ?? undefined,
      resume: d.resume ?? undefined,
      coverLetter: d.cover || undefined,
      outreach: d.outreach ?? undefined,
      interview: d.interview ?? undefined,
    };
    const r = await run('save', async () => {
      const list = await loadApplications();
      const prev = list.find((a) => a.id === id);
      return saveApplication(
        prev
          ? { ...prev, ...app, createdAt: prev.createdAt, status: prev.status, notes: prev.notes, url: app.url ?? prev.url, history: prev.history }
          : { ...app, ...(d.jobMeta ?? {}), source: d.jobMeta?.source ?? 'Resume Studio', history: [{ status: 'saved', at: now }] }
      );
    });
    if (r) {
      patch({ appId: id });
      setSaved('Saved to tracker.');
      setTimeout(() => setSaved(''), 2500);
    }
  };

  // "Not applying": hide it from the job feed and, if it is tracked, move it to Not applying.
  const [declined, setDeclined] = useState(false);
  const decline = async () => {
    await run('save', async () => {
      if (d.jobMeta?.jobId) {
        const st = await loadJobState();
        if (!st.dismissed.includes(d.jobMeta.jobId)) await saveJobState({ dismissed: [...st.dismissed, d.jobMeta.jobId] });
      }
      if (d.appId) {
        const list = await loadApplications();
        await storeSet('applications', list.map((a) => (a.id === d.appId ? withStatus(a, 'skipped') : a)));
      }
    });
    setDeclined(true);
  };

  const reset = () => {
    clearDraft();
    setD(EMPTY);
    setFile(null);
    setError('');
    setNeedsManual(false);
  };

  const onFile = useCallback((f: File | undefined | null) => {
    if (!f) return;
    setFile(f);
    setMode('file');
  }, []);

  // Paste a screenshot anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (item) onFile(item.getAsFile());
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onFile]);

  const canRead =
    (mode === 'url' && /^https?:\/\//.test(d.url.trim())) || (mode === 'text' && d.jobText.trim().length > 80) || (mode === 'file' && file);
  const scoreClass = (s: number) => (s >= 75 ? 'good' : s >= 50 ? 'mid' : 'low');

  return (
    <main className="container">
      <div className="row" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title">Tailor a resume to a job</h1>
          <p className="page-sub" style={{ margin: 0 }}>Paste a job link, the description, a screenshot or a PDF. Every line comes from your real profile.</p>
        </div>
        <span className="spacer" />
        {d.analysis && <button type="button" className="btn ghost" onClick={reset}>New job</button>}
      </div>

      {status && !status.ai && <div className="alert warn">GEMINI_API_KEY is not set on the server, so AI features will not work.</div>}
      {error && <div className="alert error">{error}</div>}

      {/* ─── Step 1: input ─── */}
      <section className="card">
        <h2><span className="step-num">1</span> Job</h2>
        <div className="tabs">
          {(['url', 'text', 'file'] as const).map((m) => (
            <button key={m} type="button" className={`tab${mode === m ? ' active' : ''}`} onClick={() => setMode(m)}>
              {m === 'url' ? 'Job link' : m === 'text' ? 'Paste description' : 'Screenshot / PDF'}
            </button>
          ))}
        </div>

        {mode === 'url' && (
          <input
            className="input"
            placeholder="https://… (Workday, Greenhouse, Lever, LinkedIn, company careers page)"
            value={d.url}
            onChange={(e) => patch({ url: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && canRead && !busy && readJob()}
          />
        )}
        {mode === 'text' && (
          <>
            {needsManual && <div className="alert info">Copy the job description from the page (Ctrl+A, Ctrl+C) and paste it here, or upload a screenshot.</div>}
            <textarea
              className="textarea"
              placeholder="Paste the full job description here…"
              value={d.jobText}
              onChange={(e) => patch({ jobText: e.target.value })}
            />
          </>
        )}
        {mode === 'file' && (
          <label
            className={`drop${over ? ' over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files?.[0]); }}
          >
            <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            {file ? (
              <span><b>{file.name}</b> ({Math.round(file.size / 1024)} KB) · click to change</span>
            ) : (
              <span>Drop a screenshot or PDF here, click to choose, or press <b>Ctrl+V</b> to paste a screenshot.</span>
            )}
          </label>
        )}

        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn primary" disabled={!canRead || Boolean(busy)} onClick={readJob}>
            {(busy === 'extract' || busy === 'analyze') && <span className="spinner" />}
            {busy === 'extract' ? 'Reading job…' : busy === 'analyze' ? 'Analyzing…' : 'Analyze job'}
          </button>
          {d.jobText && mode !== 'text' && d.source && <span className="muted small">Read from: {d.source}</span>}
        </div>

        {d.jobText && d.analysis && (
          <details style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>Job description used ({d.jobText.length.toLocaleString()} characters) · edit and re-analyze</summary>
            <textarea className="textarea" style={{ marginTop: 8 }} value={d.jobText} onChange={(e) => patch({ jobText: e.target.value })} />
            <button type="button" className="btn sm" style={{ marginTop: 8 }} disabled={Boolean(busy)} onClick={() => analyze(d.jobText)}>Re-analyze</button>
          </details>
        )}
      </section>

      {/* ─── Step 2: should I apply? ─── */}
      {d.analysis && d.fit && (
        <section className="card">
          <h2><span className="step-num">2</span> Should you apply?</h2>
          <div className="verdict">
            <div className={`verdict-badge ${d.fit.verdict}`}>{VERDICT_LABEL[d.fit.verdict]}</div>
            <div>
              <div style={{ fontWeight: 600 }}>{d.analysis.title || 'Role'}{d.analysis.company ? ` · ${d.analysis.company}` : ''}</div>
              <div>{d.fit.headline}</div>
            </div>
          </div>
          <ul className="checks">
            {d.fit.checks.map((c) => (
              <li key={c.label}><span className={`dot ${c.status}`} /><span><b>{c.label}:</b> {c.detail}</span></li>
            ))}
          </ul>
          <div className="cols-3">
            <div><h3>Why you fit</h3><ul>{d.fit.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>
            <div><h3>Gaps</h3>{d.fit.gaps.length ? <ul>{d.fit.gaps.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted">No major gaps.</p>}</div>
            <div><h3>Tips</h3><ul>{d.fit.tips.map((s) => <li key={s}>{s}</li>)}</ul></div>
          </div>
          {d.analysis.keywords.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <span className="label">Keywords recruiters will search for</span>
              {d.analysis.keywords.map((k) => <span key={k} className="chip">{k}</span>)}
            </div>
          )}
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" className="btn primary" disabled={Boolean(busy)} onClick={tailor}>
              {busy === 'tailor' && <span className="spinner" />}
              {d.resume ? 'Regenerate resume' : 'Generate tailored resume'}
            </button>
            {busy === 'tailor' && <span className="muted small">Selecting and rewriting your facts for this job…</span>}
            <span className="spacer" />
            {declined ? (
              <span className="chip">Marked as not applying{d.jobMeta?.jobId ? ' and hidden from the feed' : ''}</span>
            ) : (
              <button type="button" className="btn ghost" disabled={Boolean(busy)} onClick={decline}>Not applying</button>
            )}
          </div>
        </section>
      )}

      {/* ─── Step 3: resume ─── */}
      {d.resume && d.analysis && (
        <section className="card">
          <h2><span className="step-num">3</span> Your tailored resume</h2>
          <div className="grid-2">
            <div>
              <p className="muted small" style={{ marginTop: 0 }}>
                Click any text to edit it. Hover a line to remove it. The page shrinks text slightly to stay on one A4 page.
              </p>
              <div className="paper-wrap">
                <FitToWidth>
                  <ResumeView ref={resumeRef} resume={d.resume} editable onChange={onResumeChange} onFitChange={setFits} onTooLong={onTooLong} />
                </FitToWidth>
              </div>
            </div>
            <aside className="stack studio-actions">
              <div className="card" style={{ margin: 0 }}>
                <div className="row">
                  <button type="button" className="btn primary" onClick={() => pdf('download')} disabled={Boolean(pdfBusy)}>
                    {pdfBusy === 'download' ? <span className="spinner" /> : null} Download PDF
                  </button>
                  <button type="button" className="btn" onClick={() => pdf('view')} disabled={Boolean(pdfBusy)}>
                    {pdfBusy === 'view' ? <span className="spinner" /> : null} View PDF
                  </button>
                  <button type="button" className="btn" disabled={Boolean(busy)} onClick={save}>
                    {busy === 'save' && <span className="spinner" />} {d.appId ? 'Update tracker' : 'Save to tracker'}
                  </button>
                </div>
                {saved && <div className="alert info">{saved}</div>}
                {!fits && <div className="alert warn">Still longer than one page. Remove a line or two (red outline).</div>}
                <p className="muted small" style={{ marginBottom: 0 }}>
                  A one-page A4 PDF with selectable text, ready for ATS. Prefer printing?{' '}
                  <button type="button" className="btn sm ghost" style={{ padding: '0 4px', minHeight: 0 }} onClick={print}>Print instead</button>
                </p>
              </div>
              {d.ats && (
                <div className="card" style={{ margin: 0 }}>
                  <span className="label">ATS keyword match</span>
                  <div className={`score ${scoreClass(d.ats.score)}`}>{d.ats.score}%</div>
                  <div className="bar"><div style={{ width: `${d.ats.score}%` }} /></div>
                  {d.ats.matched.length > 0 && (
                    <div><span className="label">On your resume</span>{d.ats.matched.map((k) => <span key={k} className="chip ok">{k}</span>)}</div>
                  )}
                  {d.ats.missingInProfile.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <span className="label">You have these, add them if they fit</span>
                      {d.ats.missingInProfile.map((k) => <span key={k} className="chip warn">{k}</span>)}
                    </div>
                  )}
                  {d.ats.missingNotInProfile.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <span className="label">Not in your profile (do not add unless true)</span>
                      {d.ats.missingNotInProfile.map((k) => <span key={k} className="chip bad">{k}</span>)}
                    </div>
                  )}
                </div>
              )}
              {d.notes.length > 0 && (
                <div className="card" style={{ margin: 0 }}>
                  <span className="label">Fact-check</span>
                  {d.notes.map((n, i) => <div key={i} className={`alert ${n.level}`}>{n.message}</div>)}
                </div>
              )}
            </aside>
          </div>
        </section>
      )}

      {/* ─── Step 4: extras ─── */}
      {d.analysis && (
        <Extras
          analysis={d.analysis}
          resume={d.resume}
          cover={d.cover}
          coverNotes={d.coverNotes}
          outreach={d.outreach}
          interview={d.interview}
          busy={busy}
          onGenerate={extras}
          onCoverChange={(cover) => patch({ cover })}
        />
      )}
    </main>
  );
}
