'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ArrowUpRight, Github, Lock, Layers, Images } from 'lucide-react';
import { galleryProjects, GalleryProject, GalleryImage } from '@/data/galleryProjects';
import { useI18n } from '@/hooks/useI18n';
import ProjectModal from './projects3d/ProjectModal';

const EASE = [0.16, 1, 0.3, 1] as const;

function galleryOf(project: GalleryProject): GalleryImage[] {
  return project.gallery?.length
    ? project.gallery
    : [{ src: project.image, alt: project.title }];
}

/* ─── Screenshot inside a browser or phone frame ─────────────────────── */
export function ScreenFrame({
  image,
  sizes,
  priority,
  className = '',
}: {
  image: GalleryImage;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const isMobile = image.device === 'mobile';
  return (
    <div
      className={`relative w-full aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-[#0B1015] ${className}`}
    >
      {/* Browser chrome */}
      <div className="absolute inset-x-0 top-0 z-10 flex h-6 items-center gap-1.5 border-b border-white/[0.06] bg-[#0E141A]/95 px-3">
        <span className="h-2 w-2 rounded-full bg-[#FF5F57]/70" />
        <span className="h-2 w-2 rounded-full bg-[#FEBC2E]/70" />
        <span className="h-2 w-2 rounded-full bg-[#28C840]/70" />
      </div>

      <div className="absolute inset-x-0 bottom-0 top-6">
        {isMobile ? (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(25,195,177,0.14),transparent_70%)] py-3">
            <div className="relative h-full aspect-[780/1688] overflow-hidden rounded-[18px] border-[3px] border-[#2A333B] bg-black shadow-2xl">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="240px"
                className="object-cover object-top"
                priority={priority}
              />
            </div>
          </div>
        ) : (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes={sizes}
            className="object-cover object-left-top"
            priority={priority}
          />
        )}
      </div>
    </div>
  );
}

/* ─── Shared bits ────────────────────────────────────────────────────── */
function TagList({ tags, max }: { tags: GalleryProject['tags']; max?: number }) {
  const shown = max ? tags.slice(0, max) : tags;
  const rest = max ? tags.length - shown.length : 0;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Technologies">
      {shown.map((tag) => (
        <li
          key={tag.label}
          className="rounded-md px-2 py-0.5 font-mono text-[11px]"
          style={{
            color: tag.color,
            background: 'rgba(255,255,255,0.03)',
            border: `1px solid ${tag.color}33`,
          }}
        >
          {tag.label}
        </li>
      ))}
      {rest > 0 && (
        <li className="rounded-md border border-white/10 px-2 py-0.5 font-mono text-[11px] text-white/45">
          +{rest}
        </li>
      )}
    </ul>
  );
}

function ProjectLinks({
  project,
  onOpen,
  compact,
}: {
  project: GalleryProject;
  onOpen: () => void;
  compact?: boolean;
}) {
  const pad = compact ? 'px-3 py-1.5 text-[10px]' : 'px-4 py-2 text-[11px]';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onOpen}
        className={`inline-flex items-center gap-1.5 rounded-md font-mono font-semibold uppercase tracking-[0.12em] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#8BE9DF] ${pad}`}
        style={{ background: 'var(--ds-primary)', color: 'var(--ds-bg)' }}
      >
        <Layers className="h-3.5 w-3.5" />
        Case study
      </button>
      {project.liveUrl && (
        <a
          href={project.liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.03] font-mono uppercase tracking-[0.12em] text-white/85 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#19C3B1]/60 hover:text-white ${pad}`}
        >
          {project.liveLabel ?? 'Live'} <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      )}
      {project.appUrl && (
        <a
          href={project.appUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.03] font-mono uppercase tracking-[0.12em] text-white/85 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#19C3B1]/60 hover:text-white ${pad}`}
        >
          {project.appLabel ?? 'App'} <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      )}
      {project.githubUrl && (
        <a
          href={project.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.03] font-mono uppercase tracking-[0.12em] text-white/85 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#19C3B1]/60 hover:text-white ${pad}`}
        >
          <Github className="h-3.5 w-3.5" /> Code
        </a>
      )}
      {!project.githubUrl && project.privateNote && (
        <span
          className={`inline-flex items-center gap-1.5 font-mono tracking-wide text-white/45 ${compact ? 'text-[10px]' : 'text-[11px]'}`}
        >
          <Lock className="h-3 w-3" /> {project.privateNote}
        </span>
      )}
    </div>
  );
}

