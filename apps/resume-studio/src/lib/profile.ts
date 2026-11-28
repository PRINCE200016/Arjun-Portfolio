// The fact bank. Built from the portfolio's own data files so the portfolio and the
// resume tool always say the same thing. The AI may only rephrase and select from these facts.
import { galleryProjects } from '@portfolio-data/galleryProjects';
import { personalInfo, experienceData, skillCategories } from '@portfolio-data/portfolioData';
import type { Fact, Profile, ProfileOverrides, ProfileProject } from './types';

const facts = (prefix: string, texts: string[]): Fact[] =>
  texts.filter(Boolean).map((text, i) => ({ id: `${prefix}.${i + 1}`, text }));

// Resume-ready bullets already checked against each project's README (measured numbers only).
const CURATED: Record<string, string[]> = {
  hydrapay: [
    'Designed and built a payment ledger that processes every payment exactly once by claiming the idempotency key in the same PostgreSQL transaction as the transfer and rejecting tampered retries with SHA-256 payload fingerprints.',
    'Achieved 444 requests/s at 97 ms P99 latency (p50 11 ms) with 0 double debits and 0 deadlocks by locking accounts in a fixed order and enforcing zero-sum, append-only ledger entries with PostgreSQL triggers.',
    'Built a transactional outbox that publishes events to Apache Kafka safely across multiple nodes (FOR UPDATE SKIP LOCKED with leases); verified that payments keep settling during Kafka and Redis outages.',
    'Wrote 50 automated integration tests against real PostgreSQL and Redis with JUnit 5 and Testcontainers, including 600 concurrent transfers and a 16-way duplicate-request storm.',
    'Built an operations console showing live throughput, latency, ledger reconciliation and the event outbox; documented the REST API with OpenAPI/Swagger.',
    'Containerized the full stack (Spring Boot, PostgreSQL, Redis, Kafka, nginx) with Docker Compose for reproducible local runs.',
  ],
  'syno-gym-saas': [
    'Designed, built and deployed a multi-tenant SaaS as the sole developer and product owner: Spring Boot REST API, React web app and Android app, with per-tenant data isolation and role-based access for 4 user roles.',
    'Shipped memberships, renewals, payments with receipts, attendance (QR and location-aware), classes with waitlists, expenses and profit across multiple branches, in English and Hindi.',
    'Integrated Google Gemini for an AI fitness coach that writes weekly and monthly member reports, with a rule-based fallback so a report is always produced.',
    'Maintained 1,100+ automated tests (800+ backend with JUnit 5, Mockito and Testcontainers; 370+ frontend with Vitest and Playwright) in a GitHub Actions CI pipeline with secret scanning on every push.',
    'Added user privacy controls (members can export or delete their own data) and an audit log of admin actions.',
    'Delivered web push and Firebase Cloud Messaging notifications, PDF reports by email, and an installable PWA that works on a 360 px phone.',
  ],
  'ai-travel-planner': [
    'Built a verification pipeline that cross-checks every AI-suggested destination against Wikipedia, GeoNames and OpenStreetMap, so users never see invented places (typically 7-8 of 8 suggestions verified).',
    'Designed a cost-optimization algorithm that picks bus, train or flight by minimizing fare plus the value of travel time, and returns only trips within the budget.',
    'Built a Gemini model fallback chain with per-model timeouts and cool-downs after diagnosing a retired model (404) and an overloaded one (timeouts).',
    'Parallelized verification and weather enrichment with CompletableFuture; AI discovery plus verification completes in about 11-20 seconds.',
    'Secured the API with hashed session tokens, bcrypt passwords, input validation, rate limiting and XSS-safe rendering; 49 automated tests with JUnit 5 and MockMvc.',
  ],
};

const DTABLE_CURATED = [
  'Delivered 8 business applications used by client teams (HRMS, attendance, order-to-dispatch, inventory, purchase and sales workflows, ERP dashboards) using JavaScript, Google Apps Script and Google Sheets APIs.',
  'Implemented role-based access control and single sign-on; resolved production issues in authentication, session handling, data synchronization and workflows.',
  'Improved performance on large datasets with batch processing, caching and deferred loading; automated approvals, scheduled jobs and PDF/Excel/CSV reports.',
  'Own features end to end with clients in an Agile process, from requirements and design to testing and deployment; migrated and reconciled multiple months of attendance data.',
];

const EXTRA_SKILLS = [
  'Java', 'JavaScript', 'TypeScript', 'SQL', 'HTML5', 'CSS3',
  'Spring Boot', 'Spring Data JPA', 'Hibernate', 'REST APIs', 'JWT', 'Flyway', 'Bean Validation',
  'PostgreSQL', 'MySQL', 'H2', 'Redis', 'Apache Kafka', 'Supabase',
  'React', 'Vite', 'TanStack Query', 'React Hook Form', 'Zod', 'Recharts', 'Ant Design', 'Capacitor', 'Android', 'PWA',
  'JUnit 5', 'Mockito', 'Testcontainers', 'Vitest', 'Playwright', 'MockMvc', 'Puppeteer',
  'Docker', 'Docker Compose', 'nginx', 'Git', 'GitHub', 'GitHub Actions', 'CI/CD', 'Vercel', 'Render',
  'Google Gemini API', 'OpenAI API', 'Google Apps Script', 'Google Sheets API', 'Google Workspace', 'Firebase Cloud Messaging',
  'Data Structures', 'Algorithms', 'Object-Oriented Design', 'Complexity Analysis', 'Problem Solving',
  'Distributed Systems', 'ACID Transactions', 'Concurrency Control', 'Idempotency', 'Transactional Outbox', 'Event-Driven Architecture',
  'Role-Based Access Control', 'Single Sign-On', 'Secure Coding', 'Unit Testing', 'Integration Testing', 'End-to-End Testing',
  'Code Review', 'Agile', 'Production Debugging', 'Requirement Analysis', 'Schema Design', 'Query Optimization', 'Caching',
  'OpenAPI / Swagger', 'Multi-Tenancy', 'Load Testing', 'Relational Databases', 'Fault Tolerance',
];

