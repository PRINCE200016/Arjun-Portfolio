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

export type ApplicationStatus = 'saved' | 'applied' | 'oa' | 'interview' | 'offer' | 'rejected';

export interface Application {
  id: string;
  createdAt: string;
  updatedAt: string;
  company: string;
  title: string;
  url?: string;
  status: ApplicationStatus;
  notes: string;
  verdict?: Verdict;
  atsScore?: number;
  jobText: string;
  analysis?: JobAnalysis;
  fit?: FitReport;
  resume?: ResumeData;
  coverLetter?: string;
  outreach?: Outreach;
  interview?: InterviewPrep;
}
