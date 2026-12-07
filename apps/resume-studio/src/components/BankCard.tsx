'use client';

import { useState } from 'react';
import Icon from './Icon';
import { cardStatus, type BankQuestion, type CardState } from '@/lib/bank';

const LEVEL_CHIP = { easy: 'ok', medium: 'warn', hard: 'bad' } as const;
const STATUS_CHIP = { new: '', learning: 'info', known: 'ok', weak: 'bad' } as const;
const STATUS_LABEL = { new: 'New', learning: 'Learning', known: 'Known', weak: 'Weak' } as const;

/** Plain text of a question (the book stores small bits of HTML). */
export const plainQ = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();

/** "(LeetCode 1: Two Sum)" → "Two Sum" */
export const problemName = (q: BankQuestion) => {
  const t = plainQ(q.q);
  return t.match(/\((?:LeetCode \d+|Classic, GFG): ([^)]+)\)/)?.[1] ?? t;
};

export function QuestionHead({ q, card, sectionTitle }: { q: BankQuestion; card?: CardState; sectionTitle?: string }) {
  const st = cardStatus(card);
  return (
    <div className="bq-head">
      <div className="row" style={{ gap: 6 }}>
        <span className="chip">{q.id}</span>
        <span className={`chip ${LEVEL_CHIP[q.lvl]}`}>{q.lvl[0].toUpperCase() + q.lvl.slice(1)}</span>
        {card && <span className={`chip ${STATUS_CHIP[st]}`}>{STATUS_LABEL[st]}</span>}
        {card && <span className="chip" title="Times you revealed the answer and hid it again, or rated yourself">Revised {card.revisions ?? 0}×</span>}
        <span className="small muted bq-where">{sectionTitle ? `${sectionTitle} · ` : ''}{q.sub}</span>
      </div>
      <div className="bq-q" dangerouslySetInnerHTML={{ __html: q.q }} />
    </div>
  );
}

/** The answer parts from the book: explanation, interview answer, code, diagram, follow-up. */
export function QuestionAnswer({ q }: { q: BankQuestion }) {
  return (
    <div className="bq-answer">
      {q.samjho && <div className="bq-blk samjho"><b>Explanation:</b> <span dangerouslySetInnerHTML={{ __html: q.samjho }} /></div>}
      {q.bolo && <div className="bq-blk bolo"><b>Interview answer:</b><div dangerouslySetInnerHTML={{ __html: q.bolo }} /></div>}
      {q.diagram && <pre className="bq-pre diagram">{q.diagram}</pre>}
      {q.code && <pre className="bq-pre">{q.code}</pre>}
      {q.trap && <div className="bq-blk trap"><b>Follow-up / common mistake:</b> <span dangerouslySetInnerHTML={{ __html: q.trap }} /></div>}
      {q.practice && (
        <a className="btn sm" href={q.practice.url} target="_blank" rel="noopener noreferrer">
          <Icon name="external" size={14} /> Practice on {q.practice.label}
        </a>
      )}
    </div>
  );
}

export function ReviewButtons({ onKnew, onRevise, compact }: { onKnew: () => void; onRevise: () => void; compact?: boolean }) {
  return (
    <div className="row bq-review">
      <button type="button" className={`btn ${compact ? 'sm ' : ''}ok-btn`} onClick={onKnew}><Icon name="check" size={15} /> I know this</button>
      <button type="button" className={`btn ${compact ? 'sm ' : ''}warn-btn`} onClick={onRevise}><Icon name="refresh" size={15} /> Needs revision</button>
    </div>
  );
}

/**
 * Answer area with hide/unhide:
 * - new question: answer is open to read once; "Mark as read" marks it read and hides it;
 * - after that the answer stays hidden; revealing it and hiding it again counts as one revision;
 * - "I know this" / "Needs revision" also count as a revision and set his confidence.
 */
export function AnswerPanel({ q, card, onRead, onHide, onRate }: {
  q: BankQuestion;
  card?: CardState;
  onRead: () => void;
  onHide: () => void;
  onRate: (knew: boolean) => void;
}) {
  const [shown, setShown] = useState(false);
  if (!card) {
    return (
      <>
        <QuestionAnswer q={q} />
        <div className="row bq-review">
          <button type="button" className="btn primary" onClick={onRead}><Icon name="check" size={15} /> Mark as read</button>
          <span className="help">The answer will be hidden and the question added to your revision.</span>
        </div>
      </>
    );
  }
  if (!shown) {
    return (
      <div className="row bq-review">
        <button type="button" className="btn" onClick={() => setShown(true)}><Icon name="eye" size={15} /> Show answer</button>
        <span className="help">Recall the answer first, then reveal it.</span>
      </div>
    );
  }
  return (
    <>
      <QuestionAnswer q={q} />
      <div className="row bq-review">
        <button type="button" className="btn" onClick={() => { onHide(); setShown(false); }}><Icon name="x" size={15} /> Hide (+1 revision)</button>
        <button type="button" className="btn ok-btn" onClick={() => { onRate(true); setShown(false); }}><Icon name="check" size={15} /> I know this</button>
        <button type="button" className="btn warn-btn" onClick={() => { onRate(false); setShown(false); }}><Icon name="refresh" size={15} /> Needs revision</button>
      </div>
    </>
  );
}
