// Interview study plan: ordered sections of topics. Each section ends with an MCQ mock test;
// passing it unlocks the next section. Tuned for Java backend / full-stack SDE interviews.

export interface StudyTopic {
  id: string;
  title: string;
  /** What to cover, shown under the topic */
  points: string;
}

export interface StudySection {
  id: string;
  title: string;
  why: string;
  topics: StudyTopic[];
}

export const PASS_PERCENT = 70;
export const QUESTIONS_PER_TEST = 10;

const t = (section: string, items: [string, string][]): StudyTopic[] =>
  items.map(([title, points], i) => ({ id: `${section}.${i + 1}`, title, points }));

export const STUDY_PLAN: StudySection[] = [
  {
    id: 'java',
    title: 'Core Java & OOP',
    why: 'Every Java backend interview starts here.',
    topics: t('java', [
      ['OOP pillars', 'Encapsulation, inheritance, polymorphism (overloading vs overriding), abstraction; abstract class vs interface'],
      ['SOLID & composition', 'Each SOLID principle with an example; composition over inheritance'],
      ['String, equals and hashCode', 'String pool, immutability, StringBuilder; equals/hashCode contract'],
      ['Collections framework', 'List/Set/Map implementations, when to use which, time complexity'],
      ['HashMap internals', 'Buckets, hashing, collisions, treeification, resize, load factor; ConcurrentHashMap'],
      ['Exceptions', 'Checked vs unchecked, try-with-resources, custom exceptions, best practices'],
      ['Generics', 'Type erasure, bounded types, wildcards (PECS)'],
      ['Java 8+ features', 'Lambdas, functional interfaces, Streams, Optional, records, var, switch expressions'],
      ['JVM & memory', 'Heap vs stack, class loading, garbage collectors, memory leaks'],
      ['Immutability & final', 'Writing immutable classes, final/finally/finalize, static'],
    ]),
  },
  {
    id: 'dsa1',
    title: 'DSA I: Arrays, Strings & Hashing',
    why: 'Most online assessments and first coding rounds.',
    topics: t('dsa1', [
      ['Big-O analysis', 'Time and space complexity, amortised cost, best/average/worst case'],
      ['Arrays & prefix sums', 'Prefix sums, Kadane, in-place tricks'],
      ['Two pointers', 'Sorted pair sums, removing duplicates, container problems'],
      ['Sliding window', 'Fixed and variable windows, longest substring problems'],
      ['Hashing', 'Frequency maps, two-sum family, grouping anagrams'],
      ['Strings', 'Palindromes, anagrams, parsing, StringBuilder use'],
      ['Sorting & searching', 'Merge/quick sort, binary search and binary search on the answer'],
      ['Stack & queue', 'Monotonic stack, valid parentheses, next greater element, deque'],
      ['Linked lists', 'Reversal, fast/slow pointers, merge, cycle detection'],
      ['Recursion & backtracking', 'Subsets, permutations, combination sum, N-Queens pattern'],
    ]),
  },
  {
    id: 'dsa2',
    title: 'DSA II: Trees, Graphs & DP',
    why: 'Harder rounds at product companies.',
    topics: t('dsa2', [
      ['Binary trees', 'Traversals (recursive and iterative), height, diameter, LCA'],
      ['Binary search trees', 'Insert, delete, validate, kth smallest'],
      ['Heaps & priority queue', 'Top-K, merge K sorted lists, median of a stream'],
      ['Graph basics & BFS/DFS', 'Adjacency lists, connected components, islands, bipartite check'],
      ['Topological sort', 'Kahn\'s algorithm, cycle detection in directed graphs, course schedule'],
      ['Shortest paths', 'Dijkstra, BFS on unweighted graphs, Bellman-Ford idea'],
      ['Union-Find', 'Path compression, union by rank, Kruskal'],
      ['DP: 1D', 'Climbing stairs, house robber, coin change, LIS'],
      ['DP: 2D & strings', 'LCS, edit distance, knapsack, grid paths'],
      ['Greedy & intervals', 'Interval merging, meeting rooms, activity selection'],
      ['Tries', 'Insert/search, prefix problems, word search'],
    ]),
  },
  {
    id: 'db',
    title: 'DBMS & SQL',
    why: 'Your projects are database-heavy, so expect deep questions.',
    topics: t('db', [
      ['SQL queries', 'JOIN types, GROUP BY/HAVING, subqueries, window functions (RANK, ROW_NUMBER)'],
      ['Normalization', '1NF, 2NF, 3NF, BCNF; when to denormalize'],
      ['Keys & constraints', 'Primary, foreign, unique, CHECK; referential integrity'],
      ['Indexes', 'B-tree, composite index column order, covering index, when indexes hurt'],
      ['ACID & transactions', 'Atomicity, consistency, isolation, durability; commit and rollback'],
      ['Isolation levels', 'Dirty read, non-repeatable read, phantom; READ COMMITTED vs REPEATABLE READ vs SERIALIZABLE; MVCC'],
      ['Locking', 'Row locks, SELECT … FOR UPDATE, SKIP LOCKED, deadlocks, optimistic vs pessimistic locking'],
      ['Query optimization', 'EXPLAIN plans, N+1 problem, pagination (offset vs keyset)'],
      ['SQL vs NoSQL', 'Document, key-value, wide-column stores; CAP trade-offs; when to pick each'],
      ['Schema migrations', 'Flyway, backwards-compatible changes, zero-downtime migrations'],
    ]),
  },
  {
    id: 'spring',
    title: 'Spring Boot & REST APIs',
    why: 'Your main stack: interviewers will go deep here.',
    topics: t('spring', [
      ['IoC & dependency injection', 'Bean lifecycle, scopes, constructor injection, @Component vs @Bean'],
      ['Spring Boot auto-configuration', 'Starters, @SpringBootApplication, profiles, externalised config'],
      ['REST API design', 'HTTP methods and status codes, idempotency, versioning, pagination, error format'],
      ['Spring MVC', 'Controllers, validation (@Valid), @ControllerAdvice exception handling'],
      ['Spring Data JPA & Hibernate', 'Entities, relationships, lazy vs eager loading, N+1, persistence context'],
      ['@Transactional', 'Propagation, rollback rules, self-invocation proxy pitfall'],
      ['Spring Security & JWT', 'Filter chain, authentication vs authorization, JWT structure, refresh tokens, BCrypt'],
      ['Caching & async', '@Cacheable, Caffeine/Redis, @Async, scheduling'],
      ['Testing Spring apps', 'JUnit 5, Mockito, @WebMvcTest, @DataJpaTest, Testcontainers'],
      ['Observability', 'Actuator, health checks, metrics with Micrometer/Prometheus, structured logs'],
    ]),
  },
  {
    id: 'os',
    title: 'Operating Systems & Concurrency',
    why: 'CS fundamentals round, plus Java threading questions.',
    topics: t('os', [
      ['Processes vs threads', 'Memory layout, context switching, user vs kernel threads'],
      ['CPU scheduling', 'FCFS, SJF, round robin, priority; starvation'],
      ['Synchronization', 'Race conditions, mutex, semaphore, monitors, critical section'],
      ['Deadlocks', 'Four conditions, prevention, avoidance (Banker\'s), detection'],
      ['Memory management', 'Paging, segmentation, virtual memory, page replacement (LRU)'],
      ['Java threads', 'Thread lifecycle, Runnable/Callable, ExecutorService, thread pools'],
      ['Java concurrency utilities', 'synchronized, volatile, Atomic*, locks, CompletableFuture, CountDownLatch'],
      ['Java memory model', 'Visibility, happens-before, double-checked locking'],
    ]),
  },
  {
    id: 'net',
    title: 'Computer Networks & Web',
    why: 'Common in fundamentals rounds and for backend roles.',
    topics: t('net', [
      ['OSI & TCP/IP models', 'Layers and what lives in each'],
      ['TCP vs UDP', 'Handshake, reliability, flow and congestion control'],
      ['HTTP & HTTPS', 'Request lifecycle, headers, HTTP/1.1 vs 2 vs 3, TLS handshake'],
      ['DNS & what happens when you type a URL', 'Resolution, caching, CDN, load balancer path'],
      ['Cookies, sessions & CORS', 'Session vs token auth, SameSite, CORS preflight'],
      ['Web security', 'XSS, CSRF, SQL injection, OWASP Top 10 basics'],
      ['WebSockets & polling', 'Long polling, SSE, WebSockets; when to use which'],
    ]),
  },
  {
    id: 'design',
    title: 'System Design (LLD + HLD)',
    why: 'Expected even for early-career roles at product companies.',
    topics: t('design', [
      ['Design patterns', 'Singleton, factory, builder, strategy, observer, decorator; where Spring uses them'],
      ['Low-level design practice', 'Parking lot, library system, splitwise: classes, relationships, extensibility'],
      ['Scalability basics', 'Vertical vs horizontal scaling, stateless services, load balancing'],
      ['Caching', 'Cache-aside, write-through, eviction (LRU), invalidation, CDN'],
      ['Database scaling', 'Replication, read replicas, sharding, partition keys'],
      ['Messaging & queues', 'Kafka basics, consumer groups, at-least-once vs exactly-once, outbox pattern'],
      ['Consistency & CAP', 'CAP theorem, eventual consistency, idempotency keys'],
      ['Rate limiting', 'Token bucket, sliding window, fixed window; distributed limits'],
      ['Microservices vs monolith', 'API gateway, service discovery, trade-offs'],
      ['HLD practice', 'URL shortener, payment system, notification system: requirements, APIs, data model, bottlenecks'],
    ]),
  },
  {
    id: 'devops',
    title: 'Testing, Git & DevOps',
    why: 'Shows you can ship and maintain production code.',
    topics: t('devops', [
      ['Testing pyramid', 'Unit vs integration vs E2E, mocks vs fakes, test isolation'],
      ['Git', 'Branching, rebase vs merge, resolving conflicts, cherry-pick, reverting'],
      ['Docker', 'Images vs containers, multi-stage builds, volumes, docker-compose'],
      ['CI/CD', 'GitHub Actions pipelines, environments, secrets, rollbacks'],
      ['Cloud deployment basics', 'Environment variables, health checks, logs, scaling on PaaS'],
      ['Debugging production issues', 'Reading logs and stack traces, reproducing, metrics-first debugging'],
    ]),
  },
  {
    id: 'projects',
    title: 'My Projects Deep Dive',
    why: 'Interviewers will ask you to explain and defend your own work.',
    topics: t('projects', [
      ['HydraPay: pitch and architecture', '30-second pitch; request flow from API to ledger to Kafka'],
      ['HydraPay: idempotency & locking', 'Two-tier idempotency, SHA-256 fingerprint, lock ordering, deferred trigger'],
      ['HydraPay: outbox & limits', 'Transactional outbox, SKIP LOCKED leases, hot accounts, what you would do next'],
      ['SYNO: product and architecture', 'Roles, multi-tenancy, AI coach, CI; use your private notes'],
      ['TripMind: AI verification pipeline', 'Why verify LLM output, Gemini fallback chain, deterministic costing'],
      ['Garden View: booking engine', 'Availability overlap query, GST pricing, JWT admin, client work'],
      ['Weak spots of each project', 'Honest limits and next steps, ready to say out loud'],
    ]),
  },
  {
    id: 'behavioral',
    title: 'Behavioral & HR',
    why: 'Can decide the offer even after strong technical rounds.',
    topics: t('behavioral', [
      ['Tell me about yourself', '60–90 second story: background, D-Table work, best projects, what you want next'],
      ['STAR method', 'Situation, Task, Action, Result; measurable results'],
      ['Stories bank', 'Hard bug, conflict, failure, tight deadline, ownership, learning something new: one story each'],
      ['Amazon Leadership Principles', 'Customer obsession, ownership, dive deep, bias for action: map stories to them'],
      ['Why this company / role', 'Research template; linking your projects to their product'],
      ['Salary & notice period', 'How to answer expected CTC, notice period, relocation'],
      ['Questions to ask', '3–4 smart questions about the team, on-call, growth'],
    ]),
  },
];

