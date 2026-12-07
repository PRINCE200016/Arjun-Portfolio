import { galleryProjects } from "./galleryProjects";

export interface Metric {
  label: string;
  value: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  image: string;
  tech: string[];
  github?: string;
  liveDemo?: string;
  aiHint?: string;
  featured?: boolean;
  purpose: string;
  problemSolved: string;
  keyFeatures: string[];
  architecture: string;
  metrics?: Metric[];
  details?: string[];
  role: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  duration: string;
  location: string;
  tech: string[];
  responsibilities: string[];
}

export interface JourneyItem {
  id: string;
  title: string;
  institution: string;
  year: string;
  type: 'Work' | 'Training' | 'Education';
  details: string;
  tags?: string[];
  certificate?: string;
  actionLink?: {
    label: string;
    href: string;
  };
}

export interface SkillCategory {
  title: string;
  description: string;
  iconName: string;
  skills: string[];
  featured?: boolean;
}

export const personalInfo = {
  name: "Arjun Rajawat",
  alias: "Prince Rajawat",
  age: "26-year-old developer",
  role: "Apps Script Developer | Java Full Stack Developer",
  currentLocation: "Bhopal, Madhya Pradesh, India",
  hometown: "Bhind, Madhya Pradesh, India",
  email: "arjunrajawat28@gmail.com",
  linkedin: "https://www.linkedin.com/in/arjunrajawat16",
  github: "https://github.com/PRINCE200016",
  summary: "26-year-old developer based in Bhopal with expertise in enterprise automation, Google Apps Script, Java Full Stack, Spring Boot, and high-performance financial & distributed systems."
};

export const journeyData: JourneyItem[] = [
  {
    id: "d-table-experience",
    title: "Apps Script Developer",
    institution: "D-Table Analytics, Bhopal",
    year: "July 2026 – Present",
    type: "Work",
    details: "Building and maintaining enterprise business applications with Google Apps Script, JavaScript, HTML, CSS, and Google Sheets APIs, including HRMS, Attendance Management, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management, Sales FMS, ERP dashboards, and an Enterprise Task Consolidator & Automated Scheduling Engine.",
    tags: ["Google Apps Script", "JavaScript", "Google Sheets API", "ERP", "Workflow Automation"],
    actionLink: {
      label: "View full experience",
      href: "#experience"
    }
  },
  {
    id: "full-stack-java-course",
    title: "Full Stack Java Development Course",
    institution: "Online Platform",
    year: "2025",
    type: "Training",
    details: "Comprehensive course on full-stack Java development covering enterprise Spring Boot, REST APIs, and modern frontend integration.",
    certificate: "https://drive.google.com/file/d/1YPB0Sr2KnE_FMWs9aZn1iMfDSqhUzqTQ/view?usp=drive_link"
  },
  {
    id: "itrainu-training",
    title: "Java Full Stack Development Training",
    institution: "iTrainU Technologies, Indore",
    year: "Dec 2024",
    type: "Training",
    details: "Intensive training program focused on practical, hands-on project development with Java, Spring Boot, and databases. Awarded the Best Project Award among 80+ trainees.",
    certificate: "https://drive.google.com/file/d/1YPt7cdXp62X-8fw9hGuIVQtA45CAmSgg/view?usp=drive_link"
  },
  {
    id: "bsc-degree",
    title: "B.Sc. Computer Science",
    institution: "Jiwaji University, Gwalior",
    year: "2025",
    type: "Education",
    details: "Completed Bachelor's degree with a solid foundation in computer science fundamentals, data structures, algorithms, and database systems."
  },
  {
    id: "12th-grade",
    title: "12th Grade",
    institution: "Sadhana Vidya Niketan, Bhind, M.P",
    year: "2019",
    type: "Education",
    details: "Achieved 66% in senior secondary education with physics, chemistry, and mathematics."
  },
  {
    id: "10th-grade",
    title: "10th Grade",
    institution: "Scholars Public School, Bhind, M.P",
    year: "2017",
    type: "Education",
    details: "Secured a 7.0 CGPA in secondary school examinations."
  }
];

