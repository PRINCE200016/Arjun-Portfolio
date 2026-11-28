'use client';

import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ResumeData, ResumeBullet } from '@/lib/types';

const A4_HEIGHT = 1123; // px at 96 dpi
const MIN_SCALE = 0.88;

interface Props {
  resume: ResumeData;
  editable?: boolean;
  onChange?: (r: ResumeData) => void;
  onFitChange?: (fits: boolean) => void;
  /** Called when the page is still too tall at the smallest allowed text size */
  onTooLong?: () => void;
}

/** Inline-editable text. Commits on blur. */
function E({ value, editable, onCommit, as: Tag = 'span', className }: {
  value: string; editable?: boolean; onCommit?: (v: string) => void; as?: 'span' | 'p' | 'div'; className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  // The DOM owns the text (so typing is never overwritten mid-edit); we only sync when the value changes.
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerText !== value) ref.current.innerText = value;
  }, [value]);
  return (
    <Tag
      ref={ref as never}
      className={className}
      contentEditable={editable || undefined}
      suppressContentEditableWarning
      spellCheck={editable}
      onBlur={(e) => {
        const v = (e.currentTarget as HTMLElement).innerText.replace(/\s+/g, ' ').trim();
        if (v !== value) onCommit?.(v);
      }}
    />
  );
}

const ResumeView = forwardRef<HTMLDivElement, Props>(function ResumeView({ resume, editable, onChange, onFitChange, onTooLong }, outerRef) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [overflow, setOverflow] = useState(false);

  // Re-fit whenever the content changes: start at full size, shrink in small steps.
  const signature = JSON.stringify(resume);
  useEffect(() => setScale(1), [signature]);
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const tooTall = el.scrollHeight > A4_HEIGHT + 1;
    if (tooTall && scale > MIN_SCALE) {
      setScale((s) => Math.max(MIN_SCALE, +(s - 0.02).toFixed(2)));
      return;
    }
    setOverflow(tooTall);
    onFitChange?.(!tooTall);
    if (tooTall) onTooLong?.();
  }, [scale, signature, onFitChange, onTooLong]);

  const set = (fn: (r: ResumeData) => void) => {
    const copy = structuredClone(resume);
    fn(copy);
    onChange?.(copy);
  };

  const bullets = (list: ResumeBullet[], update: (fn: (l: ResumeBullet[]) => void) => void) => (
    <ul>
      {list.map((b, i) => (
        <li key={i} className={b.restored ? 'restored' : undefined} title={b.restored ? 'Original fact restored by the fact-checker' : undefined}>
          <E value={b.text} editable={editable} onCommit={(v) => update((l) => { l[i] = { ...l[i], text: v }; })} />
          {editable && (
            <button type="button" className="r-x" title="Remove line" onClick={() => update((l) => { l.splice(i, 1); })}>✕</button>
          )}
        </li>
      ))}
    </ul>
  );

  const sections: Record<ResumeData['sectionOrder'][number], React.ReactNode> = {
    education: (
      <section key="education">
        <h2>Education</h2>
        <div className="r-row">
          <E className="r-left" value={resume.education.line} editable={editable} onCommit={(v) => set((r) => { r.education.line = v; })} />
          <span className="r-right">{resume.education.year}</span>
        </div>
        <E as="p" value={resume.education.coursework} editable={editable} onCommit={(v) => set((r) => { r.education.coursework = v; })} />
      </section>
    ),
    experience: resume.experience.length ? (
      <section key="experience">
        <h2>Experience</h2>
        {resume.experience.map((e, ei) => (
          <div className="r-entry" key={e.id}>
            <div className="r-row"><span className="r-left">{e.company}</span><span className="r-right">{e.dates}</span></div>
            <div className="r-sub"><span>{e.role}</span><span>{e.location}</span></div>
            {bullets(e.bullets, (fn) => set((r) => fn(r.experience[ei].bullets)))}
          </div>
        ))}
      </section>
    ) : null,
    projects: resume.projects.length ? (
      <section key="projects">
        <h2>Projects</h2>
        {resume.projects.map((p, pi) => (
          <div className="r-entry" key={p.id}>
            {editable && (
              <div className="r-tools">
                <button type="button" className="r-x" title="Move up" disabled={pi === 0}
                  onClick={() => set((r) => { [r.projects[pi - 1], r.projects[pi]] = [r.projects[pi], r.projects[pi - 1]]; })}>↑</button>
                <button type="button" className="r-x" title="Remove project" onClick={() => set((r) => { r.projects.splice(pi, 1); })}>✕</button>
              </div>
            )}
            <div className="r-row">
              <span className="r-left">
                <E value={p.name} editable={editable} onCommit={(v) => set((r) => { r.projects[pi].name = v; })} />
                {' - '}
                <E value={p.tagline} editable={editable} onCommit={(v) => set((r) => { r.projects[pi].tagline = v; })} />
              </span>
              {p.link && <span className="r-right">{p.link}</span>}
            </div>
            <E className="r-tech" as="div" value={p.tech.join(', ')} editable={editable}
              onCommit={(v) => set((r) => { r.projects[pi].tech = v.split(',').map((x) => x.trim()).filter(Boolean); })} />
            {bullets(p.bullets, (fn) => set((r) => fn(r.projects[pi].bullets)))}
          </div>
        ))}
      </section>
    ) : null,
    skills: (
      <section key="skills" className="r-skills">
        <h2>Technical Skills</h2>
        {resume.skills.map((s, si) => (
          <p key={si}>
            <b><E value={s.category} editable={editable} onCommit={(v) => set((r) => { r.skills[si].category = v; })} />:</b>{' '}
            <E value={s.items.join(', ')} editable={editable}
              onCommit={(v) => set((r) => { r.skills[si].items = v.split(',').map((x) => x.trim()).filter(Boolean); })} />
          </p>
        ))}
      </section>
    ),
    achievements: resume.achievements.length ? (
      <section key="achievements">
        <h2>Achievements and Certifications</h2>
        <ul>
          {resume.achievements.map((a, ai) => (
            <li key={ai}>
              <E value={a} editable={editable} onCommit={(v) => set((r) => { r.achievements[ai] = v; })} />
              {editable && <button type="button" className="r-x" onClick={() => set((r) => { r.achievements.splice(ai, 1); })}>✕</button>}
            </li>
          ))}
        </ul>
      </section>
    ) : null,
  };

  return (
    <div
      ref={(node) => {
        pageRef.current = node;
        if (typeof outerRef === 'function') outerRef(node);
        else if (outerRef) outerRef.current = node;
      }}
      className={`paper${overflow ? ' overflow' : ''}`}
      style={{ ['--s' as string]: scale }}
    >
      <header>
        <h1>{resume.name}</h1>
        <E className="r-title" as="div" value={resume.headline} editable={editable} onCommit={(v) => set((r) => { r.headline = v; })} />
        <div className="r-contact">
          {resume.contactLine1}
          <br />
          {resume.contactLine2}
        </div>
      </header>
      {resume.summary && (
        <section>
          <h2>Summary</h2>
          <E as="p" value={resume.summary} editable={editable} onCommit={(v) => set((r) => { r.summary = v; })} />
        </section>
      )}
      {resume.sectionOrder.map((k) => sections[k])}
    </div>
  );
});

export default ResumeView;
