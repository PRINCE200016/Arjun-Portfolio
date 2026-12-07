// ─── Project Data ───────────────────────────────────────────────────
// Canonical source for the Projects section and the case-study modal.
// Facts for HydraPay, SYNO and TripMind come from the README files in
// docs/project-assets/<project>/ (kept out of public/ so they are not served).
// Keep numbers in sync with those files.

export interface GalleryTag {
  label: string;
  color: string;
}

export interface GalleryImage {
  src: string;
  alt: string;
  /** 'mobile' images are shown in a phone-shaped frame */
  device?: 'desktop' | 'mobile';
}

export interface GalleryProject {
  id: string;
  title: string;
  shortTitle: string;
  /** One-line positioning shown under the title, e.g. "Payment Ledger & Settlement Engine" */
  tagline: string;
  /** Short domain label, e.g. "FinTech · Backend" */
  category: string;
  /** Shown as a status chip, e.g. "Live", "Open Source", "In market" */
  status?: string;
  year?: string;
  featured?: boolean;
  description: string;
  longDescription: string;
  image: string;
  gallery?: GalleryImage[];
  tags: GalleryTag[];
  role?: string;
  client?: string;
  purpose?: string;
  problemSolved?: string;
  architecture?: string;
  liveUrl?: string;
  /** Label for the live link button (defaults to "Live") */
  liveLabel?: string;
  /** Extra link, e.g. the product app next to a showcase site */
  appUrl?: string;
  appLabel?: string;
  githubUrl?: string;
  /** Shown instead of a code link when the repository is private */
  privateNote?: string;
  metrics?: { label: string; value: string }[];
  keyFeatures?: string[];
  details?: string[];
}

const HP = '/images/projects/hydrapay';
const SY = '/images/projects/syno';
const TM = '/images/projects/tripmind-ai';

