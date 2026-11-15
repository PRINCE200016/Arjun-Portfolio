'use client';

import { useEffect, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Github,
  CheckCircle2,
  Layers,
  Target,
  Wrench,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import Image from 'next/image';
import { GalleryProject, GalleryImage } from '@/data/galleryProjects';
import { useLenis } from '@/components/ui/LenisProvider';

interface ProjectModalProps {
  project: GalleryProject | null;
  initialImage?: number;
  onClose: () => void;
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Layers; children: React.ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#19C3B1]">
      <Icon className="h-3.5 w-3.5" />
      {children}
    </h3>
  );
}

function GalleryViewer({ images, start }: { images: GalleryImage[]; start: number }) {
  const [index, setIndex] = useState(start);
  useEffect(() => setIndex(Math.min(start, images.length - 1)), [start, images.length]);

  const prev = useCallback(() => setIndex((i) => (i - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setIndex((i) => (i + 1) % images.length), [images.length]);

  useEffect(() => {
    if (images.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, images.length]);

  const img = images[index];
  const isMobile = img.device === 'mobile';

  return (
    <div className="border-b border-white/[0.06] bg-[#05080B]">
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={img.src}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
          >
            {isMobile ? (
              <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(25,195,177,0.14),transparent_70%)] py-4">
                <div className="relative h-full aspect-[780/1688] overflow-hidden rounded-[22px] border-4 border-[#2A333B] bg-black">
                  <Image src={img.src} alt={img.alt} fill sizes="320px" className="object-cover object-top" />
                </div>
              </div>
            ) : (
              <Image
                src={img.src}
                alt={img.alt}
                fill
                sizes="(max-width: 1024px) 100vw, 960px"
                className="object-contain"
                priority
              />
            )}
          </motion.div>
        </AnimatePresence>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous screenshot"
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white/80 backdrop-blur transition-colors hover:border-[#19C3B1] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next screenshot"
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white/80 backdrop-blur transition-colors hover:border-[#19C3B1] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Caption + thumbnails */}
      <div className="flex items-center justify-between gap-3 px-4 pt-3 sm:px-6">
        <p className="line-clamp-1 text-xs text-white/55">{img.alt}</p>
        {images.length > 1 && (
          <span className="shrink-0 font-mono text-[11px] text-white/40">
            {index + 1} / {images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-4 pt-2 no-scrollbar sm:px-6">
          {images.map((t, i) => (
            <button
              key={t.src}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t.alt}
              aria-current={i === index}
              className={`relative h-12 w-[76px] shrink-0 overflow-hidden rounded-md border transition-all ${
                i === index ? 'border-[#19C3B1] opacity-100' : 'border-white/10 opacity-50 hover:opacity-90'
              }`}
            >
              <Image
                src={t.src}
                alt=""
                fill
                sizes="80px"
                className={t.device === 'mobile' ? 'object-cover object-top' : 'object-cover object-left-top'}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectModal({ project, initialImage = 0, onClose }: ProjectModalProps) {
  const { lenis } = useLenis();

  // Portal needs the browser's document, so only render after mount
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Pause Lenis and lock body scroll while the modal is open
  useEffect(() => {
    if (project) {
      lenis?.stop();
      document.body.style.overflow = 'hidden';
    } else {
      lenis?.start();
      document.body.style.overflow = '';
    }
    return () => {
      lenis?.start();
      document.body.style.overflow = '';
    };
  }, [project, lenis]);

  const stopProp = useCallback((e: React.MouseEvent) => e.stopPropagation(), []);

  if (!mounted) return null;

  const images: GalleryImage[] = project
    ? project.gallery?.length
      ? project.gallery
      : [{ src: project.image, alt: project.title }]
    : [];

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-6"
          style={{ background: 'rgba(4, 6, 9, 0.92)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}
          onClick={onClose}
          aria-modal="true"
          role="dialog"
          aria-labelledby="case-study-title"
        >
          <motion.div
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            initial={{ scale: 0.96, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={stopProp}
            className="modal-scrollbar relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl"
            style={{
              background: '#090D12',
              border: '1px solid rgba(25, 195, 177, 0.22)',
              boxShadow: '0 30px 80px rgba(0,0,0,0.9)',
            }}
          >
            {/* Top bar */}
            <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.08] bg-[#090D12]/95 px-4 py-3 backdrop-blur-md sm:px-6">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#19C3B1]" />
                <span className="truncate font-mono text-[11px] uppercase tracking-wider text-white/60">
                  Case study · {project.shortTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close case study"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <GalleryViewer key={project.id} images={images} start={initialImage} />

            <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-3">
              {/* Main column */}
              <div className="space-y-8 lg:col-span-2">
                <header>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
                    {project.category}
                    {project.year ? ` · ${project.year}` : ''}
                  </p>
                  <h2 id="case-study-title" className="font-headline text-3xl font-bold text-white sm:text-4xl">
                    {project.title}
                  </h2>
                  <p className="mt-1 font-headline text-lg text-[#8BE9DF]">{project.tagline}</p>
                  <p className="mt-4 text-[15px] leading-relaxed text-white/75">{project.longDescription}</p>
                </header>

                {project.problemSolved && (
                  <section>
                    <SectionTitle icon={Target}>The problem</SectionTitle>
                    <p className="text-sm leading-relaxed text-white/70">{project.problemSolved}</p>
                  </section>
                )}

                {project.architecture && (
                  <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
                    <SectionTitle icon={Layers}>Architecture</SectionTitle>
                    <p className="text-sm leading-relaxed text-white/70">{project.architecture}</p>
                  </section>
                )}

                {project.keyFeatures && project.keyFeatures.length > 0 && (
                  <section>
                    <SectionTitle icon={CheckCircle2}>Key features</SectionTitle>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {project.keyFeatures.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 rounded-lg bg-white/[0.02] p-3">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#19C3B1]" />
                          <span className="text-sm leading-relaxed text-white/75">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {project.details && project.details.length > 0 && (
                  <section>
                    <SectionTitle icon={Wrench}>Engineering highlights</SectionTitle>
                    <ul className="space-y-2.5">
                      {project.details.map((d) => (
                        <li key={d} className="relative pl-5 text-sm leading-relaxed text-white/70">
                          <span className="absolute left-0 top-2 h-1.5 w-1.5 rounded-full bg-[#19C3B1]" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              {/* Sidebar */}
              <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
                {project.metrics && project.metrics.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {project.metrics.map((m) => (
                      <div key={m.label} className="rounded-lg border border-[#19C3B1]/15 bg-[#19C3B1]/[0.04] p-3">
                        <div className="font-headline text-xl font-semibold text-white">{m.value}</div>
                        <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
                          {m.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <dl className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-sm">
                  {project.role && (
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Role</dt>
                      <dd className="mt-0.5 text-white/80">{project.role}</dd>
                    </div>
                  )}
                  {project.client && (
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Client</dt>
                      <dd className="mt-0.5 text-white/80">{project.client}</dd>
                    </div>
                  )}
                  {project.status && (
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Status</dt>
                      <dd className="mt-0.5 text-white/80">{project.status}</dd>
                    </div>
                  )}
                </dl>

                <div>
                  <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Tech stack</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <span
                        key={tag.label}
                        className="rounded-md px-2 py-0.5 font-mono text-[11px]"
                        style={{ color: tag.color, background: `${tag.color}12`, border: `1px solid ${tag.color}33` }}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] transition-colors hover:bg-[#8BE9DF]"
                      style={{ background: '#19C3B1', color: '#07090C' }}
                    >
                      {project.liveLabel ? `Visit ${project.liveLabel.toLowerCase()}` : 'Visit live site'}{' '}
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                  {project.appUrl && (
                    <a
                      href={project.appUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-[#19C3B1]/40 bg-[#19C3B1]/[0.06] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#8BE9DF] transition-colors hover:bg-[#19C3B1]/15"
                    >
                      {project.appLabel ?? 'Open app'} <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-white/20 bg-white/[0.03] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-white transition-colors hover:bg-white/10"
                    >
                      <Github className="h-4 w-4" /> View source
                    </a>
                  )}
                  {!project.githubUrl && project.privateNote && (
                    <p className="flex items-center justify-center gap-2 rounded-md border border-white/10 px-4 py-2.5 text-center font-mono text-[11px] text-white/50">
                      <Lock className="h-3.5 w-3.5" /> {project.privateNote}
                    </p>
                  )}
                </div>
              </aside>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
