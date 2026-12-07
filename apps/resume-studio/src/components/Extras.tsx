'use client';

import { useRef, useState } from 'react';
import { copyText, exportPdf, fileSafe, printElement } from '@/lib/client';
import type { InterviewPrep, JobAnalysis, Outreach, ResumeData, ValidationNote } from '@/lib/types';

interface Props {
  analysis: JobAnalysis;
  resume: ResumeData | null;
  cover: string;
  coverNotes: ValidationNote[];
  outreach: Outreach | null;
  interview: InterviewPrep | null;
  busy: string | null;
  onGenerate: (kind: 'cover' | 'outreach' | 'interview') => void;
  onCoverChange: (text: string) => void;
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn sm"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

export default function Extras(p: Props) {
  const [tab, setTab] = useState<'cover' | 'outreach' | 'interview'>('cover');
  const letterRef = useRef<HTMLDivElement>(null);
  const name = p.resume?.name ? p.resume.name.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()) : 'Arjun Rajawat';
  const generating = p.busy === tab;
  const letterName = `${fileSafe(name)}_Cover_Letter_${fileSafe(p.analysis.company || 'Company')}`;
  const [pdfBusy, setPdfBusy] = useState<'download' | 'view' | null>(null);
  const [pdfError, setPdfError] = useState('');
  const letterPdf = async (action: 'download' | 'view') => {
    setPdfBusy(action);
    setPdfError('');
    try {
      await exportPdf(letterRef.current, letterName, 'letter', action);
    } catch (e) {
      setPdfError((e as Error).message);
    } finally {
      setPdfBusy(null);
    }
  };

  return (
    <section className="card">
      <h2><span className="step-num">4</span> Cover letter, outreach and interview prep</h2>
      <div className="tabs">
        {(['cover', 'outreach', 'interview'] as const).map((t) => (
          <button key={t} type="button" className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {t === 'cover' ? 'Cover letter' : t === 'outreach' ? 'Recruiter messages' : 'Interview prep'}
          </button>
        ))}
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        <button type="button" className="btn primary" disabled={Boolean(p.busy)} onClick={() => p.onGenerate(tab)}>
          {generating && <span className="spinner" />}
          {(tab === 'cover' && p.cover) || (tab === 'outreach' && p.outreach) || (tab === 'interview' && p.interview) ? 'Regenerate' : 'Generate'}
        </button>
        <span className="muted small">Written only from your real projects and experience.</span>
      </div>

      {tab === 'cover' && p.cover && (
        <div className="stack">
          {p.coverNotes.map((n, i) => <div key={i} className={`alert ${n.level}`}>{n.message}</div>)}
          <textarea className="textarea" style={{ minHeight: 320 }} value={p.cover} onChange={(e) => p.onCoverChange(e.target.value)} />
          {pdfError && <div className="alert error">{pdfError}</div>}
          <div className="row">
            <button type="button" className="btn" disabled={Boolean(pdfBusy)} onClick={() => letterPdf('download')}>
              {pdfBusy === 'download' && <span className="spinner" />} Download PDF
            </button>
            <button type="button" className="btn" disabled={Boolean(pdfBusy)} onClick={() => letterPdf('view')}>
              {pdfBusy === 'view' && <span className="spinner" />} View PDF
            </button>
            <CopyBtn text={p.cover} />
            <button type="button" className="btn sm ghost" onClick={() => printElement(letterRef.current, letterName)}>Print</button>
          </div>
          {/* Hidden source for the PDF */}
          <div style={{ position: 'absolute', left: -10000, top: 0 }} aria-hidden="true">
            <div ref={letterRef} className="paper letter">
              <div className="l-head">
                <div className="l-name">{name}</div>
                <div>{p.resume ? `${p.resume.contactLine1} | ${p.resume.contactLine2}` : ''}</div>
              </div>
              {p.cover.split(/\n{2,}/).map((para, i) => <p key={i}>{para.trim()}</p>)}
            </div>
          </div>
        </div>
      )}

      {tab === 'outreach' && p.outreach && (
        <div className="stack">
          <div>
            <div className="row"><span className="label" style={{ margin: 0 }}>LinkedIn connection note</span><span className="spacer" />
              <span className={`small ${p.outreach.linkedinNote.length > 300 ? 'muted' : 'muted'}`}>{p.outreach.linkedinNote.length}/300</span>
              <CopyBtn text={p.outreach.linkedinNote} /></div>
            <div className="card" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{p.outreach.linkedinNote}</div>
          </div>
          <div>
            <div className="row"><span className="label" style={{ margin: 0 }}>Email to recruiter</span><span className="spacer" />
              <CopyBtn text={`Subject: ${p.outreach.emailSubject}\n\n${p.outreach.emailBody}`} /></div>
            <div className="card" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>
              <b>Subject: {p.outreach.emailSubject}</b>{'\n\n'}{p.outreach.emailBody}
            </div>
          </div>
          <div>
            <div className="row"><span className="label" style={{ margin: 0 }}>Referral request</span><span className="spacer" />
              <CopyBtn text={p.outreach.referralAsk} /></div>
            <div className="card" style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{p.outreach.referralAsk}</div>
          </div>
        </div>
      )}

      {tab === 'interview' && p.interview && (
        <div className="stack">
          {p.interview.focusAreas?.length > 0 && (
            <div>
              <span className="label">Revise before the interview</span>
              {p.interview.focusAreas.map((f) => <span key={f} className="chip">{f}</span>)}
            </div>
          )}
          <div>
            <h3 style={{ margin: '6px 0' }}>Technical questions</h3>
            <ol style={{ paddingLeft: 20, margin: 0 }}>
              {p.interview.technical.map((q, i) => (
                <li key={i} style={{ marginBottom: 10 }}>
                  <b>{q.question}</b>
                  <div className="muted">{q.tip}</div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h3 style={{ margin: '6px 0' }}>Behavioral questions (STAR answers)</h3>
            {p.interview.behavioral.map((q, i) => (
              <details key={i} className="card" style={{ margin: '0 0 8px', padding: 12 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{q.question}</summary>
                <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{q.answer}</p>
              </details>
            ))}
          </div>
          {p.interview.questionsToAsk?.length > 0 && (
            <div>
              <h3 style={{ margin: '6px 0' }}>Questions to ask them</h3>
              <ul style={{ paddingLeft: 20, margin: 0 }}>{p.interview.questionsToAsk.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