export function buildBaseProfile(): Profile {
  const exp = experienceData[0];
  const projects: ProfileProject[] = galleryProjects.map((p) => ({
    id: p.id,
    name: p.title,
    tagline: p.tagline,
    link: p.githubUrl ?? p.liveUrl,
    tech: p.tags.map((t) => t.label),
    facts: facts(p.id, [
      ...(CURATED[p.id] ?? []),
      ...(p.details ?? []),
      ...(p.keyFeatures ?? []),
      ...(p.metrics ?? []).map((m) => `${m.label}: ${m.value}`),
      p.description,
    ]),
  }));

  const skillSet = new Set<string>(EXTRA_SKILLS);
  skillCategories.forEach((c) => c.skills.forEach((s) => skillSet.add(s)));
  galleryProjects.forEach((p) => p.tags.forEach((t) => skillSet.add(t.label)));

  return {
    name: personalInfo.name,
    headline: 'Software Engineer',
    location: 'Bhopal, India',
    email: personalInfo.email,
    phone: process.env.PROFILE_PHONE || undefined,
    linkedin: personalInfo.linkedin.replace(/^https?:\/\/(www\.)?/, ''),
    github: personalInfo.github.replace(/^https?:\/\//, ''),
    portfolio: 'arjunrajawat-portfolio.vercel.app',
    education: {
      degree: 'Bachelor of Science (B.Sc.)',
      field: 'Computer Science',
      level: 'bachelor',
      school: 'Jiwaji University, Gwalior',
      location: 'Gwalior, India',
      year: 2025,
      coursework: ['Data Structures', 'Algorithms', 'Operating Systems', 'Database Systems'],
    },
    experience: [
      {
        id: 'dtable',
        company: exp.company,
        role: exp.role,
        location: 'Bhopal, India',
        start: 'Jul 2026',
        end: 'Present',
        startDate: '2026-07-01',
        tech: exp.tech,
        facts: facts('dtable', [...DTABLE_CURATED, ...exp.responsibilities]),
      },
    ],
    projects,
    skills: [...skillSet],
    achievements: facts('ach', [
      'Best Project Award among 80+ trainees, Java Full Stack Development Training, iTrainU Technologies, Indore (2024)',
      'JPMorgan Chase Midas Core Job Simulation (Forage): Spring Boot, Apache Kafka, H2',
    ]),
  };
}

export function applyOverrides(base: Profile, o: ProfileOverrides | null | undefined): Profile {
  if (!o) return base;
  const removed = new Set((o.removedSkills ?? []).map((s) => s.toLowerCase()));
  const hidden = new Set(o.hiddenProjects ?? []);
  const withExtra = <T extends { id: string; facts: Fact[] }>(item: T): T => {
    const extra = o.extraFacts?.[item.id] ?? [];
    if (!extra.length) return item;
    return { ...item, facts: [...item.facts, ...facts(`${item.id}.x`, extra)] };
  };
  const custom: ProfileProject[] = (o.customProjects ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    tagline: c.tagline,
    link: c.link,
    tech: c.tech,
    facts: facts(c.id, c.facts),
  }));
  return {
    ...base,
    phone: o.phone?.trim() || base.phone,
    headline: o.headline?.trim() || base.headline,
    experience: base.experience.map(withExtra),
    projects: [...base.projects, ...custom].map(withExtra).map((p) => ({ ...p, hidden: hidden.has(p.id) })),
    skills: [...new Set([...base.skills, ...(o.extraSkills ?? [])])].filter((s) => !removed.has(s.toLowerCase())),
    achievements: [...base.achievements, ...facts('ach.x', o.extraAchievements ?? [])],
  };
}

/** Years of professional experience, rounded down to one decimal. */
export function yearsOfExperience(profile: Profile, now = new Date()): number {
  const months = profile.experience.reduce((sum, e) => {
    const start = new Date(e.startDate);
    return sum + Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth());
  }, 0);
  return Math.floor((months / 12) * 10) / 10;
}

/** Compact text version of the profile for AI prompts, with fact ids. */
export function profileForPrompt(p: Profile): string {
  const lines: string[] = [];
  lines.push(`NAME: ${p.name}`);
  lines.push(`EDUCATION: ${p.education.degree}, ${p.education.field}, ${p.education.school}, graduated ${p.education.year}`);
  lines.push(`YEARS OF PROFESSIONAL EXPERIENCE: ${yearsOfExperience(p)}`);
  for (const e of p.experience) {
    lines.push(`\nEXPERIENCE id=${e.id}: ${e.role} at ${e.company} (${e.start} - ${e.end}), tech: ${e.tech.join(', ')}`);
    e.facts.forEach((f) => lines.push(`  [${f.id}] ${f.text}`));
  }
  for (const pr of p.projects.filter((x) => !x.hidden)) {
    lines.push(`\nPROJECT id=${pr.id}: ${pr.name} - ${pr.tagline}; tech: ${pr.tech.join(', ')}`);
    pr.facts.forEach((f) => lines.push(`  [${f.id}] ${f.text}`));
  }
  lines.push(`\nACHIEVEMENTS:`);
  p.achievements.forEach((a) => lines.push(`  [${a.id}] ${a.text}`));
  lines.push(`\nALLOWED SKILLS (use only these, exact spelling): ${p.skills.join(', ')}`);
  return lines.join('\n');
}
