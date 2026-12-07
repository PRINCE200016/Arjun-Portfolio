// ─── Fact bank: everything the resume is allowed to say ─────────────

export interface Fact {
  /** Stable id, e.g. "hydrapay.b1" */
  id: string;
  text: string;
}

export interface ProfileProject {
  id: string;
  name: string;
  tagline: string;
  link?: string;
  tech: string[];
  facts: Fact[];
  hidden?: boolean;
}

export interface ProfileExperience {
  id: string;
  company: string;
  role: string;
  location: string;
  start: string; // e.g. "Jul 2026"
  end: string; // e.g. "Present"
  startDate: string; // ISO, used to compute years of experience
  tech: string[];
  facts: Fact[];
}

export interface Profile {
  name: string;
  headline: string;
  location: string;
  email: string;
  phone?: string;
  linkedin: string;
  github: string;
  portfolio: string;
  education: {
    degree: string;
    field: string;
    level: 'bachelor' | 'master' | 'phd';
    school: string;
    location: string;
    year: number;
    coursework: string[];
  };
  experience: ProfileExperience[];
  projects: ProfileProject[];
  /** Every skill the resume may list. Anything else is rejected. */
  skills: string[];
  achievements: Fact[];
  /** Private interview-prep notes per project id (from the Prep page, stored behind login) */
  prepNotes?: Record<string, string>;
}

/** Edits made in the Profile page, merged over the base profile. */
export interface ProfileOverrides {
  phone?: string;
  headline?: string;
  extraSkills?: string[];
  removedSkills?: string[];
  extraAchievements?: string[];
  hiddenProjects?: string[];
  extraFacts?: Record<string, string[]>; // projectId or experienceId -> extra fact texts
  customProjects?: { id: string; name: string; tagline: string; link?: string; tech: string[]; facts: string[] }[];
  /** Private interview-prep notes per project id, edited on the Prep page */
  prepNotes?: Record<string, string>;
}

// ─── Job analysis ───────────────────────────────────────────────────

export interface JobAnalysis {
  company: string;
  title: string;
  locations: string[];
  workMode: string; // onsite / hybrid / remote / unknown
  employmentType: string;
  seniority: string; // intern / new grad / entry / mid / senior / unknown
  minYears: number | null;
  maxYears: number | null;
  graduationYears: number[];
  degree: string;
  requiredSkills: string[];
  preferredSkills: string[];
  keywords: string[];
  responsibilities: string[];
  summary: string;
}

export type Verdict = 'apply' | 'maybe' | 'skip';

export interface EligibilityCheck {
  label: string;
  status: 'pass' | 'warn' | 'fail' | 'unknown';
  detail: string;
}

export interface FitReport {
  verdict: Verdict;
  headline: string;
  checks: EligibilityCheck[];
  strengths: string[];
  gaps: string[];
  tips: string[];
}

// ─── Tailored resume ────────────────────────────────────────────────

export interface ResumeBullet {
  text: string;
  sourceIds: string[];
  /** Set when the validator replaced an AI line with the original fact */
  restored?: boolean;
}

export interface ResumeSection<T> {
  items: T[];
}

export interface ResumeExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  dates: string;
  bullets: ResumeBullet[];
}

export interface ResumeProjectItem {
  id: string;
  name: string;
  tagline: string;
  link?: string;
  tech: string[];
  bullets: ResumeBullet[];
}

export interface ResumeData {
  name: string;
  headline: string;
  contactLine1: string;
  contactLine2: string;
  summary: string;
  education: { line: string; year: string; coursework: string };
  sectionOrder: ('education' | 'experience' | 'projects' | 'skills' | 'achievements')[];
  experience: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  skills: { category: string; items: string[] }[];
  achievements: string[];
}

export interface ValidationNote {
  level: 'info' | 'warn';
  message: string;
}

export interface AtsReport {
  score: number;
  matched: string[];
  missingInProfile: string[]; // you have it, but it is not on this resume
  missingNotInProfile: string[]; // not in your profile at all
}

// ─── Extras ─────────────────────────────────────────────────────────

export interface Outreach {
  linkedinNote: string;
  emailSubject: string;
  emailBody: string;
  referralAsk: string;
}

export interface InterviewPrep {
  technical: { question: string; tip: string }[];
  behavioral: { question: string; answer: string }[];
  questionsToAsk: string[];
  focusAreas: string[];
}

