// Interview prep notes per project, checked against each repository's code (Dec 2026).
// Used by the Prep page and fed to the AI interview-prep prompt.
//
// This file is in a public repository. Keep it to design decisions and honest, design-level
// limits. Do not put SYNO internals here (private commercial product) or details of
// unfixed security issues. Private notes go in the Prep page, which stores them behind login.

export interface PrepQA {
  q: string;
  a: string;
}

export interface ProjectPrep {
  /** Matches a project id in the fact bank */
  id: string;
  /** 30-second spoken pitch */
  pitch: string;
  /** The end-to-end request flow, in order */
  flow: string[];
  /** Design decisions, each with the reason */
  decisions: string[];
  /** Honest limits, each with what he would do next */
  limits: string[];
  /** Likely interview questions with answer pointers */
  questions: PrepQA[];
}

export const PROJECT_PREP: ProjectPrep[] = [
  {
    id: 'hydrapay',
    pitch:
      'HydraPay is a payment ledger that moves money exactly once. Every transfer is a balanced debit and credit, retries with the same Idempotency-Key never charge twice, and PostgreSQL itself rejects any transaction that does not net to zero. Events go to Kafka through a transactional outbox, so payments keep settling when Kafka or Redis is down. I proved it with 50 tests against real Postgres and Redis, including 600 concurrent transfers.',
    flow: [
      'nginx → correlation-id filter → Redis rate limiter (1 s window) → HTTP Basic auth with 3 roles',
      'LedgerService computes a SHA-256 fingerprint of the request body (amounts normalised, so 100 = 100.00)',
      'Tier 1: Redis response cache. A hit replays the stored response, or returns 422 if the fingerprint differs',
      'Redis SETNX in-flight lock; if already held, return 409 IN_PROGRESS',
      'One DB transaction: claim the key with INSERT … ON CONFLICT DO NOTHING → lock both accounts with SELECT … FOR UPDATE in UUID order → check status, currency and balance → update balances, insert 1 transaction + 2 entries + 1 outbox row → mark the key COMPLETED',
      'COMMIT: a deferred constraint trigger checks the entries net to zero',
      'Cache the response in Redis and release the lock with a Lua compare-and-delete',
      'A scheduled relay (every 500 ms) claims outbox rows with FOR UPDATE SKIP LOCKED and a 30 s lease, publishes to Kafka keyed by transaction id, then marks them published',
      'Reconciliation every 15 minutes in a REPEATABLE READ snapshot, exposed as a Prometheus gauge',
    ],
    decisions: [
      'Postgres is the source of truth for idempotency, Redis is only a fast path: the key claim commits atomically with the money movement, so there is no window where money moved but the key was not recorded. Losing Redis costs speed, not correctness (fail-open).',
      'Lock accounts in UUID order: two transfers A→B and B→A always take locks in the same order, so they cannot deadlock.',
      'Ledger rules live in the database (deferred trigger, append-only triggers, CHECK constraints): a bug in application code, or a manual SQL session, still cannot write an unbalanced or edited ledger.',
      'Transactional outbox instead of publishing to Kafka inside the request: writing the event row in the same transaction avoids the dual-write problem. Publishing happens outside any DB transaction.',
      'SKIP LOCKED plus a lease lets several relay nodes run without a coordinator; a failed send keeps its lease, which acts as back-off.',
      'NUMERIC(19,4) for money, never floating point; each entry stores balance_after for cheap statements.',
      'SYSTEM contra account per currency funds deposits, so the sum of all entries is always exactly zero, which reconciliation can check.',
    ],
    limits: [
      'Hot accounts serialise on row locks (the docs measure p99 around 1.8 s with 5 hot accounts). Next step: balance sub-accounts (bucketing) or batching for hot merchants.',
      'Transfers are synchronous and same-currency only: no authorise/capture, holds, refunds as their own type, or FX. Next step: a PENDING state machine and a reversal transaction type.',
      'Kafka delivery is at-least-once and there is no consumer yet; the processed_events table is reserved for idempotent consumers.',
      'Kafka is mocked in tests; Postgres and Redis are real. Next step: a Kafka Testcontainer and an automated broker-outage test.',
      'No TLS or CI in the repo; demo credentials come from config. Next step: TLS at nginx, GitHub Actions running the Testcontainers suite, secrets from the environment only.',
      'The rate limiter is a fixed window, which allows bursts at window edges. A sliding window or token bucket would be smoother.',
    ],
    questions: [
      { q: 'What happens if the client retries while the first request is still running?', a: 'The Redis SETNX lock is held, so the retry gets 409 IN_PROGRESS. If Redis is down, both reach Postgres; INSERT … ON CONFLICT lets only one claim the key, and the other replays the stored result after the first commits.' },
      { q: 'Why not use only Redis for idempotency?', a: 'Redis and Postgres are separate systems, so you cannot commit both atomically. A crash between moving money and writing the key would allow a double charge. Claiming the key in the same Postgres transaction removes that window.' },
      { q: 'How do you prevent deadlocks?', a: 'Always lock the two accounts in a fixed order (by UUID). Deadlocks need a cycle in lock order, and a global order makes cycles impossible. Lock timeouts are mapped to a retryable 503 with Retry-After.' },
      { q: 'Why a deferred constraint trigger?', a: 'The debit and credit rows are inserted one after the other, so the transaction is temporarily unbalanced. A deferred trigger checks the sum at COMMIT, when both legs exist.' },
      { q: 'Explain the transactional outbox and its delivery guarantee.', a: 'The event row is written in the same transaction as the ledger change, then a relay publishes it. That gives at-least-once delivery; consumers must deduplicate by the event id header.' },
      { q: 'What if the Redis lock TTL (30 s) expires before a slow transaction finishes?', a: 'A second request could get past Redis, but the Postgres claim still lets only one transaction own the key, so correctness holds. Redis is an optimisation, not the guarantee.' },
      { q: 'How would you scale this to much higher volume?', a: 'Partition accounts across database shards by account id, bucket hot accounts into sub-balances, keep the outbox per shard, and run several relay nodes, which SKIP LOCKED already supports.' },
    ],
  },
  {
    id: 'ai-travel-planner',
    pitch:
      'TripMind is a budget-first travel planner for India. Gemini suggests places, including hidden gems, but I never trust its output directly: every place is verified on Wikipedia and OpenStreetMap, given last year\'s real weather, and then a deterministic Java engine prices the trip door to door. Users only see trips that fit their budget, and when nothing fits, the app explains why and offers one-click fixes.',
    flow: [
      'Rate limit per IP (15/min) → bearer session token → validate and normalise the request',
      'Resolve the starting town: catalogue match (exact, alias or typo-tolerant) or Open-Meteo geocoding for any town',
      'Check a 6-hour cache keyed by a request fingerprint (budget bucketed on a log scale)',
      'Call Gemini in JSON mode through a 3-model fallback chain with per-model timeouts and cool-downs',
      'Sanitise the JSON, then verify each place in parallel (CompletableFuture): Wikipedia coordinates, gazetteer and OpenStreetMap within 50 km; drop places that cannot be found; deduplicate places within 12 km',
      'Add last year\'s observed weather for the travel month and a photo',
      'If fewer than 3 places verify, fall back to the 40-destination catalogue',
      'TripPlanner picks transport, checks feasibility, prices the trip, scores and ranks, keeps state diversity, and builds suggestions',
      'Return recommendations, stretch options and fixes; save the search',
    ],
    decisions: [
      'LLM for discovery, deterministic code for cost and ranking: the model is good at ideas, bad at arithmetic and facts. Pricing in Java makes results explainable and testable (20 planner tests).',
      'Verify every AI place against open map data before showing it, so hallucinated places never reach the user.',
      'Transport by "generalised cost": fare plus the value of daylight hours lost, where an hour is worth the per-person daily budget. Tight budgets get overnight buses; generous ones get flights.',
      'Pick the highest comfort tier that still leaves about 3% headroom in the budget.',
      'Model fallback chain with cool-downs after real incidents: one model was retired (404) and one was overloaded (timeouts).',
      'Session tokens stored only as SHA-256 hashes; BCrypt with a dummy hash so login timing does not reveal whether an email exists.',
      'A client-side rate limiter for Nominatim (one request per 1.1 s) to respect its usage policy.',
    ],
    limits: [
      'Prices are heuristics (per-km rates, room rates, season multipliers), not live fares. Next step: integrate fare and hotel APIs and calibrate against real prices.',
      'Gemini is called on the request thread, so a search can take 11–20 s (80 s worst case). Next step: an async job with progress updates or streaming.',
      'Rate limits and caches are in memory, so they work for one instance only. Next step: Redis.',
      'Schema uses Hibernate ddl-auto=update instead of migrations. Next step: Flyway.',
      'No CI test run yet; the only workflow is a keep-alive ping.',
      'The day-by-day plan comes from templates, not geographic routing.',
    ],
    questions: [
      { q: 'How do you stop the LLM from inventing places?', a: 'Strict JSON prompt, then every place must match Wikipedia, a gazetteer or OpenStreetMap within 50 km, or it is dropped. Typically 7–8 of 8 suggestions verify. With fewer than 3 verified, the catalogue is used.' },
      { q: 'Why not let the LLM compute the cost?', a: 'LLMs are unreliable at arithmetic and have no real price data. A deterministic engine gives the same answer every time, can be unit tested, and can explain each cost line.' },
      { q: 'How did you handle Gemini failures?', a: 'A chain of 3 models with per-model timeouts and an overall deadline; a failing model is put on a 5-minute cool-down; MAX_TOKENS truncation is detected; if AI fails entirely, the catalogue still gives results.' },
      { q: 'How does the transport choice work?', a: 'For each option, cost = fare + hours of daylight lost × value of an hour (from the budget per person per day). Overnight legs count as only 2 lost hours. The option with the lowest total wins.' },
      { q: 'How do you protect user free text from prompt injection?', a: 'The prompt treats the user\'s text as a wish, not instructions, output must match a JSON schema, HTML and control characters are stripped, numbers clamped and enums whitelisted.' },
    ],
  },
  {
    id: 'garden-view-resort',
    pitch:
      'Garden View is a real client project: the website and booking system for a resort in Khajuraho. Guests pick dates and a room type, the Spring Boot API checks availability against how many units of that type exist, prices the stay with weekend rates and the correct GST slab, and emails a confirmation. Staff use a JWT-secured admin panel to confirm or cancel bookings.',
    flow: [
      'React 19 page → fetch to the Spring Boot REST API',
      'Availability: JPQL count of overlapping bookings (checkIn < requested checkOut AND checkOut > requested checkIn, excluding cancelled) compared with the room type\'s total units',
      'Pricing: nights × base or weekend rate, then the GST slab by nightly rate (0% up to ₹1,000, 12% up to ₹7,500, 18% above)',
      'Save the booking as PENDING and send a confirmation email in the same transaction',
      'Admin calls carry a Bearer JWT, validated by a OncePerRequestFilter that sets the security context',
    ],
    decisions: [
      'Interval-overlap query instead of a per-night calendar table: simple and correct for a small resort.',
      'Units per room type, so one room type can take several bookings for the same dates.',
      'Stateless JWT for the admin panel, BCrypt passwords, role-based route rules.',
      'Spring profiles (dev, prod, cloud) and environment variables so the same image runs locally and in the cloud.',
    ],
    limits: [
      'Payment is simulated; there is no payment gateway yet. Next step: Razorpay with a webhook that confirms the booking.',
      'Two guests booking the last unit at the same moment could both succeed (no locking). Next step: lock the room-type row or use a Postgres exclusion constraint.',
      'Money is stored as Double. Next step: BigDecimal / NUMERIC.',
      'The weekend rate is applied by check-in day, not per night.',
      'No automated tests and no CI. A security review of the API is planned.',
      'The cloud deploy uses an H2 file database. Next step: managed Postgres or MySQL.',
    ],
    questions: [
      { q: 'How do you check room availability?', a: 'Count bookings whose date range overlaps the requested one (start < requested end and end > requested start, excluding cancelled), and compare with the total units of that room type.' },
      { q: 'What happens if two people book the last room at the same time?', a: 'Today both could pass the check. I would lock the room-type row with SELECT … FOR UPDATE inside the booking transaction, or use a Postgres exclusion constraint per unit.' },
      { q: 'How did you work with the client?', a: 'Use your own story: gathering requirements, the real menu and room data, deployment on Vercel and Docker, and the handover agreement.' },
    ],
  },
  {
    id: 'jarvis-microservices',
    pitch:
      'Jarvis started as a Next.js voice-and-vision assistant using Google Genkit tool calling, browser speech recognition and Gemini text-to-speech. I then rebuilt the backend as Spring Cloud microservices: a gateway that validates JWTs and forwards the user identity, separate user, AI and chat-history services, and a React TypeScript chat client, all shipped as one Docker image.',
    flow: [
      'React client saves the user message to the chat service, then calls the AI service',
      'Spring Cloud Gateway: custom filter validates the Bearer JWT and adds X-User-Id and X-Username headers',
      'Routing through Eureka (lb://AI-SERVICE), or to fixed localhost ports in the single-container profile',
      'AI service builds the Gemini generateContent request, retries HTTP 429 with exponential backoff (5, 10, 20 s), and reads token usage',
      'The client saves the assistant reply to the chat-history service (PostgreSQL, indexed by user and time)',
    ],
    decisions: [
      'Authenticate once at the gateway and pass identity downstream as headers, so services stay simple.',
      'Shared common-lib for JWT, the response envelope and the global exception handler.',
      'One Docker image (5 JARs + Nginx) for free hosting, while keeping the service boundaries.',
      'Call Gemini over REST with WebClient rather than an SDK, to control retries and errors.',
    ],
    limits: [
      'Voice, image and search are not yet ported from v1 to the microservices version.',
      'Earlier messages are not sent to Gemini, so there is no multi-turn memory yet.',
      'Services trust the gateway headers; in a multi-host deploy they should verify the JWT or use mTLS.',
      'No automated tests. Redis and RabbitMQ are configured but not used yet.',
    ],
    questions: [
      { q: 'Why microservices for this project?', a: 'Be honest: it was to learn Spring Cloud (gateway, discovery, shared libs). For a single-user assistant a modular monolith would be simpler; explain the trade-off.' },
      { q: 'How does authentication work across services?', a: 'The gateway validates the JWT and forwards X-User-Id. Risk: a service reachable directly would trust a forged header, so services should only be reachable through the gateway, or verify the token themselves.' },
      { q: 'How do you handle Gemini rate limits?', a: 'Retry on HTTP 429 with exponential backoff, up to 4 attempts, and return a clear error message for each failure status.' },
    ],
  },
  {
    id: 'jobify',
    pitch:
      'Jobify is a MERN job portal. The Express 5 and MongoDB API has 27 endpoints for three roles: job seekers apply with a resume, recruiters post jobs and move applicants through a status pipeline, and admins manage users. It has full-text job search, resume upload to Cloudinary, email notifications and a secure password reset.',
    flow: [
      'Express router → JWT auth middleware → role whitelist middleware → controller',
      'Job search: MongoDB $text search plus location regex, enum filters, 4 sort modes and pagination',
      'Apply: check the job is open and before its deadline, reject duplicates (409), upload the resume with Multer then Cloudinary, save, send a confirmation email',
      'Errors: typed error classes and one error handler that maps Mongoose and JWT errors to HTTP codes',
    ],
    decisions: [
      'Unique compound index on (job, applicant), so the database itself blocks duplicate applications.',
      'Text index across 5 job fields for search, and aggregation pipelines for recruiter stats.',
      'Password reset: email the raw token, store only its SHA-256 hash, expire after 15 minutes.',
      'express-async-errors plus a central handler, so controllers need no try/catch.',
    ],
    limits: [
      'The React frontend still uses mock data and is not yet wired to the API.',
      'No request-validation library (Joi or Zod) and no tests yet.',
      'Registration should not accept a role from the client; only admins should create recruiters or admins.',
    ],
    questions: [
      { q: 'How do you prevent duplicate applications?', a: 'A unique compound index on job and applicant in MongoDB, plus a check in the controller that returns 409.' },
      { q: 'How does your password reset stay secure?', a: 'A random 32-byte token is emailed; only its SHA-256 hash is stored, with a 15-minute expiry, so a database leak does not expose usable tokens.' },
    ],
  },
  {
    id: 'syno-gym-saas',
    pitch:
      'SYNO is a multi-tenant SaaS for Indian gyms that I designed and built alone: a Spring Boot API, a React TypeScript web app and an Android app. Owners run every branch (members, renewals, payments, attendance, classes, staff and profit), and members get an app with workout logging, streaks and an AI coach that writes weekly reports, in Hindi and English. It has over 1,100 automated tests in CI.',
    flow: [
      'Private product: add your own architecture notes in the private notes box below.',
    ],
    decisions: [
      'AI coach degrades gracefully: a rule-based fallback produces every report if the model is unavailable.',
      'Members can export or delete their own data; admin actions are audit-logged.',
      'Designed to run on free tiers (Vercel, Render, Neon), which shaped the performance work.',
    ],
    limits: [
      'Add private notes below (live-service validation, scaling plan, deployment).',
    ],
    questions: [
      { q: 'How do you keep one gym from seeing another gym\'s data?', a: 'Answer from your private notes on tenant isolation.' },
      { q: 'How do you control AI cost and privacy?', a: 'Answer from your private notes on quotas, consent and anonymised prompts.' },
    ],
  },
];

export const prepFor = (id: string) => PROJECT_PREP.find((p) => p.id === id);

/** Text block for the AI interview-prep prompt. */
export function prepForPrompt(privateNotes: Record<string, string> = {}, visibleIds?: Set<string>): string {
  const ids = new Set([...PROJECT_PREP.map((p) => p.id), ...Object.keys(privateNotes)]);
  const out: string[] = [];
  for (const id of ids) {
    if (visibleIds && !visibleIds.has(id)) continue;
    const p = prepFor(id);
    const notes = privateNotes[id]?.trim();
    if (!p && !notes) continue;
    out.push(`\nPROJECT DEEP DIVE id=${id}`);
    if (p) {
      out.push(`  How it works: ${p.flow.join(' → ')}`);
      p.decisions.forEach((d) => out.push(`  Decision: ${d}`));
      p.limits.forEach((l) => out.push(`  Known limit: ${l}`));
    }
    if (notes) out.push(`  Candidate's own notes: ${notes.slice(0, 4000)}`);
  }
  return out.join('\n');
}
