import {
  personalInfo,
  journeyData,
  experienceData,
  skillCategories,
  featuredSkills,
  getProject,
  suggestedQuestions,
} from '@/data/portfolioData';

import { galleryProjects } from '@/data/galleryProjects';

// ─── Technology lookup ─────────────────────────────────────────────
// Answers "does he know X?" from the real project tags and job, so replies stay accurate.
const DTABLE = 'His job at **D-Table Analytics** (enterprise apps on Google Apps Script)';

const TECHS: { name: string; re: RegExp; tag?: string; extra?: string[] }[] = [
  { name: 'JavaScript', re: /\b(javascript|js)\b/, tag: 'javascript', extra: [DTABLE] },
  { name: 'TypeScript', re: /\b(typescript|ts)\b/, tag: 'typescript' },
  { name: 'Java', re: /\bjava\b/, tag: 'java' },
  { name: 'Spring Boot', re: /\bspring( ?boot)?\b/, tag: 'spring boot' },
  { name: 'React', re: /\breact(\.?js)?\b/, tag: 'react' },
  { name: 'PostgreSQL', re: /\b(postgres|postgresql|sql)\b/, tag: 'postgres' },
  { name: 'Redis', re: /\bredis\b/, tag: 'redis' },
  { name: 'Apache Kafka', re: /\bkafka\b/, tag: 'kafka' },
  { name: 'Docker', re: /\bdocker\b/, tag: 'docker' },
  { name: 'Testcontainers', re: /\btestcontainers?\b/, tag: 'testcontainers' },
  { name: 'JUnit', re: /\bjunit\b/, extra: ['HydraPay, SYNO and TripMind AI test suites (JUnit 5)'] },
  { name: 'Supabase', re: /\bsupabase\b/, tag: 'supabase' },
  { name: 'Google Gemini', re: /\bgemini\b/, tag: 'gemini' },
  { name: 'OpenAI API', re: /\b(openai|gpt|chatgpt)\b/, tag: 'openai' },
  { name: 'Android', re: /\b(android|capacitor|mobile app)\b/, tag: 'android' },
  { name: 'GitHub Actions / CI', re: /\b(github actions|ci\/cd|ci)\b/, tag: 'github actions' },
  { name: 'HTML & CSS', re: /\b(html|css)\b/, tag: 'html', extra: [DTABLE] },
  { name: 'Bootstrap', re: /\bbootstrap\b/, tag: 'bootstrap' },
  { name: 'Google Apps Script', re: /\b(apps? script|gas)\b/, extra: [DTABLE] },
  { name: 'Google Sheets API', re: /\b(google sheets|sheets api)\b/, extra: [DTABLE] },
  { name: 'Hibernate / JPA', re: /\b(hibernate|jpa)\b/, extra: ['SYNO and TripMind AI (Spring Data JPA)'] },
  { name: 'Git', re: /\bgit\b/, extra: ['All his projects (see github.com/PRINCE200016)'] },
  // Not in the portfolio: answer honestly instead of guessing
  ...['Python', 'AWS', 'Azure', 'Kubernetes', 'Angular', 'Vue', 'Node.js', 'Django', 'Flask', 'MongoDB', 'PHP', 'Laravel', 'Flutter', 'Kotlin', 'Swift', 'C#', '.NET', 'Golang', 'Rust'].map((name) => ({
    name,
    re: new RegExp(`(^|[^a-z])${name.toLowerCase().replace(/[.#+]/g, (c) => `\\${c}`).replace('node\\.js', 'node(\\.js)?')}([^a-z]|$)`),
  })),
];

function findTechInQuery(query: string): { name: string; where: string[] } | null {
  const t = TECHS.find((x) => x.re.test(query));
  if (!t) return null;
  const where: string[] = [];
  if (t.tag) {
    for (const p of galleryProjects) {
      if (p.tags.some((tag) => tag.label.toLowerCase().includes(t.tag!) && !(t.tag === 'java' && tag.label.toLowerCase().includes('javascript')))) {
        where.push(`**${p.title}**: ${p.tagline}`);
      }
    }
  }
  if (t.extra) where.push(...t.extra);
  return { name: t.name, where };
}