/** 'saved' is shown as "Apply later"; 'skipped' is "Not applying" (kept for the record, never counted). */
export type ApplicationStatus = 'saved' | 'applied' | 'oa' | 'interview' | 'offer' | 'rejected' | 'skipped';

export interface Application {
  id: string;
  createdAt: string;
  updatedAt: string;
  company: string;
  title: string;
  url?: string;
  status: ApplicationStatus;
  notes: string;
  /** Feed posting this came from, if any */
  jobId?: string;
  location?: string;
  region?: Region;
  source?: string; // e.g. "Job feed", "LinkedIn", "Referral", "Company site"
  deadline?: string; // ISO date
  appliedAt?: string;
  followUpAt?: string;
  history?: { status: ApplicationStatus; at: string }[];
  contact?: { name?: string; email?: string; link?: string };
  salary?: string;
  referral?: boolean;
  priority?: 'high' | 'normal' | 'low';
  verdict?: Verdict;
  atsScore?: number;
  jobText: string;
  analysis?: JobAnalysis;
  fit?: FitReport;
  resume?: ResumeData;
  coverLetter?: string;
  outreach?: Outreach;
  interview?: InterviewPrep;
  /** Date of the next interview round or online test (ISO) */
  interviewAt?: string;
  prepPack?: PrepPack;
  prepChecklist?: ChecklistItem[];
  interviewLog?: InterviewLogEntry[];
}

// ─── Interview preparation for one job ─────────────────────────────

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PrepPack {
  createdAt: string;
  overview: string;
  /** Typical rounds; general knowledge, to be confirmed with the recruiter */
  process: string[];
  technical: { question: string; hint: string; sectionId?: string }[];
  behavioral: { question: string; story: string }[];
  /** Question bank sections to revise first */
  revise: { sectionId: string; why: string }[];
  questionsToAsk: string[];
  checklist: string[];
}

export interface InterviewLogEntry {
  id: string;
  date: string; // ISO date
  round: string;
  asked: string[];
  /** Questions he got stuck on; they can be sent to the revision queue */
  stuck: string[];
  notes: string;
  outcome: 'pending' | 'passed' | 'failed';
  /** Set once the stuck questions were added to the question bank */
  addedToBank?: boolean;
}

// ─── Job feed ───────────────────────────────────────────────────────

export type Region = 'india' | 'remote' | 'abroad';
export type JobSource = 'greenhouse' | 'lever' | 'ashby' | 'adzuna' | 'remotive' | 'arbeitnow';

export interface Posting {
  id: string; // `${source}:${externalId}`
  source: JobSource;
  sourceLabel: string; // shown to the user, e.g. "Greenhouse", "Remotive"
  company: string;
  title: string;
  location: string;
  region: Region;
  remote: boolean;
  /** true = sponsorship mentioned, false = explicitly not offered, null = not stated */
  visa: boolean | null;
  url: string;
  postedAt?: string;
  deadline?: string;
  description: string;
  minYears: number | null;
  score: number;
  reasons: string[];
  matched: string[];
  stretch?: boolean;
  /** Can the candidate apply? 'check' = something important is not stated or is borderline */
  eligibility: Eligibility;
  /** Why it is not eligible or needs checking */
  blockers: string[];
  gradYears?: number[];
}

export type Eligibility = 'eligible' | 'check' | 'ineligible';

export interface SourceStatus {
  name: string;
  ok: boolean;
  fetched: number;
  kept: number;
  error?: string;
}

export interface FeedData {
  updatedAt: string;
  jobs: Posting[];
  sources: SourceStatus[];
}

export interface WatchCompany {
  ats: 'greenhouse' | 'lever' | 'ashby';
  slug: string;
  name: string;
}

export interface JobPrefs {
  roleKeywords: string[];
  excludeKeywords: string[];
  maxYears: number;
  /** Candidate's graduation year, used to reject batch-specific roles */
  graduationYear: number;
  includeIndia: boolean;
  includeRemote: boolean;
  includeAbroadVisa: boolean;
  maxAgeDays: number;
  adzunaCountries: string[];
  useRemotive: boolean;
  useArbeitnow: boolean;
  watchlist: WatchCompany[];
  digestEmail?: string;
}

export interface JobState {
  dismissed: string[];
}
