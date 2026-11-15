'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, FileText, Github, Linkedin } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { useLenis } from '@/components/ui/LenisProvider';
import { personalInfo } from '@/data/portfolioData';
import ResumeViewer from '@/components/ResumeViewer';

const EASE = [0.16, 1, 0.3, 1] as const;

export default function HomeStation() {
  const { t } = useI18n();
  const { lenis } = useLenis();
  const [resumeOpen, setResumeOpen] = useState(false);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.1 });
    else el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pb-16 pt-24 text-center"
    >
      {/* Dark halo so the copy stays readable over the 3D background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[80%] w-[110%] max-w-[1100px] -translate-x-1/2 -translate-y-1/2"
        style={{ background: 'radial-gradient(ellipse at center, rgba(7,9,12,0.82) 0%, rgba(7,9,12,0.55) 45%, transparent 72%)' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
        className="relative z-10 flex max-w-4xl flex-col items-center"
      >
        {/* Availability */}
        <p className="mb-6 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">
          <span className="h-px w-8 bg-[#19C3B1]/60" aria-hidden="true" />
          <span>
            {personalInfo.currentLocation.split(',')[0]}, India
            <span className="mx-2 text-white/25">/</span>
            Apps Script Developer at D-Table Analytics
          </span>
          <span className="h-px w-8 bg-[#19C3B1]/60" aria-hidden="true" />
        </p>

        <h1 className="font-serif text-4xl font-normal uppercase leading-tight tracking-[0.3em] text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.15)] sm:text-6xl lg:text-7xl">
          Arjun Rajawat
        </h1>

        <p className="mt-4 font-mono text-xs uppercase tracking-[0.3em] text-[#19C3B1] sm:text-sm">
          {t.entry.role}
        </p>

        <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
          {t.home.tagline}
        </p>

        {/* Proof points */}
        <ul className="mt-8 grid w-full max-w-3xl grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {t.home.proof.map((p) => (
            <li
              key={p.value}
              className="rounded-lg border border-white/10 bg-[#11161B]/70 px-4 py-3 text-left backdrop-blur-md sm:text-center"
            >
              <div className="font-headline text-xl font-semibold text-white">{p.value}</div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/50">{p.label}</div>
            </li>
          ))}
        </ul>

        {/* Calls to action */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => scrollTo('projects')} className="ds-btn ds-btn-primary">
            {t.home.viewProjects}
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setResumeOpen(true)} className="ds-btn">
            <FileText className="h-4 w-4" />
            {t.home.downloadResume}
          </button>
          <button type="button" onClick={() => scrollTo('contact')} className="ds-btn">
            {t.home.contactMe}
          </button>
        </div>

        <div className="mt-6 flex items-center gap-5 text-white/50">
          <a
            href={personalInfo.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="transition-colors hover:text-white"
          >
            <Github className="h-5 w-5" />
          </a>
          <a
            href={personalInfo.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="transition-colors hover:text-white"
          >
            <Linkedin className="h-5 w-5" />
          </a>
        </div>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        transition={{ delay: 1.2, duration: 0.8 }}
        className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 sm:flex"
      >
        <div className="flex h-8 w-5 items-start justify-center rounded-full border border-white/30 p-1">
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
            className="h-2 w-1 rounded-full bg-white/70"
          />
        </div>
      </motion.div>
      <ResumeViewer open={resumeOpen} onClose={() => setResumeOpen(false)} />
    </section>
  );
}