function StatusChip({ project }: { project: GalleryProject }) {
  if (!project.status) return null;
  const live = /live|deployed/i.test(project.status);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/60">
      <span
        className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-[#28C840] shadow-[0_0_8px_#28C840]' : 'bg-[#19C3B1]'}`}
      />
      {project.status}
    </span>
  );
}

/* ─── Featured project: large alternating case-study row ─────────────── */
function FeaturedProject({
  project,
  index,
  onOpen,
}: {
  project: GalleryProject;
  index: number;
  onOpen: (imageIndex?: number) => void;
}) {
  const images = galleryOf(project);
  const [active, setActive] = useState(0);
  const reversed = index % 2 === 1;
  const THUMBS = 5;
  const extra = images.length - THUMBS;

  return (
    <motion.article
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, ease: EASE }}
      className="glass-panel relative overflow-hidden p-4 sm:p-6 lg:p-8"
      aria-labelledby={`proj-${project.id}`}
    >
      {/* Soft accent glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-32 h-72 w-72 rounded-full bg-[#19C3B1]/10 blur-3xl ${reversed ? '-left-24' : '-right-24'}`}
      />

      <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Media */}
        <div className={`min-w-0 lg:col-span-7 ${reversed ? 'lg:order-2' : ''}`}>
          <button
            type="button"
            onClick={() => onOpen(active)}
            className="group block w-full text-left"
            aria-label={`Open ${project.title} case study`}
          >
            <div className="transition-transform duration-500 group-hover:-translate-y-1">
              <ScreenFrame
                image={images[active]}
                sizes="(max-width: 1024px) 100vw, 720px"
                priority={index === 0 && active === 0}
                className="shadow-[0_24px_60px_rgba(0,0,0,0.55)] group-hover:border-[#19C3B1]/40"
              />
            </div>
          </button>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label={`${project.title} screenshots`}>
              {images.slice(0, THUMBS).map((img, i) => (
                <button
                  key={img.src}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  aria-label={img.alt}
                  onClick={() => setActive(i)}
                  onMouseEnter={() => setActive(i)}
                  className={`relative h-12 w-20 shrink-0 overflow-hidden rounded-md border transition-all sm:h-14 sm:w-24 ${
                    i === active
                      ? 'border-[#19C3B1] opacity-100'
                      : 'border-white/10 opacity-55 hover:opacity-90'
                  }`}
                >
                  <Image
                    src={img.src}
                    alt=""
                    fill
                    sizes="96px"
                    className={img.device === 'mobile' ? 'object-cover object-top' : 'object-cover object-left-top'}
                  />
                </button>
              ))}
              {extra > 0 && (
                <button
                  type="button"
                  onClick={() => onOpen(THUMBS)}
                  className="flex h-12 w-20 shrink-0 items-center justify-center gap-1 rounded-md border border-white/10 bg-white/[0.03] font-mono text-[11px] text-white/60 transition-colors hover:border-[#19C3B1]/50 hover:text-white sm:h-14 sm:w-24"
                  aria-label={`See all ${images.length} screenshots`}
                >
                  <Images className="h-3.5 w-3.5" />+{extra}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Copy */}
        <div className={`min-w-0 lg:col-span-5 ${reversed ? 'lg:order-1' : ''}`}>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-[#19C3B1]">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="h-px w-6 bg-[#19C3B1]/50" />
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
              {project.category}
            </span>
            <StatusChip project={project} />
          </div>

          <h3
            id={`proj-${project.id}`}
            className="font-headline text-3xl font-bold tracking-tight text-white sm:text-4xl"
          >
            {project.title}
          </h3>
          <p className="mt-1 font-headline text-base text-[#8BE9DF] sm:text-lg">{project.tagline}</p>

          <p className="mt-4 text-sm leading-relaxed text-white/70">{project.description}</p>

          {project.metrics && (
            <dl className="mt-5 grid grid-cols-2 gap-2">
              {project.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-[#19C3B1]/15 bg-[#19C3B1]/[0.04] px-3 py-2.5"
                >
                  <dd className="font-headline text-lg font-semibold leading-tight text-white sm:text-xl">
                    {m.value}
                  </dd>
                  <dt className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
                    {m.label}
                  </dt>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-5">
            <TagList tags={project.tags} />
          </div>

          <div className="mt-6">
            <ProjectLinks project={project} onOpen={() => onOpen(0)} />
          </div>
        </div>
      </div>
    </motion.article>
  );
}

/* ─── Compact card for other projects ────────────────────────────────── */
function ProjectCard({
  project,
  index,
  onOpen,
}: {
  project: GalleryProject;
  index: number;
  onOpen: () => void;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, delay: index * 0.08, ease: EASE }}
      className="glass-panel group flex flex-col overflow-hidden transition-colors duration-300 hover:border-[#19C3B1]/35"
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06]"
        aria-label={`Open ${project.title} case study`}
      >
        <Image
          src={project.image}
          alt={project.title}
          fill
          sizes="(max-width: 768px) 100vw, 400px"
          className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#11161B] via-transparent to-transparent opacity-80" />
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">
            {project.category}
          </span>
          <StatusChip project={project} />
        </div>
        <h3 className="font-headline text-xl font-semibold text-white">{project.title}</h3>
        <p className="mt-0.5 text-sm text-[#8BE9DF]">
          {project.client ? `Client: ${project.client}` : project.tagline}
        </p>
        <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-white/60">
          {project.description}
        </p>
        <div className="mt-4">
          <TagList tags={project.tags} max={4} />
        </div>
        <div className="mt-auto pt-5">
          <ProjectLinks project={project} onOpen={onOpen} compact />
        </div>
      </div>
    </motion.article>
  );
}

/* ─── Section ────────────────────────────────────────────────────────── */
export default function ProjectsStation() {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const [startImage, setStartImage] = useState(0);

  const featured = galleryProjects.filter((p) => p.featured);
  const others = galleryProjects.filter((p) => !p.featured);
  const openProject = galleryProjects.find((p) => p.id === openId) ?? null;

  const open = useCallback((id: string, imageIndex = 0) => {
    setStartImage(imageIndex);
    setOpenId(id);
  }, []);
  const close = useCallback(() => setOpenId(null), []);

  return (
    <section id="projects" className="relative py-24" aria-label="Projects">
      <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center overflow-hidden">
        <span className="bg-text select-none uppercase" aria-hidden="true">
          WORK
        </span>
      </div>

      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-16">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="mb-12 grid gap-6 lg:mb-16 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-7">
            <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--ds-primary)' }}>
              {t.projects?.station || '05 — PROJECTS'}
            </p>
            <div className="accent-line" />
            <h2 className="font-headline text-3xl font-bold md:text-5xl" style={{ color: 'var(--ds-text)' }}>
              Selected work
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-white/60 sm:text-base lg:col-span-5">
            Production systems I designed and built end to end: a payment ledger, a multi-tenant SaaS
            and an AI travel planner. Every screenshot is from the running app, and every number was measured.
          </p>
        </motion.header>

        {/* Featured */}
        <div className="space-y-8 lg:space-y-12">
          {featured.map((project, i) => (
            <FeaturedProject
              key={project.id}
              project={project}
              index={i}
              onOpen={(imageIndex) => open(project.id, imageIndex)}
            />
          ))}
        </div>

        {/* More projects */}
        {others.length > 0 && (
          <div className="mt-20">
            <div className="mb-6 flex items-center gap-4">
              <h3 className="font-headline text-xl font-semibold text-white sm:text-2xl">More projects</h3>
              <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((project, i) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={i}
                  onOpen={() => open(project.id)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="mt-14 text-center">
          <a
            href="https://github.com/PRINCE200016"
            target="_blank"
            rel="noopener noreferrer"
            className="ds-btn"
          >
            <Github className="h-4 w-4" /> More on GitHub
          </a>
        </div>
      </div>

      <ProjectModal project={openProject} initialImage={startImage} onClose={close} />
    </section>
  );
}