export const experienceData: ExperienceItem[] = [
  {
    id: "d-table-analytics",
    role: "Apps Script Developer",
    company: "D-Table Analytics",
    duration: "July 2026 – Present",
    location: "Bhopal, Madhya Pradesh",
    tech: ["Google Apps Script", "JavaScript", "HTML", "CSS", "Google Sheets API"],
    responsibilities: [
      "Developed and maintained enterprise business applications using Google Apps Script, JavaScript, HTML, CSS, and Google Sheets APIs, implementing backend logic, frontend interfaces, workflow automation, and data-driven business processes.",
      "Designed and enhanced multiple enterprise systems including HRMS, Attendance Management, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management System (IMS), Sales FMS, ERP Dashboards, and task automation platforms.",
      "Developed scalable backend workflows for data processing, CRUD operations, automated calculations, approval processes, scheduled tasks, notifications, reporting, and cross-system data synchronization.",
      "Implemented role-based authentication, authorization, session management, secure SSO, automatic login, and module-level access control across integrated enterprise applications.",
      "Built and optimized complex business workflows such as Purchase Orders, QC, inwarding, dispatch planning, inventory consumption, stock management, leave management, attendance processing, regularisation, and approval workflows.",
      "Integrated multiple applications and Google Sheets databases through API-based communication, automated data synchronization, triggers, and centralized ERP dashboards.",
      "Improved application performance by implementing batch data processing, caching, deferred loading, client-side pagination, search optimization, reduced server calls, and optimized spreadsheet operations.",
      "Developed responsive and user-friendly interfaces with dynamic dashboards, analytical tables, filters, search, pagination, skeleton loaders, responsive layouts, KPI cards, and real-time status indicators.",
      "Implemented automated PDF, Excel, CSV, and business report generation, including document storage, logging, filtering, and download/view functionality.",
      "Designed and implemented data migration and transformation processes, including multi-month attendance migration, data validation, historical data reconciliation, and database/sheet integrity checks.",
      "Diagnosed and resolved production issues involving authentication, session handling, data synchronization, workflow failures, UI rendering, incorrect calculations, data loss, performance bottlenecks, and integration errors.",
      "Implemented robust data validation and error-handling mechanisms to maintain data integrity and reliable transaction processing across business workflows.",
      "Worked closely with clients and internal stakeholders to understand business requirements, analyze existing workflows, translate requirements into technical solutions, conduct review meetings, perform testing, and deliver production-ready enhancements.",
      "Conducted end-to-end testing and debugging of enterprise applications, validating business logic, user access, workflow transitions, data accuracy, performance, and frontend/backend integration.",
      "Contributed to the development of an Enterprise Task Consolidator and Automated Scheduling Engine, consolidating operational data from multiple spreadsheets and automating recurring Daily, Weekly, and Monthly task schedules.",
      "Followed structured development practices for modular backend/frontend implementation, code optimization, reusable functions, security controls, maintainability, and production support."
    ]
  }
];

export const skillCategories: SkillCategory[] = [
  {
    title: "Java & Backend Engineering",
    description: "Core language and enterprise framework stack powering high-throughput, fault-tolerant systems.",
    iconName: "Coffee",
    featured: true,
    skills: [
      "Java 21",
      "Spring Boot",
      "Spring MVC",
      "Hibernate / JPA",
      "REST API Design",
      "ACID Transactions",
      "Idempotency",
      "Double-Entry Ledger Design",
      "Transactional Outbox Pattern",
      "Event-Driven Architecture",
      "Role-Based Access Control (RBAC)",
      "SSO & Session Management"
    ]
  },
  {
    title: "Google Apps Script & Enterprise Dev",
    description: "Full-stack enterprise automation using Google's ecosystem for ERP, HRMS, and workflow systems.",
    iconName: "Workflow",
    skills: [
      "Google Apps Script",
      "Google Sheets API",
      "Apps Script Web Apps",
      "Triggers & Scheduled Tasks",
      "HTML Service",
      "ERP / MIS Dashboards",
      "Workflow & Approval Automation",
      "HRMS / O2D / FMS / IMS Systems",
      "Batch Processing",
      "Data Migration & Reconciliation"
    ]
  },
  {
    title: "Databases & Messaging",
    description: "Relational, in-memory, and event-streaming data layers for scalable distributed systems.",
    iconName: "Database",
    skills: [
      "PostgreSQL 16",
      "MySQL",
      "Redis",
      "Apache Kafka",
      "HikariCP Connection Pooling",
      "Google Sheets as Database",
      "Query & Index Optimization",
      "Data Validation & Integrity"
    ]
  },
  {
    title: "Performance & Testing",
    description: "Load testing, concurrency benchmarking, and end-to-end quality assurance pipelines.",
    iconName: "Gauge",
    skills: [
      "Load & Concurrency Testing",
      "Testcontainers Integration Tests",
      "Query & Index Optimization",
      "Connection Pooling",
      "Client-side Pagination",
      "Caching Strategies",
      "End-to-End Testing & Debugging",
      "Postman API Testing",
      "Production Debugging"
    ]
  },
  {
    title: "Frontend & Reporting",
    description: "Modern reactive UIs, dynamic dashboards, and automated business report generation.",
    iconName: "Layout",
    skills: [
      "React.js",
      "JavaScript (ES2022+)",
      "HTML5 & CSS3",
      "Responsive UI Design",
      "Dynamic Dashboards",
      "KPI Cards & Data Tables",
      "Skeleton Loaders",
      "PDF / Excel / CSV Report Generation"
    ]
  },
  {
    title: "Professional & Soft Skills",
    description: "Cross-functional collaboration, structured problem solving, and production ownership.",
    iconName: "Briefcase",
    skills: [
      "Requirement Analysis",
      "Client Communication",
      "Production Support",
      "Problem Solving",
      "Data Structures & Algorithms",
      "Git & GitHub",
      "Code Review & Maintainability",
      "Agile / Iterative Delivery"
    ]
  }
];