export const ALL_TOPICS = STUDY_PLAN.flatMap((s) => s.topics.map((tp) => ({ ...tp, sectionId: s.id })));
export const sectionById = (id: string) => STUDY_PLAN.find((s) => s.id === id);
export const topicById = (id: string) => ALL_TOPICS.find((tp) => tp.id === id);

// ─── Saved progress ─────────────────────────────────────────────────

export interface TestAttempt {
  at: string; // ISO time
  score: number;
  total: number;
  passed: boolean;
  /** Topic ids of wrongly answered questions */
  weakTopics: string[];
}

export interface StudyState {
  version: 1;
  /** topicId -> ISO date it was marked done */
  done: Record<string, string>;
  /** Topics to revise again after a failed test */
  revise: string[];
  /** sectionId -> attempts, newest last */
  tests: Record<string, TestAttempt[]>;
  /** yyyy-mm-dd -> topics completed that day */
  activity: Record<string, number>;
  /** Personal notes per topic */
  notes: Record<string, string>;
  settings: {
    targetDate?: string; // yyyy-mm-dd
    dailyGoal: number; // topics per day
    language: 'english' | 'hinglish';
    browserReminders: boolean;
    reminderHour: number; // 0-23
  };
}

export const emptyStudyState = (): StudyState => ({
  version: 1,
  done: {},
  revise: [],
  tests: {},
  activity: {},
  notes: {},
  settings: { dailyGoal: 3, language: 'hinglish', browserReminders: false, reminderHour: 20 },
});

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const sectionPassed = (s: StudyState, sectionId: string) =>
  (s.tests[sectionId] ?? []).some((a) => a.passed);