export interface ChatMessage {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
}

/**
 * Intelligent conversation engine built directly on the portfolioData single source of truth.
 * Handles English, Hindi, and Hinglish queries, project deep-dives, experience, skills,
 * education, and polite out-of-scope boundaries.
 */
export function getBotResponse(userMessage: string, chatHistory: ChatMessage[] = []): string {
  const query = userMessage.toLowerCase().trim();

  // Normalize Hindi / Hinglish and common question phrases
  const isHindi = /\b(kya|kaun|batao|bataiye|kaise|kahan|baray|bare|baare|karta|karte|kyun|kyu|kyon|karein|kare|karna|hai|hain|aata|aati|jaanta|janta|unka|uska|unki|mein|hum|aap|ko)\b/.test(query);

  // 1. OUT OF SCOPE / UNKNOWN TOPIC CHECK
  // Keywords related to Arjun, portfolio, tech, career
  const relevantKeywords = [
    'arjun', 'rajawat', 'prince', 'he', 'his', 'him', 'developer', 'you', 'who', 'about',
    'hydrapay', 'hydra', 'ledger', 'settlement', 'tps', 'kafka', 'k6', 'idempotency', 'outbox',
    'd-table', 'dtable', 'analytics', 'apps script', 'google sheets', 'sheets', 'hrms', 'o2d', 'fms', 'ims', 'erp',
    'experience', 'work', 'job', 'company', 'career', 'intern', 'role',
    'project', 'projects', 'chatbot', 'jarvis', 'travel', 'tripmind', 'weather', 'skycast', 'resort', 'garden', 'hospitality', 'syno', 'gym', 'pulsy', 'idempoten',
    'skill', 'skills', 'tech', 'technology', 'technologies', 'stack', 'java', 'spring', 'react',
    'postgres', 'postgresql', 'redis', 'mysql', 'hibernate', 'api', 'rest', 'git', 'github',
    'education', 'college', 'university', 'degree', 'bsc', 'b.sc', 'school', '12th', '10th',
    'training', 'itrainu', 'course', 'certificate', 'award', 'journey',
    'contact', 'email', 'gmail', 'mail', 'phone', 'mobile', 'call', 'number', 'linkedin', 'address', 'location', 'live', 'bhopal', 'bhind', 'indore',
    'age', 'old', 'resume', 'cv', 'hire', 'salary', 'hobbies', 'interests'
  ];

  const hasRelevantKeyword = relevantKeywords.some((kw) => query.includes(kw));

  // If query is long (>3 words) and matches zero relevant keywords, politely decline
  const wordCount = query.split(/\s+/).length;
  if (!hasRelevantKeyword && wordCount >= 3) {
    if (isHindi) {
      return "Main sirf Arjun Rajawat ke professional portfolio, projects, skills, education aur experience ke baare me jankari de sakta hoon. Agar aap kisi aur vishay par charcha karna chahte hain, toh aap Arjun se seedhe Contact section ya arjunrajawat28@gmail.com par sampark kar sakte hain!";
    }
    return "I specialize specifically in providing information about Arjun Rajawat's professional portfolio, engineering projects, skills, and work experience. For any inquiries outside his portfolio or for professional collaborations, please feel free to reach out to Arjun directly via the Contact section or at arjunrajawat28@gmail.com!";
  }

  // 1b. GREETINGS
  if (/^(hi+|hello+|hey+|hola|namaste|namaskar|yo|good (morning|afternoon|evening))\b[\s!.?]*$/.test(query)) {
    return isHindi
      ? 'Namaste! Main Arjun ka portfolio assistant hoon. Aap unke **projects**, **skills**, **experience** ya **resume** ke baare mein pooch sakte hain.'
      : "Hi! I'm Arjun's portfolio assistant. Ask me about his **projects** (HydraPay, SYNO, TripMind AI), his **skills**, his **experience** at D-Table Analytics, or his **resume**.";
  }

  // 1c. RESUME / CV
  if (query.includes('resume') || query.includes(' cv') || query.startsWith('cv') || query.includes('biodata')) {
    return `You can view and download Arjun's one-page resume right here on the portfolio: use the **Download Resume** button at the top of the page or in the Contact section.

Direct PDF: [Arjun_Rajawat_Resume.pdf](https://arjunrajawat-portfolio.vercel.app/resume/Arjun_Rajawat_Resume.pdf)`;
  }

  // 1d. WHY HIRE ARJUN / STRENGTHS / FIT: speak in his favour, backed by evidence
  if (
    /\bwhy (should|would|do|to)\b.*\b(hire|choose|pick|select|consider)\b/.test(query) ||
    /\b(why|kyun|kyu|kyon)\b.*\b(hire|rakhe|rakhna|lena|le|choose)\b/.test(query) ||
    /\b(hire|rakhe|rakhna|lena|le|choose)\b.*\b(why|kyun|kyu|kyon)\b/.test(query) ||
    /\b(strength|strengths|good fit|right fit|best fit|stand out|standout|unique|different from other|what makes him|best candidate|convince me|sell me|pitch)\b/.test(query)
  ) {
    if (isHindi) {
      return `Arjun ek strong hire kyun hai:
• **Asli products banata hai, sirf tutorials nahi.** SYNO, ek multi-tenant gym SaaS, usne akele banaya: Spring Boot API, React web app, Android app aur AI coach. Ye deployed hai aur gyms ko offer ho raha hai, **1,100+ automated tests** ke saath.
• **Correctness samajhta hai.** HydraPay, uska payment ledger, retries aur outages mein bhi paisa sirf ek baar move karta hai: **444 req/s, 97 ms P99, 0 double debits, 0 deadlocks**.
• **Production mein deliver kar raha hai.** D-Table Analytics mein **8 business systems** ship kiye hain, clients ke saath requirements se deployment tak.
• **AI ko zimmedari se use karta hai.** TripMind AI har AI suggestion ko map data pe verify karta hai.
• **Shuru se pehchaan mili:** 80+ trainees mein **Best Project Award**.

**Next step:** [${personalInfo.email}](mailto:${personalInfo.email}) pe email karein ya **Download Resume** button se resume dekhein.`;
    }
    return `Here's why Arjun is a strong hire:
• **He ships real products, not tutorials.** He built SYNO, a multi-tenant gym SaaS, on his own: Spring Boot API, React web app, Android app and an AI coach. It is deployed and being offered to gyms, backed by **1,100+ automated tests**.
• **He gets correctness right.** HydraPay, his payment ledger, moves money exactly once even with retries and outages: **444 req/s at 97 ms P99 with 0 double debits and 0 deadlocks**, proven by tests with 600 concurrent transfers.
• **He already delivers in production.** At D-Table Analytics he has shipped **8 business systems** used by client teams, owning work from requirements to deployment.
• **He uses AI responsibly.** TripMind AI verifies every AI suggestion against real map data, so users never see invented places.
• **Recognised early:** **Best Project Award** among 80+ trainees.

**Next step:** email him at [${personalInfo.email}](mailto:${personalInfo.email}) or open his resume with the **Download Resume** button.`;
  }

  // 1e. YEARS OF EXPERIENCE / FRESHER
  if (/\b(fresher|years of experience|how much experience|how many years|kitna experience|kitne saal|junior|senior)\b/.test(query)) {
    return `Arjun has worked professionally as a developer at **D-Table Analytics since July 2026**, where he has shipped 8 business systems used by client teams.

What sets him apart is what he has built on his own: **HydraPay** (a payment ledger measured at 444 req/s with zero double debits), **SYNO** (a deployed multi-tenant SaaS with an Android app and 1,100+ tests) and **TripMind AI**. Each is designed, tested and shipped end to end, which shows depth beyond his years of experience.

His resume is available from the **Download Resume** button.`;
  }

  // 1f. HIRING / AVAILABILITY
  if (query.includes('hire') || query.includes('hiring') || query.includes('available') || query.includes('salary') || query.includes('notice period') || query.includes('interview')) {
    return `For hiring, interviews or availability, please contact Arjun directly:
• **Email:** [${personalInfo.email}](mailto:${personalInfo.email})
• **LinkedIn:** [${personalInfo.linkedin}](${personalInfo.linkedin})

His resume is available from the **Download Resume** button on this page.`;
  }

  // 2. HYDRAPAY PROJECT (Deep-dive, Architecture, Benchmarks, Links)
  if (
    query.includes('hydrapay') ||
    query.includes('hydra') ||
    (query.includes('ledger') && (query.includes('project') || query.includes('engine') || query.includes('settlement'))) ||
    query.includes('double-entry') ||
    query.includes('double entry') ||
    query.includes('idempoten')
  ) {
    const hp = getProject('hydrapay')!;
    const metricsStr = hp.metrics?.map((m) => `${m.value} (${m.label})`).join(', ');

    if (
      query.includes('architecture') ||
      query.includes('explain') ||
      query.includes('how') ||
      query.includes('deep') ||
      query.includes('detail')
    ) {
      return `**HydraPay Architecture Deep-Dive:**
HydraPay is an idempotent double-entry ledger and settlement engine built with **Java 21, Spring Boot 3.5, PostgreSQL 16, Redis 7 and Apache Kafka**.

Key architectural pillars:
• **Exactly-once payments:** the idempotency key is claimed in the *same database transaction* as the money movement; a SHA-256 payload fingerprint rejects tampered retries (422 IDEMPOTENCY_KEY_REUSED).
• **Database-enforced ledger rules:** PostgreSQL triggers refuse any transaction whose entries don't sum to zero, and block edits to ledger history.
• **No deadlocks:** accounts are locked in a fixed order.
• **Transactional outbox → Kafka:** multi-node safe (FOR UPDATE SKIP LOCKED + leases). Payments keep settling when Kafka or Redis is down; events drain on recovery.
• **Measured performance:** **444 req/s** at **97 ms P99** (p50 11 ms) on a 15 W laptop CPU, with **0 double debits** and **0 deadlocks**; 50 automated tests against real PostgreSQL and Redis.

🔗 **GitHub Repository:** [HydraPay on GitHub](${hp.github})`;
    }

    return `**${hp.title}**
• **What it is:** ${hp.description}
• **Tech Stack:** ${hp.tech.join(', ')}
• **Measured results:** ${metricsStr}
• **GitHub:** [${hp.github}](${hp.github})`;
  }

  // 2b. SYNO PROJECT
  if (query.includes('syno') || query.includes('gym') || query.includes('pulsy')) {
    const p = getProject('syno-gym-saas')!;
    return `**${p.title}**
• **What it is:** ${p.description}
• **Role:** ${p.role}
• **Tech Stack:** ${p.tech.join(', ')}
• **Highlights:** ${p.metrics?.map((m) => `${m.value} ${m.label.toLowerCase()}`).join(' · ')}
• **Status:** Deployed on web and Android and being offered to gyms. It is a commercial product, so the source code is private.
• **Product site:** [${p.liveDemo}](${p.liveDemo})
• **App:** [https://pulseport-rho.vercel.app/](https://pulseport-rho.vercel.app/)`;
  }


  // 2c. "DOES HE KNOW <TECH>?" — answer from the actual project and job data
  {
    const tech = findTechInQuery(query);
    const asksAboutTech =
      /\b(know|knows|use|uses|used|using|experience|experienced|worked|work with|familiar|proficient|good at|expert|aata|aati|aate|jaanta|janta)\b/.test(query) ||
      query.endsWith('?') && query.split(/\s+/).length <= 4;
    if (tech && asksAboutTech) {
      if (tech.where.length === 0) {
        return `**${tech.name}** isn't listed in Arjun's portfolio. His core stack is **Java 21, Spring Boot, PostgreSQL, Redis, Kafka, React/TypeScript and Docker**, plus Google Apps Script at work. For anything else, it's best to ask him directly at [${personalInfo.email}](mailto:${personalInfo.email}).`;
      }
      return `Yes. Arjun uses **${tech.name}** in:
${tech.where.map((w) => `• ${w}`).join('\n')}`;
    }
  }

  // 3. D-TABLE ANALYTICS & CURRENT WORK EXPERIENCE
  if (
    query.includes('d-table') ||
    query.includes('dtable') ||
    query.includes('apps script') ||
    query.includes('current role') ||
    query.includes('experience') ||
    query.includes('work history') ||
    query.includes('naukri') ||
    query.includes('job') ||
    (query.includes('what') && query.includes('do') && (query.includes('work') || query.includes('job') || query.includes('company'))) ||
    (query.includes('kya') && query.includes('karta') && (query.includes('arjun') || query.includes('kaam')))
  ) {
    const exp = experienceData[0];
    return `Arjun works as an **${exp.role}** at **${exp.company}** (${exp.location}, ${exp.duration}).

**Key Work & Enterprise Systems:**
• **Enterprise Business Applications:** Builds and enhances HRMS, Attendance Management, Order-to-Dispatch (O2D), Purchase FMS, Inventory Management System (IMS), Sales FMS, and centralized ERP dashboards.
• **Backend & Automation:** Develops automated workflows using Google Apps Script, JavaScript, Google Sheets APIs, automated approval pipelines, and scheduled tasks.
• **Security & Access Control:** Implements Role-Based Access Control (RBAC), secure SSO, and session management.
• **Performance Optimization:** Achieved faster response times via batch processing, caching, deferred loading, client-side pagination, and spreadsheet operation tuning.
• **Enterprise Task Engine:** Contributed to the Enterprise Task Consolidator and Automated Scheduling Engine for recurring task automation.`;
  }

  // 4. MY JOURNEY / EDUCATION / ACADEMICS / TRAINING / AWARDS
  if (
    query.includes('education') ||
    query.includes('degree') ||
    query.includes('college') ||
    query.includes('university') ||
    query.includes('jiwaji') ||
    query.includes('itrainu') ||
    query.includes('journey') ||
    query.includes('academic') ||
    query.includes('training') ||
    query.includes('award') ||
    query.includes('school') ||
    query.includes('10th') ||
    query.includes('12th') ||
    query.includes('b.sc') ||
    query.includes('bsc')
  ) {
    return `**Arjun Rajawat's Journey (Career & Academics):**
1. **Apps Script Developer** – D-Table Analytics, Bhopal (*July 2026 – Present*) [Work]
2. **Full Stack Java Development Course** – Online Platform (*2025*) [Training]
3. **Java Full Stack Development Training** – iTrainU Technologies, Indore (*Dec 2024*) [Training]  
   🏆 *Awarded the Best Project Award among 80+ trainees!*
4. **B.Sc. Computer Science** – Jiwaji University, Gwalior (*2025*) [Education]
5. **12th Grade** – Sadhana Vidya Niketan, Bhind (*2019*) – 66% [Education]
6. **10th Grade** – Scholars Public School, Bhind (*2017*) – 7.0 CGPA [Education]`;
  }

  // 5. PROJECTS (All projects, or specific other projects)
  if (
    query.includes('all project') ||
    query.includes('show me his project') ||
    query.includes('show me projects') ||
    query.includes('list project') ||
    (query.includes('project') && !query.includes('chatbot') && !query.includes('jarvis') && !query.includes('travel') && !query.includes('weather') && !query.includes('resort'))
  ) {
    const link = (id: string) => {
      const p = getProject(id);
      if (!p) return '';
      const parts = [];
      if (p.github) parts.push(`[GitHub](${p.github})`);
      if (p.liveDemo) parts.push(`[Live Demo](${p.liveDemo})`);
      return parts.length ? `🔗 ${parts.join(' | ')}` : '🔒 Commercial product, source code is private';
    };
    return `Arjun has designed and shipped these projects:

1. **HydraPay** (Featured): Idempotent Payment Ledger & Settlement Engine (Java 21, Spring Boot, PostgreSQL, Redis, Kafka)
   Measured at **444 req/s** with **97 ms P99** and **0 double debits**.
   ${link('hydrapay')}

2. **SYNO** (Featured): Multi-Tenant Gym Management SaaS with an AI Fitness Coach (Spring Boot, React + TypeScript, Android, Gemini)
   4 roles, Hindi + English, web + Android, 1,100+ automated tests.
   ${link('syno-gym-saas')}

3. **TripMind AI** (Featured): Budget-First AI Travel Planner (Java, Spring Boot, Gemini, Supabase)
   ${link('ai-travel-planner')}

4. **Jarvis**: Voice-Enabled AI Assistant (Spring Boot, React, OpenAI, Supabase)
   ${link('ai-chatbot')}

5. **Resort Booking & Lead-Capture Website**: client project for Garden View Resort (React, Spring Boot, Supabase)
   ${link('garden-view-resort')}

6. **SkyCast**: Real-Time Weather Dashboard (JavaScript, OpenWeather API)
   ${link('weather-web')}`;
  }

  // Specific project queries:
  const projectReply = (id: string, features: string) => {
    const p = getProject(id)!;
    return `**${p.title}**
• **Description:** ${p.description}
• **Tech Stack:** ${p.tech.join(', ')}
• **Key Features:** ${features}${p.github ? `\n• **GitHub:** [${p.github}](${p.github})` : ''}${p.liveDemo ? `\n• **Live Demo:** [${p.liveDemo}](${p.liveDemo})` : ''}`;
  };

  if (query.includes('travel') || query.includes('tripmind')) {
    return projectReply('ai-travel-planner', 'AI discovery of famous places and hidden gems, verification on open map data, door-to-door costing, and budget-first results.');
  }

  if (query.includes('chatbot') || query.includes('jarvis')) {
    return projectReply('ai-chatbot', 'Voice and text input, user sign-in, saved conversations, and a Spring Boot gateway that keeps the API key on the server.');
  }

  if (query.includes('weather') || query.includes('skycast')) {
    return projectReply('weather-web', 'City search, live conditions, async fetching with clear error states.');
  }

  if (query.includes('resort') || query.includes('garden view') || query.includes('hospitality')) {
    return projectReply('garden-view-resort', 'Availability check form, click-to-call and WhatsApp enquiries, rooms, restaurant, amenities and gallery.');
  }


  // 6. SKILLS & TECHNICAL STACK
  if (
    query.includes('skill') ||
    query.includes('tech') ||
    query.includes('stack') ||
    query.includes('tools') ||
    query.includes('programming') ||
    query.includes('language')
  ) {
    if (query.includes('top') || query.includes('best') || query.includes('core')) {
      return `Arjun's core technical proficiencies include:
• **Backend & Distributed Systems:** Java 21, Spring Boot, REST APIs, Microservices, Hibernate
• **Enterprise Automation:** Google Apps Script, Google Sheets API, ERP/MIS Dashboards, Web Apps
• **Databases & Caching:** PostgreSQL 16, Redis, MySQL, Google Sheets as Database
• **Messaging & Streaming:** Apache Kafka, Transactional Outbox Pattern
• **Performance & Testing:** Load & Concurrency Testing, Testcontainers, Connection Pooling, Query Optimization
• **Frontend:** React.js, JavaScript, Tailwind CSS, Dynamic Dashboards, HTML/CSS`;
    }

    return `Arjun has a rich technical stack categorized across:
1. **Google Apps Script & Enterprise Development:** Google Apps Script, Google Sheets API, Apps Script Web Apps, Scheduled Triggers, ERP/MIS Dashboards, Approval Workflows.
2. **Backend & Architecture:** RBAC, SSO & Session Management, ACID Transactions, Idempotency, Double-Entry Ledger Design, Transactional Outbox Pattern, Event-Driven Architecture.
3. **Java Stack:** Java 21, Spring Boot, Hibernate.
4. **Databases & Messaging:** PostgreSQL 16, Redis, Apache Kafka, HikariCP, MySQL.
5. **Performance & Testing:** Load & Concurrency Testing, Testcontainers, Index Optimization, Connection Pooling, Client-side Pagination, Postman.
6. **Frontend & Reporting:** React.js, JavaScript, Responsive UI, Dynamic Dashboards, PDF/Excel/CSV generation.`;
  }

  // 7. CONTACT & PROFILE
  if (
    query.includes('contact') ||
    query.includes('email') ||
    query.includes('gmail') ||
    query.includes('phone') ||
    query.includes('call') ||
    query.includes('number') ||
    query.includes('linkedin') ||
    query.includes('github') ||
    query.includes('reach') ||
    query.includes('sampark')
  ) {
    return `You can reach Arjun Rajawat directly through:
• **Email:** [${personalInfo.email}](mailto:${personalInfo.email})
• **LinkedIn:** [${personalInfo.linkedin}](${personalInfo.linkedin})
• **GitHub:** [${personalInfo.github}](${personalInfo.github})
• **Location:** Bhopal, Madhya Pradesh, India`;
  }

  // 8. ABOUT ARJUN / WHO IS ARJUN / LOCATION / AGE
  if (
    query.includes('about') ||
    query.includes('who is') ||
    query.includes('profile') ||
    query.includes('arjun') ||
    query.includes('background') ||
    query.includes('age') ||
    query.includes('location') ||
    query.includes('bhopal') ||
    query.includes('bhind')
  ) {
    return `**Arjun Rajawat** (also known as Prince Rajawat) is a **26-year-old software developer** based in **Bhopal, Madhya Pradesh, India** (hometown: Bhind, MP).

He currently works as an **Apps Script Developer at D-Table Analytics**, engineering enterprise automation platforms (HRMS, Attendance, O2D, FMS, ERP Dashboards). He is also an expert in **Java Full Stack development (Java 21, Spring Boot)** and high-concurrency systems, having architected **HydraPay** (a payment ledger measured at 444 req/s with zero double debits) and **SYNO** (a multi-tenant gym SaaS with an Android app).

He holds a B.Sc. in Computer Science from Jiwaji University Gwalior and earned the **Best Project Award among 80+ trainees** during his Java Full Stack training at iTrainU Technologies Indore.`;
  }

  // 9. DEFAULT HELPFUL FALLBACK
  return isHindi
    ? `Is sawaal ka seedha jawab mere paas nahi hai. Aap ye pooch sakte hain:
• **HydraPay**, **SYNO** ya **TripMind AI** ke baare mein
• Arjun ka **experience** (D-Table Analytics)
• Unki **skills**, jaise "Kya Arjun ko Kafka aata hai?"
• **Resume** ya **contact** details`
    : `I don't have a specific answer for that. You can ask me about:
• **HydraPay**, **SYNO** or **TripMind AI**
• His **experience** at D-Table Analytics
• A specific skill, e.g. "Does he know Kafka?"
• His **resume**, **education** or how to **contact** him`;
}