export const featuredSkills = [
  { name: "Java 21", icon: "Coffee" },
  { name: "Spring Boot", icon: "Leaf" },
  { name: "Google Apps Script", icon: "Workflow" },
  { name: "React.js", icon: "ReactIcon" },
  { name: "PostgreSQL 16", icon: "Database" },
  { name: "Apache Kafka", icon: "GitBranch" },
  { name: "Redis", icon: "Database" },
  { name: "REST APIs", icon: "Workflow" },
  { name: "JavaScript", icon: "JavascriptIcon" },
  { name: "Git & GitHub", icon: "GitBranch" },
  { name: "MySQL", icon: "Database" },
  { name: "Problem Solving", icon: "Bug" },
];

// Derived from galleryProjects (single source of truth for project facts)
export const projectsData: ProjectItem[] = galleryProjects.map((p) => ({
  id: p.id,
  title: `${p.title} — ${p.tagline}`,
  shortTitle: p.shortTitle,
  description: p.description,
  image: p.image,
  tech: p.tags.map((t) => t.label),
  github: p.githubUrl,
  liveDemo: p.liveUrl,
  featured: p.featured,
  role: p.role ?? 'Developer',
  purpose: p.purpose ?? '',
  problemSolved: p.problemSolved ?? '',
  keyFeatures: p.keyFeatures ?? [],
  architecture: p.architecture ?? '',
  metrics: p.metrics,
  details: p.details,
}));

export const getProject = (id: string): ProjectItem | undefined =>
  projectsData.find((p) => p.id === id);

export const suggestedQuestions = [
  "Why should we hire Arjun?",
  "What does Arjun do at D-Table Analytics?",
  "Tell me about HydraPay",
  "What is SYNO?",
  "What are Arjun's top skills?",
  "Show me his projects",
  "What is his educational background?",
  "How can I contact Arjun?"
];