/** A section is unlocked when every earlier section's test is passed. */
export function sectionUnlocked(s: StudyState, sectionId: string): boolean {
  for (const sec of STUDY_PLAN) {
    if (sec.id === sectionId) return true;
    if (!sectionPassed(s, sec.id)) return false;
  }
  return false;
}

export function sectionProgress(s: StudyState, sectionId: string) {
  const sec = sectionById(sectionId);
  const total = sec?.topics.length ?? 0;
  const done = sec?.topics.filter((tp) => s.done[tp.id] && !s.revise.includes(tp.id)).length ?? 0;
  return { done, total, complete: total > 0 && done === total };
}

export function overallProgress(s: StudyState) {
  const total = ALL_TOPICS.length;
  const done = ALL_TOPICS.filter((tp) => s.done[tp.id] && !s.revise.includes(tp.id)).length;
  const passed = STUDY_PLAN.filter((sec) => sectionPassed(s, sec.id)).length;
  return { done, total, left: total - done, percent: total ? Math.round((done / total) * 100) : 0, passed, sections: STUDY_PLAN.length };
}

/** Consecutive days (ending today or yesterday) with at least one topic completed. */
export function streak(s: StudyState, now = new Date()): number {
  let n = 0;
  const d = new Date(now);
  if (!s.activity[todayKey(d)]) d.setDate(d.getDate() - 1);
  while (s.activity[todayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Topics per day needed to finish by the target date (null without a target). */
export function neededPace(s: StudyState, now = new Date()): { days: number; perDay: number } | null {
  if (!s.settings.targetDate) return null;
  const end = new Date(`${s.settings.targetDate}T23:59:59`);
  const days = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
  const left = overallProgress(s).left;
  return { days, perDay: Math.ceil(left / days) };
}

/** Reminder messages for the top of the page, most important first. */
export function reminders(s: StudyState, now = new Date()): { tone: 'warn' | 'info' | 'ok'; text: string }[] {
  const out: { tone: 'warn' | 'info' | 'ok'; text: string }[] = [];
  const today = s.activity[todayKey(now)] ?? 0;
  const goal = s.settings.dailyGoal;
  const pace = neededPace(s, now);
  const o = overallProgress(s);
  if (o.left === 0 && o.passed === o.sections) return [{ tone: 'ok', text: 'Everything is done and every test is passed. Keep revising weak topics and do mock interviews.' }];
  if (s.revise.length) out.push({ tone: 'warn', text: `${s.revise.length} topic(s) to revise after a failed test. Revise them, tick them again, then retake the test.` });
  if (today < goal) out.push({ tone: today ? 'info' : 'warn', text: today ? `${today} of ${goal} topics done today. ${goal - today} more to hit your goal.` : `Nothing studied today yet. Your goal is ${goal} topics.` });
  else out.push({ tone: 'ok', text: `Daily goal reached: ${today} topics today.` });
  if (pace) {
    if (pace.perDay > goal) out.push({ tone: 'warn', text: `To finish by ${s.settings.targetDate} you need ${pace.perDay} topics a day (${o.left} left in ${pace.days} days). Raise your daily goal.` });
    else out.push({ tone: 'info', text: `${o.left} topics left, ${pace.days} days to your target. ${pace.perDay} a day is enough.` });
  }
  for (const sec of STUDY_PLAN) {
    if (!sectionUnlocked(s, sec.id) || sectionPassed(s, sec.id)) continue;
    const p = sectionProgress(s, sec.id);
    if (p.complete) out.push({ tone: 'info', text: `"${sec.title}" is complete. Take its mock test to unlock the next section.` });
    break;
  }
  return out;
}

// ─── Free study resources per section ───────────────────────────────
// YouTube entries use search links so they keep working if a channel changes its handle.

export interface StudyResource {
  label: string;
  url: string;
  kind: 'video' | 'web';
  /** Language of the content */
  lang: 'Hindi' | 'Hinglish' | 'English';
  note: string;
}

const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export const STUDY_RESOURCES: Record<string, StudyResource[]> = {
  java: [
    { label: 'Telusko', url: yt('Telusko Java tutorial'), kind: 'video', lang: 'English', note: 'Java basics to Spring, easy to follow' },
    { label: 'Kunal Kushwaha', url: yt('Kunal Kushwaha Java OOP'), kind: 'video', lang: 'Hinglish', note: 'Deep Java and OOP concepts' },
    { label: 'Baeldung', url: 'https://www.baeldung.com/', kind: 'web', lang: 'English', note: 'Short, clear articles on any Java topic' },
  ],
  dsa1: [
    { label: 'take U forward (Striver)', url: yt('take U forward Striver A2Z DSA'), kind: 'video', lang: 'Hinglish', note: 'Best for DSA; follow his A2Z sheet' },
    { label: "Striver's A2Z DSA Sheet", url: 'https://takeuforward.org/', kind: 'web', lang: 'English', note: 'Step-by-step problem list' },
    { label: 'NeetCode', url: 'https://neetcode.io/', kind: 'web', lang: 'English', note: 'NeetCode 150 list with video solutions' },
    { label: 'LeetCode', url: 'https://leetcode.com/problemset/', kind: 'web', lang: 'English', note: 'Practice problems' },
  ],
  dsa2: [
    { label: 'take U forward (Striver)', url: yt('take U forward trees graphs dynamic programming'), kind: 'video', lang: 'Hinglish', note: 'Trees, graphs and DP playlists' },
    { label: 'NeetCode', url: 'https://neetcode.io/', kind: 'web', lang: 'English', note: 'Trees, graphs, DP sections of NeetCode 150' },
    { label: 'GeeksforGeeks', url: 'https://www.geeksforgeeks.org/', kind: 'web', lang: 'English', note: 'Theory and standard algorithms' },
  ],
  db: [
    { label: 'Gate Smashers DBMS', url: yt('Gate Smashers DBMS'), kind: 'video', lang: 'Hindi', note: 'Normalization, transactions, indexing' },
    { label: 'Hussein Nasser', url: yt('Hussein Nasser database isolation levels'), kind: 'video', lang: 'English', note: 'Database internals, isolation, locking' },
    { label: 'SQLBolt', url: 'https://sqlbolt.com/', kind: 'web', lang: 'English', note: 'Interactive SQL basics' },
    { label: 'LeetCode SQL 50', url: 'https://leetcode.com/studyplan/top-sql-50/', kind: 'web', lang: 'English', note: 'SQL interview practice' },
  ],
  spring: [
    { label: 'Engineering Digest', url: yt('Engineering Digest Spring Boot'), kind: 'video', lang: 'Hindi', note: 'Spring Boot with a full project' },
    { label: 'Java Brains', url: yt('Java Brains Spring Boot'), kind: 'video', lang: 'English', note: 'Spring concepts explained well' },
    { label: 'Amigoscode', url: yt('Amigoscode Spring Boot'), kind: 'video', lang: 'English', note: 'Practical Spring Boot builds' },
    { label: 'Spring guides', url: 'https://spring.io/guides', kind: 'web', lang: 'English', note: 'Official short tutorials' },
  ],
  os: [
    { label: 'Gate Smashers OS', url: yt('Gate Smashers Operating System'), kind: 'video', lang: 'Hindi', note: 'Full OS playlist' },
    { label: "Jenny's Lectures", url: yt("Jenny's Lectures operating system"), kind: 'video', lang: 'English', note: 'OS concepts step by step' },
    { label: 'Concept && Coding: Java multithreading', url: yt('Concept && Coding Shrayansh Java multithreading'), kind: 'video', lang: 'Hindi', note: 'Threads, executors, locks in Java' },
  ],
  net: [
    { label: 'Gate Smashers CN', url: yt('Gate Smashers Computer Networks'), kind: 'video', lang: 'Hindi', note: 'Full networks playlist' },
    { label: 'Hussein Nasser', url: yt('Hussein Nasser HTTP TCP TLS'), kind: 'video', lang: 'English', note: 'HTTP, TCP, TLS for backend engineers' },
  ],
  design: [
    { label: 'Concept && Coding (LLD + HLD)', url: yt('Concept && Coding Shrayansh low level design'), kind: 'video', lang: 'Hindi', note: 'LLD and HLD in interview style' },
    { label: 'Gaurav Sen', url: yt('Gaurav Sen system design'), kind: 'video', lang: 'English', note: 'System design fundamentals' },
    { label: 'ByteByteGo', url: yt('ByteByteGo system design'), kind: 'video', lang: 'English', note: 'Short visual explainers' },
    { label: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer', kind: 'web', lang: 'English', note: 'Free, complete written guide' },
    { label: 'Refactoring.Guru', url: 'https://refactoring.guru/design-patterns', kind: 'web', lang: 'English', note: 'Design patterns with Java examples' },
  ],
  devops: [
    { label: 'TechWorld with Nana', url: yt('TechWorld with Nana Docker CI/CD'), kind: 'video', lang: 'English', note: 'Docker and CI/CD' },
    { label: 'Kunal Kushwaha: Git & DevOps', url: yt('Kunal Kushwaha Git GitHub tutorial'), kind: 'video', lang: 'Hinglish', note: 'Git and DevOps bootcamp' },
    { label: 'Learn Git Branching', url: 'https://learngitbranching.js.org/', kind: 'web', lang: 'English', note: 'Learn Git interactively' },
  ],
  projects: [
    { label: 'Your Project notes', url: '/prep', kind: 'web', lang: 'English', note: 'Pitch, design decisions, limits and likely questions for each project' },
  ],
  behavioral: [
    { label: 'Exponent', url: yt('Exponent behavioral interview STAR'), kind: 'video', lang: 'English', note: 'Mock interviews and the STAR method' },
    { label: 'Amazon Leadership Principles', url: 'https://www.amazon.jobs/content/en/our-workplace/leadership-principles', kind: 'web', lang: 'English', note: 'Prepare one story for each principle' },
  ],
};

export const GENERAL_RESOURCES: StudyResource[] = [
  { label: 'roadmap.sh: Java', url: 'https://roadmap.sh/java', kind: 'web', lang: 'English', note: 'Full Java roadmap' },
  { label: 'roadmap.sh: Backend', url: 'https://roadmap.sh/backend', kind: 'web', lang: 'English', note: 'Backend roadmap' },
];