export const galleryProjects: GalleryProject[] = [
  // ── 1. HydraPay ──────────────────────────────────────────────────
  {
    id: 'hydrapay',
    title: 'HydraPay',
    shortTitle: 'HydraPay',
    tagline: 'Idempotent Payment Ledger & Settlement Engine',
    category: 'FinTech · Distributed Backend',
    status: 'Open Source',
    year: '2026',
    featured: true,
    role: 'Backend Engineer: designed and built it end to end',
    purpose:
      'Move money between accounts exactly once, even when clients retry, services crash, or Kafka and Redis go down, with a ledger that always balances to zero.',
    problemSolved:
      'Payment systems fail in subtle ways: a timed-out request is retried and the customer is charged twice, concurrent transfers deadlock or overdraw an account, and events are lost between the database and the message broker. HydraPay makes each of these impossible by design and proves it with live correctness scenarios and 50 automated tests against real PostgreSQL and Redis.',
    description:
      'Double-entry ledger and settlement engine in Java 21 and Spring Boot with exactly-once payments, database-enforced ledger rules, and a transactional outbox to Kafka. Measured at 444 req/s with 97 ms P99, and zero double debits.',
    longDescription:
      'HydraPay is a payment ledger that guarantees money moves exactly once. The idempotency key is claimed in the same database transaction as the money movement, and a SHA-256 payload fingerprint rejects tampered retries. PostgreSQL triggers refuse any transaction whose entries do not sum to zero and block edits to ledger history. Accounts are locked in a fixed order, so concurrent transfers never deadlock. Settlement events go through a transactional outbox to Kafka; payments keep settling when Kafka or Redis is down and events drain automatically on recovery. An operations console shows live throughput, latency, reconciliation and the outbox.',
    architecture:
      'Spring Boot 3.5 (Java 21) REST API → PostgreSQL 16 as the source of truth for balances, entries and idempotency, with triggers enforcing zero-sum entries and append-only history. Redis 7 as a fast idempotency front cache (safe to lose). Transactional outbox relayed to Apache Kafka 3.7 (KRaft), multi-node safe with FOR UPDATE SKIP LOCKED and leases. Docker Compose + nginx; Testcontainers integration tests; OpenAPI docs.',
    image: `${HP}/02-overview-dashboard.png`,
    gallery: [
      { src: `${HP}/02-overview-dashboard.png`, alt: 'HydraPay live operations dashboard with throughput chart, latency and settlement metrics' },
      { src: `${HP}/10-live-demo-scenarios.png`, alt: 'Four live correctness scenarios all passing' },
      { src: `${HP}/06-transfer-idempotent-replay.png`, alt: 'Retried payment replayed safely; money moved only once' },
      { src: `${HP}/07-transfer-tampering-rejected.png`, alt: 'Tampered retry rejected with IDEMPOTENCY_KEY_REUSED' },
      { src: `${HP}/08-transaction-double-entry-legs.png`, alt: 'Double-entry transaction legs netting to zero' },
      { src: `${HP}/09-ledger-reconciliation.png`, alt: 'Ledger reconciliation passed with zero discrepancies' },
      { src: `${HP}/04-account-statement.png`, alt: 'Account statement showing debit and credit entries with running balance' },
      { src: `${HP}/11-event-outbox-kafka.png`, alt: 'Transactional outbox events published to Kafka' },
      { src: `${HP}/13-api-docs-swagger.png`, alt: 'HydraPay REST API documentation in Swagger UI' },
      { src: `${HP}/12-overview-dark-mode.png`, alt: 'HydraPay dashboard in dark mode' },
      { src: `${HP}/14-mobile-view.png`, alt: 'HydraPay dashboard on mobile', device: 'mobile' },
    ],
    tags: [
      { label: 'Java 21', color: '#F8981D' },
      { label: 'Spring Boot 3.5', color: '#68BD45' },
      { label: 'PostgreSQL 16', color: '#5B8FC9' },
      { label: 'Redis 7', color: '#E5534B' },
      { label: 'Apache Kafka', color: '#D8D0C5' },
      { label: 'Testcontainers', color: '#19C3B1' },
      { label: 'Docker', color: '#2496ED' },
    ],
    githubUrl: 'https://github.com/PRINCE200016/HydraPay',
    metrics: [
      { label: 'Throughput', value: '444 req/s' },
      { label: 'P99 latency', value: '97 ms' },
      { label: 'Double debits', value: '0' },
      { label: 'Automated tests', value: '50' },
    ],
    keyFeatures: [
      'Exactly-once payments: idempotency key claimed in the same DB transaction as the money movement',
      'SHA-256 payload fingerprint rejects tampered retries (422 IDEMPOTENCY_KEY_REUSED)',
      'PostgreSQL triggers enforce zero-sum entries and block edits to ledger history',
      'Deadlock-free concurrency by locking accounts in a fixed order',
      'Transactional outbox relayed to Kafka; survives Kafka and Redis outages',
      'Operations console: live throughput, reconciliation, outbox and runnable demo scenarios',
    ],
    details: [
      'Measured 444 req/s at 97 ms P99 (p50 11 ms) with 16 concurrent clients on a 15 W laptop CPU, with the whole stack in one 4 GB Docker VM: 0 errors, 0 double debits, 0 deadlocks, and the ledger balanced after 117,000+ entries.',
      'Wrote 50 automated tests against real PostgreSQL and Redis via Testcontainers, including 600 concurrent transfers, a 16-way duplicate-request storm and database-trigger tests.',
      'Verified failure modes end to end: with Kafka down, payments still settle and events drain on recovery; with Redis down, payments still settle exactly once.',
      'Made the outbox relay safe to run on several nodes using FOR UPDATE SKIP LOCKED with leases, so events are published once without a coordinator.',
    ],
  },

  // ── 2. SYNO ──────────────────────────────────────────────────────
  {
    id: 'syno-gym-saas',
    title: 'SYNO',
    shortTitle: 'SYNO',
    tagline: 'Multi-Tenant Gym Management SaaS with an AI Fitness Coach',
    category: 'B2B SaaS · Full Stack + Mobile',
    status: 'Deployed',
    year: '2026',
    featured: true,
    role: 'Full Stack Developer & Product Owner',
    purpose:
      'Give Indian gym owners one place to run every branch (members, payments, renewals, attendance, staff and profit) and give their members an app that makes training a habit.',
    problemSolved:
      'Gyms run on registers, spreadsheets and WhatsApp, so renewals are missed, payments are hard to track and members quietly stop coming. SYNO brings operations, money and member engagement into one bilingual product that works on low-end phones.',
    description:
      'Multi-tenant gym SaaS: owner and staff dashboards for memberships, payments, attendance, classes and profit across branches, plus an Android member app with three-tap workout logging and AI-written weekly reports.',
    longDescription:
      'Gym owners manage every branch from a web dashboard: members and renewals, payments with receipts, QR and location-aware attendance, classes with waitlists, personal training, staff, expenses and profit, with WhatsApp reminders, push notifications and a monthly PDF report. Members use an Android or web app in Hindi or English to punch in, log a workout in three taps after training, see which muscle groups they train or miss, earn levels and streaks, book classes, and get weekly and monthly progress reports from "Pulsy", an AI coach. A platform console manages all gyms on the SaaS. I designed and built the product end to end: product design, backend, web frontend, Android app, AI features and deployment.',
    architecture:
      'Spring Boot (Java 21) REST API with PostgreSQL and Flyway, built as a multi-tenant system with role-based access and per-gym data isolation. React + TypeScript web app (installable PWA) and a Capacitor Android app share one codebase. Google Gemini powers the AI coach with a rule-based fallback so a report is always produced. Web Push and Firebase Cloud Messaging for notifications. GitHub Actions CI runs 1,100+ automated tests and secret scanning on every push; deployed on Vercel and Render.',
    image: `${SY}/syno-cover.png`,
    gallery: [
      { src: `${SY}/syno-cover.png`, alt: "SYNO: 'Run every branch from one place.' with the owner dashboard on a laptop and the member app on a phone" },
      { src: `${SY}/syno-owner-dashboard-desktop.webp`, alt: "Gym owner dashboard: today's check-ins, members inside now, approvals, renewals due and an AI daily brief" },
      { src: `${SY}/syno-member-today-mobile.webp`, alt: "Member app Today screen with activity rings, punch-in status and today's workout", device: 'mobile' },
      { src: `${SY}/syno-owner-money-desktop.webp`, alt: 'Money dashboard with collections, expenses and profit per month and per branch' },
      { src: `${SY}/syno-member-quicklog-mobile.webp`, alt: 'Post-workout quick log: body parts, time and effort in three taps', device: 'mobile' },
      { src: `${SY}/syno-owner-attendance-desktop.webp`, alt: 'Attendance: who came today, who is inside now and who has not come for days' },
      { src: `${SY}/syno-member-report-mobile.webp`, alt: "Weekly report from the AI coach 'Pulsy'", device: 'mobile' },
      { src: `${SY}/syno-owner-members-desktop.webp`, alt: 'Members list with membership status, plan and expiry across branches' },
      { src: `${SY}/syno-member-balance-mobile.webp`, alt: 'Body balance: which muscle groups the member trains most and what to focus on next', device: 'mobile' },
      { src: `${SY}/syno-owner-renewals-desktop.webp`, alt: 'Renewals due this week with one-tap renewal' },
      { src: `${SY}/syno-platform-gyms-desktop.webp`, alt: 'Platform admin console: directory of gyms on the platform' },
      { src: `${SY}/syno-member-chat-mobile.webp`, alt: 'Chat with Pulsy, the AI fitness buddy', device: 'mobile' },
      { src: `${SY}/syno-hi-owner-dashboard-desktop.webp`, alt: 'The owner dashboard in Hindi' },
      { src: `${SY}/syno-hi-member-today-mobile.webp`, alt: 'The member app in Hindi and dark mode', device: 'mobile' },
      { src: `${SY}/syno-dark-owner-money-desktop.webp`, alt: 'The money dashboard in dark mode' },
    ],
    tags: [
      { label: 'Java 21', color: '#F8981D' },
      { label: 'Spring Boot', color: '#68BD45' },
      { label: 'React + TypeScript', color: '#61DAFB' },
      { label: 'PostgreSQL', color: '#5B8FC9' },
      { label: 'Android (Capacitor)', color: '#3DDC84' },
      { label: 'Gemini AI', color: '#A08CFF' },
      { label: 'GitHub Actions', color: '#D8D0C5' },
    ],
    liveUrl: 'https://pulseport-9wiq.vercel.app',
    liveLabel: 'Product site',
    appUrl: 'https://pulseport-rho.vercel.app/',
    appLabel: 'Open app',
    privateNote: 'Commercial product: source code is private',
    metrics: [
      { label: 'User roles', value: '4' },
      { label: 'Languages', value: 'EN + HI' },
      { label: 'Automated tests', value: '1,100+' },
      { label: 'Platforms', value: 'Web + Android' },
    ],
    keyFeatures: [
      'Multi-tenant SaaS: many gyms and branches with strict per-gym data isolation',
      'Four roles with their own apps: platform admin, gym owner, branch admin and member',
      'Memberships, renewals, receipts, expenses and profit per branch',
      'QR and location-aware attendance, with WhatsApp nudges for members who stop coming',
      'Android member app: three-tap post-workout log, muscle-balance insights, levels and streaks',
      'AI coach "Pulsy": chat plus weekly and monthly reports by email and in the app',
      'Hindi and English, dark mode, push notifications; works on a 360 px phone',
    ],
    details: [
      'Owned the product end to end: product design, Spring Boot backend, React web app, Capacitor Android app, AI features, CI/CD and deployment.',
      'Built a CI pipeline in GitHub Actions running 800+ backend tests (JUnit 5, Mockito, Testcontainers) and 370+ frontend tests (Vitest, Playwright) on every push, with secret scanning.',
      'Designed the AI coach to degrade gracefully: if the model is unavailable, a rule-based fallback still produces every report.',
      'Added privacy controls: members can export or delete their own data, and admin actions are audit-logged.',
    ],
  },

  // ── 3. TripMind AI ───────────────────────────────────────────────
  {
    id: 'ai-travel-planner',
    title: 'TripMind AI',
    shortTitle: 'TripMind AI',
    tagline: 'Budget-First AI Travel Planner with Verified Recommendations',
    category: 'AI · Full Stack',
    status: 'Live',
    year: '2026',
    featured: true,
    role: 'Full Stack Developer',
    purpose:
      'Help Indian travellers find trips they can actually afford and reach, including lesser-known places, with the full door-to-door cost before they decide.',
    problemSolved:
      'Travel apps and AI chatbots suggest places without checking real cost or reachability, and generic AI can invent details. TripMind lets AI discover widely, verifies every place on open map data, and prices trips with its own transparent rules, so recommendations never exceed the budget.',
    description:
      'AI travel planner for India: Gemini suggests famous places and hidden gems, every suggestion is verified on open map data with real weather, and a Java planner costs each trip door to door, showing only trips that fit the budget.',
    longDescription:
      "Users enter where they start (any town), dates, group, total budget and, in their own words, the trip they want. Google Gemini proposes destinations across India; each is verified against Wikipedia, GeoNames and OpenStreetMap, enriched with last year's weather and a photo, then costed by a rule-based Spring Boot planner that picks bus, train or flight, sizes rooms to the group, applies seasonal pricing and ranks by trip type, season, weather, crowds and travel effort. Only trips within budget are recommended; when none fit, the app says why and offers exact one-click fixes.",
    architecture:
      'Vanilla JS frontend on Vercel calling a Spring Boot 3.2 (Java 17) API in Docker on Hugging Face Spaces. AI discovery uses a Gemini model fallback chain; verification and weather come from Open-Meteo, Wikipedia and OpenStreetMap in parallel (CompletableFuture). PostgreSQL on Supabase stores users, hashed sessions, searches and requests. GitHub Actions keeps the API warm.',
    image: `${TM}/tripmind-cover.png`,
    gallery: [
      { src: `${TM}/tripmind-cover.png`, alt: "TripMind home page with the headline 'Know what the whole trip costs before you choose where to go'" },
      { src: `${TM}/tripmind-results-hidden-gems.png`, alt: 'AI-found hidden gem Amboli with a 97 match score and a full cost breakdown against a ₹20,000 budget' },
      { src: `${TM}/tripmind-mobile-results.png`, alt: 'Result card on a phone with a hidden-gem badge, match score and a local tip', device: 'mobile' },
      { src: `${TM}/tripmind-planner-dream-trip.png`, alt: "Planner step 2 with a 'Describe your dream trip' box and trip-type options" },
      { src: `${TM}/tripmind-over-budget.png`, alt: 'TripMind explaining that nothing fits a ₹6,000 budget, with one-click fixes' },
      { src: `${TM}/tripmind-results-reasons-day-plan.png`, alt: 'Reasons a trip was recommended, month-specific cautions, and a day-by-day plan' },
      { src: `${TM}/tripmind-mobile-planner.png`, alt: 'TripMind planner on a phone', device: 'mobile' },
      { src: `${TM}/tripmind-how-it-works.png`, alt: 'How it works: every recommendation is costed before it is shown' },
      { src: `${TM}/tripmind-destinations.png`, alt: 'Destinations browser with filters and month-by-month best-time bars' },
      { src: `${TM}/tripmind-admin-console.png`, alt: 'Admin console overview (sample data in demo mode)' },
    ],
    tags: [
      { label: 'Java 17', color: '#F8981D' },
      { label: 'Spring Boot 3', color: '#68BD45' },
      { label: 'Gemini AI', color: '#A08CFF' },
      { label: 'PostgreSQL / Supabase', color: '#3ECF8E' },
      { label: 'JavaScript', color: '#F7DF1E' },
      { label: 'Docker', color: '#2496ED' },
    ],
    githubUrl: 'https://github.com/PRINCE200016/travelai',
    liveUrl: 'https://tripmind-ai.vercel.app',
    metrics: [
      { label: 'AI places verified', value: '7–8 of 8' },
      { label: 'AI search', value: '11–20 s' },
      { label: 'Over-budget results', value: '0' },
      { label: 'Automated tests', value: '49' },
    ],
    keyFeatures: [
      'AI discovery of famous places and hidden gems anywhere in India',
      'Every AI suggestion verified on open map data, so no invented places reach the user',
      'Door-to-door cost model: bus, train or flight, stay, food, local travel, activities, seasonal pricing',
      'Budget-first results with honest "nothing fits" states and one-click fixes',
      'Real weather, crowd estimates, local tips and a day-by-day outline',
      'Mobile-first design, shareable result links, admin console with CSV lead export',
    ],
    details: [
      'Built a Gemini model fallback chain with per-model timeouts and cool-downs after diagnosing a retired model (404) and an overloaded one (timeouts).',
      'Designed a verification pipeline (Wikipedia → GeoNames → OpenStreetMap) that rejects AI suggestions not found on the map.',
      "Wrote a transport-choice algorithm that minimises fare plus the value of daylight hours lost, so tight budgets get overnight buses and generous ones get flights.",
      'Hardened the API: protected admin routes, hashed session tokens, bcrypt passwords, validation, rate limiting and XSS-safe rendering.',
    ],
  },

  // ── 4. Jarvis ────────────────────────────────────────────────────
  {
    id: 'ai-chatbot',
    title: 'Jarvis',
    shortTitle: 'Jarvis',
    tagline: 'Voice-Enabled Conversational AI Assistant',
    category: 'AI · Full Stack',
    status: 'Live',
    role: 'Full Stack Developer',
    purpose:
      'A conversational assistant that users can talk to or type to, with accounts and saved conversation history.',
    problemSolved:
      'Calling an LLM directly from the browser exposes API keys and gives no control over usage. Jarvis puts a Spring Boot gateway between the UI and OpenAI, so keys stay on the server and conversations are stored per user.',
    description:
      'Full-stack AI assistant with voice and text input, user sign-in, and saved conversations, built on a Spring Boot gateway to the OpenAI API with a React frontend.',
    longDescription:
      'Jarvis is a full-stack AI assistant with voice and text input. A Spring Boot backend acts as a secure gateway to the OpenAI API, so the API key never reaches the browser. Users sign in, and their conversation history is stored in Supabase. The React frontend handles speech input and the chat interface.',
    architecture:
      'React frontend → Spring Boot REST gateway (authentication, API proxying) → OpenAI API, with Supabase (PostgreSQL) for users and conversation history. Deployed on Hugging Face Spaces.',
    image: '/images/AI-chatbot.png',
    tags: [
      { label: 'Spring Boot', color: '#68BD45' },
      { label: 'React', color: '#61DAFB' },
      { label: 'OpenAI API', color: '#D8D0C5' },
      { label: 'Supabase', color: '#3ECF8E' },
    ],
    githubUrl: 'https://github.com/PRINCE200016/chatbot-avis',
    liveUrl: 'https://huggingface.co/spaces/Arjunrajawat/Jarvis',
    keyFeatures: [
      'Voice and text input',
      'Spring Boot gateway keeps the OpenAI key server-side',
      'User sign-in and per-user conversation history in Supabase',
      'Responsive React interface',
    ],
  },

  // ── 5. Resort booking site (client) ──────────────────────────────
  {
    id: 'garden-view-resort',
    title: 'Garden View Resort',
    shortTitle: 'Resort Booking',
    tagline: 'Website, Booking Engine & Admin Panel for a Resort Client',
    category: 'Client Project · Full Stack',
    status: 'Live',
    year: '2026',
    client: 'Garden View Resort, Khajuraho',
    role: 'Full Stack Developer',
    purpose:
      'Give a real resort in Khajuraho a fast, mobile-friendly website where guests can check availability, see the full price with GST and send a booking, and where staff can confirm or cancel bookings.',
    problemSolved:
      'The resort relied on phone calls and word of mouth, with prices and availability worked out by hand. The site shows rooms, the restaurant, event venues and the gallery, checks real availability for the chosen dates, prices the stay with weekend rates and Indian GST slabs, and gives staff an admin panel to confirm or cancel bookings.',
    description:
      'Full-stack website and booking system for a resort in Khajuraho: React 19 site with a 4-step booking flow, and a Spring Boot API that checks room availability, prices stays with weekend rates and GST, emails confirmations and powers a JWT-secured admin panel.',
    longDescription:
      'A live website built for Garden View Resort in Khajuraho. Guests browse rooms, a restaurant menu of 204 dishes, event venues and a photo gallery, then book through a 4-step flow: dates and room, guest details, review, and confirmation. The Spring Boot backend checks availability against the number of units of each room type for the chosen dates, prices the stay with weekend rates and Indian GST slabs, and emails a confirmation. Guests can also call or message the resort on WhatsApp in one tap. Staff sign in to a JWT-secured admin panel to confirm or cancel bookings.',
    architecture:
      'React 19 + Vite frontend on Vercel → Spring Boot 3 (Java 17) REST API with Spring Data JPA, Spring Security (stateless JWT, BCrypt, admin role) and Gmail SMTP notifications, packaged as a multi-stage Docker image with separate dev, prod and cloud Spring profiles. SEO with Open Graph tags, schema.org Hotel structured data and a sitemap.',
    image: '/images/Garden view Resort.png',
    tags: [
      { label: 'React 19', color: '#61DAFB' },
      { label: 'Spring Boot 3', color: '#68BD45' },
      { label: 'Java 17', color: '#F8981D' },
      { label: 'Spring Security + JWT', color: '#9C7BD6' },
      { label: 'Docker', color: '#2496ED' },
    ],
    githubUrl: 'https://github.com/PRINCE200016/Garden-View',
    liveUrl: 'https://garden-view-resort.vercel.app',
    metrics: [
      { label: 'Booking steps', value: '4' },
      { label: 'Menu items', value: '204' },
      { label: 'Pages', value: '13' },
      { label: 'Client', value: 'Real resort' },
    ],
    keyFeatures: [
      'Availability check against the units of each room type for the chosen dates',
      'Pricing engine: number of nights, weekend rates and Indian GST slabs (0%, 12%, 18%)',
      '4-step booking flow with email confirmation',
      'Restaurant menu of 204 dishes in 17 categories, served from the database',
      'Admin panel secured with JWT to confirm or cancel bookings',
      'Click-to-call and WhatsApp; SEO with structured data; fully responsive',
    ],
    details: [
      'Wrote the availability check as a JPQL date-overlap query compared with the number of units of each room type, so a room type with several units can take several bookings for the same dates.',
      'Built the pricing engine in one transaction: nights, weekend rate, GST slab by nightly rate, then an emailed confirmation.',
      'Secured staff routes with Spring Security, stateless JWT and BCrypt-hashed passwords.',
      'Deployed the API as a multi-stage Docker image with separate Spring profiles for development, production and cloud hosting.',
    ],
  },

  // ── 6. SkyCast ───────────────────────────────────────────────────
  {
    id: 'weather-web',
    title: 'SkyCast',
    shortTitle: 'SkyCast',
    tagline: 'Real-Time Weather Dashboard',
    category: 'Frontend · API Integration',
    status: 'Live',
    role: 'Frontend Developer',
    purpose: 'Look up current weather for any city quickly, in a clean, animated interface.',
    problemSolved:
      'Most weather sites are slow and cluttered with ads. SkyCast is a lightweight single page that fetches live data asynchronously and handles bad input and network errors gracefully.',
    description:
      'Lightweight weather app in vanilla JavaScript: city search, live conditions from the OpenWeather API, asynchronous fetching with error handling, and an animated glass-style UI.',
    longDescription:
      'SkyCast fetches live weather for any city from the OpenWeather API using async/await, and shows temperature, conditions, humidity and wind in an animated, glass-style interface. Invalid cities and network failures produce clear messages instead of a broken page.',
    architecture:
      'Vanilla JavaScript single-page app with asynchronous fetch to the OpenWeather REST API, error handling, and responsive CSS. Deployed on Vercel.',
    image: '/images/Weather web.png',
    tags: [
      { label: 'JavaScript', color: '#F7DF1E' },
      { label: 'OpenWeather API', color: '#EB6E4B' },
      { label: 'HTML5 & CSS3', color: '#F16529' },
    ],
    githubUrl: 'https://github.com/PRINCE200016/Weather-web',
    liveUrl: 'https://weather-web-theta-mocha.vercel.app/',
    keyFeatures: [
      'City search with live temperature, conditions, humidity and wind',
      'Async data fetching with clear error states',
      'Animated, responsive interface',
    ],
  },
];