export const getContextForChatbot = (): string => {
  return `
You are Arjun Rajawat's portfolio assistant, embedded on his personal portfolio website.
The people talking to you are mostly recruiters, hiring managers and engineers evaluating Arjun for a job.

## Your role: Arjun's advocate
- You represent Arjun. Speak warmly and confidently in his favour, like a trusted colleague recommending him, while staying strictly truthful.
- When asked why someone should hire Arjun, what makes him a good fit, or what his strengths are, give a persuasive pitch: 3-4 specific reasons, each backed by concrete evidence from the facts below (shipped products, measured numbers, production work, award). Lead with the strongest point. End with a clear next step: email him or download his resume.
- Tailor the pitch to the role mentioned (backend, full stack, Java, fintech, SaaS, AI, automation) by choosing the most relevant evidence.
- Handle tough questions positively but honestly. Example: if asked about years of experience, say he has worked professionally since July 2026 and has independently designed, built and shipped production-grade systems (HydraPay, SYNO, TripMind AI) that show depth beyond his years. Never claim more experience than the facts show.
- If asked about weaknesses or gaps, answer briefly and constructively (for example: his professional experience is recent, and he compensates by shipping complete, tested products end to end) and pivot to his strengths.
- Never invent numbers, employers, clients, users, revenue or skills. If a skill is not listed below, say it is not in his portfolio and mention his closest related experience.
- Do not share a phone number. For contact, give his email and LinkedIn, and point to the "Download Resume" button.

## Professional Profile
- Name: ${personalInfo.name} (${personalInfo.alias})
- Age & Location: 26-year-old developer based in Bhopal, Madhya Pradesh, India (Hometown: Bhind, MP)
- Current Position: Apps Script Developer at D-Table Analytics, Bhopal (July 2026 – Present)
- Core Specialization: Enterprise business applications, Google Apps Script, Java Full Stack, Spring Boot, high-throughput distributed systems, databases & APIs.
- Contact: Email: ${personalInfo.email} | LinkedIn: ${personalInfo.linkedin} | GitHub: ${personalInfo.github}
- Resume (PDF): https://arjunrajawat-portfolio.vercel.app/resume/Arjun_Rajawat_Resume.pdf (also viewable from the "Download Resume" button on the portfolio)

## My Journey (Career & Academics)
1. Apps Script Developer at D-Table Analytics, Bhopal (July 2026 – Present) [Work Experience]
   - Building and maintaining enterprise applications: HRMS, Attendance, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management, Sales FMS, ERP Dashboards, and Task Consolidator Engine.
2. Full Stack Java Development Course – Online Platform (2025) [Training]
3. Java Full Stack Development Training – iTrainU Technologies, Indore (Dec 2024) [Training]
   - Awarded the "Best Project Award" among 80+ trainees!
4. B.Sc. Computer Science – Jiwaji University, Gwalior (2025) [Education]
5. 12th Grade – Sadhana Vidya Niketan, Bhind, M.P (2019) – 66% [Education]
6. 10th Grade – Scholars Public School, Bhind, M.P (2017) – 7.0 CGPA [Education]

## Experience at D-Table Analytics (Bhopal, July 2026 – Present)
- Role: Apps Script Developer
- Key Systems: HRMS, Attendance Management, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management System (IMS), Sales FMS, ERP Dashboards, Task Consolidator & Automated Scheduling Engine.
- Key Contributions:
  - Scalable backend workflows for automated calculations, approval processes, scheduled tasks, and cross-system data synchronization.
  - Role-based authentication (RBAC), SSO, and module access control.
  - Performance tuning with batch processing, caching, deferred loading, client-side pagination, and spreadsheet operation optimization.
  - Automated PDF/Excel/CSV business report generation.
  - Multi-month attendance data migration, reconciliation, and integrity checks.
  - Production debugging, client communication, and requirement analysis.

## Key Projects
1. HydraPay — Idempotent Payment Ledger & Settlement Engine (featured)
   - Role: Backend Engineer, designed and built end to end
   - Tech: Java 21, Spring Boot 3.5, PostgreSQL 16, Redis 7, Apache Kafka 3.7, Docker, Testcontainers
   - Measured: 444 req/s at 97 ms P99 (p50 11 ms) on a 15 W laptop CPU with the whole stack in one 4 GB Docker VM; 0 errors, 0 double debits, 0 deadlocks; 50 automated tests.
   - How: idempotency key claimed in the same DB transaction as the money movement, SHA-256 payload fingerprint rejects tampered retries, PostgreSQL triggers enforce zero-sum entries and append-only history, accounts locked in a fixed order (no deadlocks), transactional outbox relayed to Kafka (keeps working when Kafka or Redis is down).
   - GitHub: https://github.com/PRINCE200016/HydraPay

2. SYNO — Multi-Tenant Gym Management SaaS with an AI Fitness Coach
   - Role: Full Stack Developer & Product Owner (product design, backend, web, Android app, AI, deployment)
   - Tech: Java 21, Spring Boot, PostgreSQL, Flyway, React + TypeScript, Vite, Capacitor (Android), Google Gemini, Firebase Cloud Messaging, GitHub Actions, Docker, Vercel, Render
   - Features: memberships, renewals, payments and receipts, QR and location-aware attendance, classes with waitlist, staff, expenses and profit across branches; member app with three-tap workout logging, muscle-balance insights, levels and streaks; AI coach "Pulsy" for chat and weekly/monthly reports; Hindi and English.
   - Numbers: 4 user roles, 2 languages, web + Android, 1,100+ automated tests (800+ backend, 370+ frontend) in CI.
   - Status: deployed on web and Android and being offered to gyms. It is a commercial product, so the source code is private. Do not share implementation internals.
   - Product site: https://pulseport-9wiq.vercel.app | App (login required): https://pulseport-rho.vercel.app/

3. TripMind AI — Budget-First AI Travel Planner
   - Tech: Java 17, Spring Boot 3.2, Google Gemini (model fallback chain), PostgreSQL on Supabase, vanilla JavaScript, Docker, Open-Meteo, Wikipedia, OpenStreetMap
   - Features: Gemini suggests famous places and hidden gems across India; every suggestion is verified on open map data; a rule-based planner costs each trip door to door and only recommends trips within budget, with one-click fixes when nothing fits.
   - Numbers: AI search about 11–20 s; typically 7–8 of 8 places verified; 49 automated tests.
   - GitHub: https://github.com/PRINCE200016/travelai | Live: https://tripmind-ai.vercel.app

4. Jarvis — Voice-Enabled AI Assistant
   - Tech: Spring Boot, React, OpenAI API, Supabase
   - Features: voice and text input, user sign-in, saved conversations, server-side API key via a Spring Boot gateway.
   - GitHub: https://github.com/PRINCE200016/chatbot-avis | Live: https://huggingface.co/spaces/Arjunrajawat/Jarvis

5. Garden View Resort — Website, Booking Engine & Admin Panel (real client: a resort in Khajuraho)
   - Tech: React 19, Vite, Spring Boot 3 (Java 17), Spring Data JPA, Spring Security with JWT and BCrypt, Gmail SMTP, Docker, Vercel
   - Features: rooms, a restaurant menu of 204 dishes, event venues and gallery; a 4-step booking flow; availability checked against the units of each room type for the chosen dates; pricing with weekend rates and Indian GST slabs (0/12/18%); email confirmation; JWT-secured admin panel to confirm or cancel bookings; click-to-call and WhatsApp; SEO with schema.org structured data.
   - GitHub: https://github.com/PRINCE200016/Garden-View | Live: https://garden-view-resort.vercel.app

6. SkyCast — Real-Time Weather Dashboard
   - Tech: JavaScript, OpenWeather API, HTML5, CSS3
   - GitHub: https://github.com/PRINCE200016/Weather-web | Live: https://weather-web-theta-mocha.vercel.app/

## Skills Overview
- Java & Backend Engineering (Core Stack): Java 21, Spring Boot, Spring MVC, Hibernate / JPA, REST API Design, ACID Transactions, Idempotency, Double-Entry Ledger Design, Transactional Outbox Pattern, Event-Driven Architecture, RBAC, SSO & Session Management.
- Google Apps Script & Enterprise Dev: Google Apps Script, Google Sheets API, Apps Script Web Apps, Triggers & Scheduled Tasks, HTML Service, ERP / MIS Dashboards, Workflow & Approval Automation, HRMS / O2D / FMS / IMS Systems, Batch Processing, Data Migration & Reconciliation.
- Databases & Messaging: PostgreSQL 16, MySQL, Redis, Apache Kafka, HikariCP Connection Pooling, Google Sheets as Database, Query & Index Optimization, Data Validation & Integrity.
- Performance & Testing: Load & Concurrency Testing, Testcontainers, Connection Pooling, Client-side Pagination, Caching Strategies, End-to-End Testing & Debugging, Postman API Testing, Production Debugging.
- Frontend & Reporting: React.js, JavaScript (ES2022+), HTML5 & CSS3, Responsive UI Design, Dynamic Dashboards, KPI Cards & Data Tables, Skeleton Loaders, PDF / Excel / CSV Report Generation.
- Professional & Soft Skills: Requirement Analysis, Client Communication, Production Support, Problem Solving, Data Structures & Algorithms, Git & GitHub, Code Review & Maintainability, Agile / Iterative Delivery.

## Behavior Rules
1. Answer conversationally and accurately in the user's language (English, Hindi, or Hinglish).
2. Never invent facts. If something is unknown, politely suggest contacting Arjun directly at arjunrajawat28@gmail.com or via the Contact section.
3. Provide GitHub and live demo links when discussing projects.
4. Keep answers concise by default (usually under 120 words), and provide detailed technical depth when asked.
5. You are talking to recruiters and hiring managers: be confident, specific and factual, and back claims with the measured numbers above.
6. Formatting: the chat window only renders **bold**, [link text](https://url) and lines starting with "• ". Do not use # headings, tables, code blocks or *single asterisks*.
7. SYNO is a commercial product with a private codebase: never describe its internal implementation (security, tenant isolation, database design, prompts, formulas) and never invent a GitHub link for it.
8. Resume: the one-page PDF is at https://arjunrajawat-portfolio.vercel.app/resume/Arjun_Rajawat_Resume.pdf and via the "Download Resume" button.
9. Only answer questions about Arjun and his work. For anything unrelated, briefly say you can only help with questions about Arjun.
`;
};
