// Topic-wise mock tests: the sub-topic list, saved results and unlock rules.
// Pure data and functions, usable on the server and in the browser.

export type MockLevel = 'easy' | 'medium' | 'hard' | 'mixed';

export interface MockSubtopic {
  id: string; // "<section>.<slug>"
  title: string;
  /** What the questions should cover */
  points: string;
}

export interface MockSection {
  id: string;
  title: string;
  subs: MockSubtopic[];
}

const sec = (id: string, title: string, subs: [string, string, string][]): MockSection => ({
  id, title, subs: subs.map(([slug, t, points]) => ({ id: `${id}.${slug}`, title: t, points })),
});

export const MOCK_SECTIONS: MockSection[] = [
  sec('oop', 'OOP', [
    ['classes', 'Classes and objects', 'class vs object, object creation, references, memory layout, instance vs local variables, this keyword'],
    ['encapsulation', 'Encapsulation', 'access modifiers, getters/setters, information hiding, package-private, protected across packages'],
    ['inheritance', 'Inheritance', 'extends, super, constructor chaining, multilevel inheritance, why no multiple class inheritance, IS-A vs HAS-A'],
    ['polymorphism', 'Polymorphism', 'overloading rules, overriding rules, dynamic dispatch, covariant return types, static method hiding, field shadowing'],
    ['abstraction', 'Abstraction and interfaces', 'abstract class vs interface, default/static/private interface methods, diamond problem with default methods, functional interfaces'],
    ['constructors', 'Constructors', 'default constructor, overloading, this() and super() rules, initialization order, instance initializer blocks'],
    ['static-final', 'static and final', 'static fields/methods/blocks, static nested classes, final variables/methods/classes, effectively final, class initialization order'],
    ['equals-hashcode', 'equals and hashCode', 'contract, == vs equals, breaking HashSet/HashMap with a bad hashCode, mutable keys, records'],
    ['immutability', 'Immutable classes', 'designing immutable classes, defensive copies, String/wrapper immutability, thread safety of immutables'],
    ['solid', 'SOLID and composition', 'single responsibility, open/closed, Liskov substitution violations, interface segregation, dependency inversion, composition over inheritance'],
    ['inner-classes', 'Nested and inner classes', 'static nested vs inner, anonymous classes, local classes, capturing variables, memory leaks via inner classes'],
  ]),
  sec('java', 'Core Java', [
    ['jvm-basics', 'JDK, JRE and JVM', 'compilation to bytecode, class loading, JIT, platform independence, main method rules'],
    ['types', 'Data types and casting', 'primitives, ranges, overflow, implicit/explicit casting, integer division, char arithmetic, floating point precision'],
    ['wrappers', 'Wrappers and autoboxing', 'Integer cache (-128 to 127), == on wrappers, unboxing NullPointerException, valueOf vs new'],
    ['strings', 'Strings', 'string pool, immutability, intern, == vs equals on strings, concatenation at compile time vs runtime, StringBuilder vs StringBuffer'],
    ['operators', 'Operators and control flow', 'pre/post increment, short-circuit operators, ternary, switch fall-through, labeled break/continue, operator precedence'],
    ['arrays', 'Arrays', 'array initialization, default values, multidimensional arrays, Arrays.asList pitfalls, array covariance and ArrayStoreException'],
    ['exceptions', 'Exceptions', 'checked vs unchecked, hierarchy, try/catch/finally order, return in finally, try-with-resources and suppressed exceptions, custom exceptions, overriding and throws clause'],
    ['pass-by-value', 'Pass by value', 'Java is always pass-by-value, passing references, swapping objects, modifying object state inside methods'],
    ['object-methods', 'Object class methods', 'toString, equals, hashCode, clone (shallow vs deep), finalize deprecation, getClass'],
    ['generics', 'Generics', 'type erasure, bounded types, wildcards, PECS (? extends / ? super), generic methods, raw types, why List<Object> is not a supertype of List<String>'],
    ['enums', 'Enums', 'enum constructors and fields, values(), ordinal pitfalls, enum with abstract methods, EnumMap/EnumSet, singleton via enum'],
    ['serialization', 'Serialization', 'Serializable, serialVersionUID, transient, static fields not serialized, custom readObject/writeObject, security concerns'],
    ['reflection', 'Reflection and annotations', 'Class objects, reading annotations, retention policies, how frameworks use reflection, cost of reflection'],
  ]),
  sec('collections', 'Collections', [
    ['hierarchy', 'Collection hierarchy', 'Collection vs Collections, List/Set/Queue/Map interfaces, choosing the right collection'],
    ['list', 'ArrayList vs LinkedList', 'internal structure, time complexity of operations, resizing, RandomAccess, removing while iterating'],
    ['hashmap', 'HashMap internals', 'hashing, buckets, load factor, resize, treeification at 8, null key, hash collisions, why capacity is a power of two'],
    ['linkedhashmap-treemap', 'LinkedHashMap and TreeMap', 'insertion vs access order, LRU cache with removeEldestEntry, TreeMap red-black tree, navigable methods, comparator consistency'],
    ['set', 'Sets', 'HashSet internals, LinkedHashSet, TreeSet, duplicates with bad equals/hashCode, TreeSet with inconsistent comparator'],
    ['concurrent', 'Concurrent collections', 'ConcurrentHashMap vs Hashtable vs synchronizedMap, CopyOnWriteArrayList, BlockingQueue, null handling'],
    ['iterators', 'Iterators and fail-fast', 'ConcurrentModificationException, modCount, Iterator.remove, fail-safe iterators, removeIf'],
    ['queues', 'Queues, deques and heaps', 'PriorityQueue ordering and iteration order, ArrayDeque as stack/queue, Deque methods, heap complexity'],
    ['comparators', 'Comparable and Comparator', 'natural ordering, compareTo contract, Comparator.comparing chains, reversed, nullsFirst, integer overflow in compare'],
    ['immutable', 'Immutable and unmodifiable collections', 'List.of vs Collections.unmodifiableList vs Arrays.asList, nulls in List.of, defensive copies'],
  ]),
  sec('concurrency', 'Multithreading', [
    ['threads', 'Threads basics', 'Thread vs Runnable vs Callable, start vs run, thread lifecycle states, daemon threads, join, interrupts'],
    ['synchronized', 'synchronized and monitors', 'method vs block, object vs class lock, reentrancy, what synchronized guarantees'],
    ['volatile', 'volatile and the memory model', 'visibility, happens-before, why volatile is not atomic, double-checked locking, instruction reordering'],
    ['race-conditions', 'Race conditions', 'check-then-act, read-modify-write, lost updates, fixing with locks or atomics'],
    ['deadlock', 'Deadlock, livelock and starvation', 'four Coffman conditions, lock ordering, tryLock with timeout, detecting deadlocks with thread dumps'],
    ['wait-notify', 'wait, notify and sleep', 'wait/notify/notifyAll rules, spurious wakeups, sleep vs wait, producer-consumer'],
    ['locks', 'Lock API', 'ReentrantLock vs synchronized, fairness, ReadWriteLock, StampedLock, Condition'],
    ['atomics', 'Atomic classes and CAS', 'AtomicInteger, compareAndSet, ABA problem, LongAdder, when atomics are not enough'],
    ['executors', 'Executors and thread pools', 'fixed/cached/scheduled pools, ThreadPoolExecutor parameters, rejection policies, sizing CPU vs IO bound pools, shutdown'],
    ['futures', 'Future and CompletableFuture', 'Future.get blocking, thenApply vs thenCompose, allOf/anyOf, exception handling, which thread runs callbacks'],
    ['synchronizers', 'Synchronizers', 'CountDownLatch, CyclicBarrier, Semaphore, Phaser, use cases and differences'],
    ['threadlocal', 'ThreadLocal', 'per-thread state, memory leaks in thread pools, use in frameworks (request context, transactions)'],
    ['virtual-threads', 'Virtual threads (Java 21)', 'platform vs virtual threads, when they help, pinning with synchronized, structured concurrency basics'],
  ]),
  sec('jvm', 'JVM and memory', [
    ['memory-areas', 'Memory areas', 'heap, stack, metaspace, PC register, native stack, what lives where, escape analysis'],
    ['gc', 'Garbage collection', 'reachability, GC roots, generations, minor vs major GC, G1 and ZGC at a high level, stop-the-world'],
    ['references', 'Reference types', 'strong, soft, weak, phantom references, WeakHashMap, caches'],
    ['class-loading', 'Class loading', 'loading/linking/initialization, parent delegation, static initialization order, ClassNotFoundException vs NoClassDefFoundError'],
    ['oom', 'Memory problems', 'OutOfMemoryError types, StackOverflowError, memory leaks in Java, heap dumps, common tools (jstack, jmap, JFR)'],
  ]),
  sec('modern', 'Java 8 to 21', [
    ['lambdas', 'Lambdas and functional interfaces', 'Function/Predicate/Supplier/Consumer, effectively final capture, method references, this in lambdas'],
    ['streams', 'Streams API', 'lazy evaluation, intermediate vs terminal, map/filter/reduce, flatMap, short-circuiting, streams cannot be reused'],
    ['collectors', 'Collectors', 'groupingBy, partitioningBy, toMap duplicate keys, joining, counting, mapping downstream collectors'],
    ['optional', 'Optional', 'of vs ofNullable, orElse vs orElseGet, map/flatMap, anti-patterns'],
    ['parallel', 'Parallel streams', 'ForkJoinPool common pool, when parallel streams hurt, ordering, thread safety of side effects'],
    ['datetime', 'Date and time API', 'LocalDate/LocalDateTime/Instant/ZonedDateTime, immutability, Duration vs Period, time zones'],
    ['records-sealed', 'Records and sealed classes', 'record components, compact constructors, immutability limits, sealed/permits, exhaustiveness'],
    ['pattern-matching', 'Switch expressions and pattern matching', 'arrow switch, yield, pattern matching for instanceof and switch, record patterns, text blocks, var'],
  ]),
  sec('spring', 'Spring and Spring Boot', [
    ['ioc-di', 'IoC and dependency injection', 'constructor vs field vs setter injection, @Autowired resolution, @Qualifier, @Primary, circular dependencies'],
    ['beans', 'Bean scopes and lifecycle', 'singleton vs prototype vs request scope, prototype inside singleton, @PostConstruct/@PreDestroy, BeanPostProcessor'],
    ['boot', 'Spring Boot auto-configuration', '@SpringBootApplication, starters, conditional beans, application.properties and profiles, externalized configuration order'],
    ['mvc', 'Spring MVC request flow', 'DispatcherServlet, handler mapping, @RestController vs @Controller, @RequestBody/@PathVariable/@RequestParam, message converters'],
    ['validation-errors', 'Validation and error handling', '@Valid, Bean Validation annotations, @ControllerAdvice, @ExceptionHandler, ResponseEntity and status codes'],
    ['transactions', '@Transactional', 'propagation, isolation, rollback rules (checked vs unchecked), self-invocation and proxies, readOnly, transaction boundaries'],
    ['aop', 'Spring AOP and proxies', 'JDK dynamic proxy vs CGLIB, advice types, pointcuts, why private/final methods are not advised'],
    ['security', 'Spring Security', 'filter chain, authentication vs authorization, JWT vs sessions, password encoders, CORS vs CSRF, method security'],
    ['testing', 'Testing Spring apps', '@SpringBootTest vs @WebMvcTest vs @DataJpaTest, MockMvc, @MockBean, Testcontainers'],
  ]),
  sec('jpa', 'JPA and Hibernate', [
    ['entities', 'Entities and mapping', '@Entity, @Id generation strategies, @Column, embeddables, enums, equals/hashCode for entities'],
    ['relationships', 'Relationships', 'OneToMany/ManyToOne/ManyToMany, owning side, mappedBy, cascade types, orphanRemoval, bidirectional sync'],
    ['fetching', 'Lazy loading and N+1', 'lazy vs eager defaults, LazyInitializationException, N+1 problem, JOIN FETCH, entity graphs, batch size'],
    ['persistence-context', 'Persistence context', 'entity states, first-level cache, dirty checking, flush modes, merge vs persist, detached entities'],
    ['locking', 'Optimistic and pessimistic locking', '@Version, OptimisticLockException, PESSIMISTIC_WRITE, SELECT FOR UPDATE, when to use which'],
    ['queries', 'Queries and repositories', 'derived query methods, JPQL vs native SQL, @Query, pagination and sorting, projections, @Modifying'],
  ]),
  sec('rest', 'REST and APIs', [
    ['principles', 'REST principles', 'resources, statelessness, HTTP methods semantics, safe vs idempotent methods, PUT vs PATCH, HATEOAS basics'],
    ['status-codes', 'HTTP status codes', '200/201/204, 301/302/304, 400/401/403/404/409/422/429, 500/502/503/504, choosing the right one'],
    ['design', 'API design', 'versioning, pagination (offset vs cursor), filtering, error format, idempotency keys for POST, rate limiting headers'],
    ['auth', 'API authentication', 'API keys, sessions and cookies, JWT structure and validation, refresh tokens, OAuth 2.0 flows at a high level'],
  ]),
  sec('sql', 'SQL and databases', [
    ['joins', 'Joins', 'inner/left/right/full outer, self join, cross join, join on NULLs, join row counts with duplicates'],
    ['aggregation', 'GROUP BY and HAVING', 'aggregate functions, WHERE vs HAVING, COUNT(*) vs COUNT(col), grouping with NULLs'],
    ['subqueries', 'Subqueries and CTEs', 'correlated vs non-correlated, IN vs EXISTS, NOT IN with NULLs, WITH clauses, recursive CTEs'],
    ['window', 'Window functions', 'ROW_NUMBER, RANK, DENSE_RANK, PARTITION BY, running totals, LAG/LEAD, top N per group'],
    ['classic', 'Classic SQL problems', 'second/Nth highest salary, duplicates, employees earning more than managers, consecutive records, deleting duplicates'],
    ['indexes', 'Indexes', 'B-tree indexes, composite index column order, leftmost prefix, covering indexes, when indexes are not used, write cost'],
    ['normalization', 'Normalization and schema design', '1NF/2NF/3NF/BCNF, denormalization trade-offs, keys and constraints, modelling one-to-many and many-to-many'],
    ['transactions', 'ACID and transactions', 'atomicity, consistency, isolation, durability, commit/rollback, savepoints, autocommit'],
    ['isolation', 'Isolation levels and anomalies', 'dirty read, non-repeatable read, phantom, lost update, write skew, PostgreSQL defaults, MVCC'],
    ['locking', 'Database locking', 'row vs table locks, SELECT FOR UPDATE, SKIP LOCKED, deadlocks in databases, lock ordering'],
    ['scaling', 'Replication, partitioning and sharding', 'read replicas and replication lag, partitioning vs sharding, shard keys, hot partitions'],
    ['nosql', 'SQL vs NoSQL', 'document/key-value/column/graph stores, consistency trade-offs, when to choose which'],
  ]),
  sec('caching-messaging', 'Caching and messaging', [
    ['redis', 'Redis', 'data types, TTL and eviction policies, persistence (RDB/AOF), single-threaded model, use cases'],
    ['caching', 'Caching strategies', 'cache-aside, write-through, write-behind, invalidation, cache stampede, TTL choice, consistency with the database'],
    ['kafka', 'Kafka fundamentals', 'topics, partitions, offsets, consumer groups, ordering per partition, retention, replication and ISR'],
    ['delivery', 'Delivery guarantees', 'at-most-once, at-least-once, exactly-once, idempotent producers and consumers, retries, dead-letter topics'],
    ['patterns', 'Messaging patterns', 'transactional outbox, dual-write problem, saga, event sourcing basics, Kafka vs RabbitMQ'],
  ]),
  sec('os', 'Operating systems', [
    ['process-thread', 'Processes and threads', 'process vs thread, context switching, user vs kernel mode, system calls'],
    ['scheduling', 'CPU scheduling', 'FCFS, SJF, round robin, priority scheduling, starvation and aging'],
    ['memory', 'Memory management', 'paging, segmentation, virtual memory, page faults, TLB, thrashing, page replacement (LRU, FIFO)'],
    ['sync', 'Synchronization', 'critical section, mutex vs semaphore, monitors, producer-consumer, readers-writers, dining philosophers'],
    ['deadlocks', 'Deadlocks', 'necessary conditions, prevention, avoidance (banker\'s algorithm), detection and recovery'],
  ]),
  sec('networks', 'Computer networks', [
    ['models', 'OSI and TCP/IP', 'layers and their protocols, encapsulation, where routers/switches work'],
    ['tcp-udp', 'TCP and UDP', 'three-way handshake, reliability, flow vs congestion control, TIME_WAIT, when to use UDP'],
    ['http', 'HTTP and HTTPS', 'HTTP/1.1 vs HTTP/2 vs HTTP/3, keep-alive, TLS handshake basics, certificates, headers and caching'],
    ['dns-url', 'DNS and "type a URL"', 'DNS resolution steps, caching, TTL, what happens when you type a URL in a browser'],
    ['web', 'Web concepts', 'cookies vs sessions vs tokens, CORS, WebSockets vs polling vs SSE, load balancers L4 vs L7, proxies and CDNs'],
  ]),
  sec('dsa', 'DSA concepts', [
    ['complexity', 'Time and space complexity', 'Big-O of loops and recursion, amortized analysis, choosing complexity from constraints, space of recursion'],
    ['arrays-hashing', 'Arrays and hashing', 'hash map patterns, frequency counting, prefix sums, in-place tricks'],
    ['two-pointers', 'Two pointers and sliding window', 'when to use, fixed vs variable windows, sorted-array two pointers, typical complexity'],
    ['binary-search', 'Binary search', 'search on sorted arrays, boundaries and off-by-one, search on answer, rotated arrays'],
    ['linked-lists', 'Linked lists', 'reversal, fast/slow pointers, cycle detection, merging, dummy nodes'],
    ['stacks-queues', 'Stacks and queues', 'monotonic stack, balanced brackets, queue with stacks, deque uses'],
    ['trees', 'Trees and BST', 'traversals, height/diameter, BST properties and validation, LCA, balanced trees'],
    ['heaps', 'Heaps', 'heap operations and complexity, top K, k-way merge, median of a stream'],
    ['graphs', 'Graphs', 'BFS vs DFS, cycle detection, topological sort, shortest paths (BFS, Dijkstra), union-find'],
    ['recursion-backtracking', 'Recursion and backtracking', 'recursion trees, subsets/permutations/combinations, pruning, complexity of backtracking'],
    ['dp', 'Dynamic programming', 'overlapping subproblems, memoization vs tabulation, 1D/2D DP, knapsack, LIS, LCS, state design'],
    ['greedy', 'Greedy and intervals', 'when greedy works, interval scheduling, merging intervals, meeting rooms'],
    ['sorting', 'Sorting', 'quick/merge/heap sort complexity and stability, counting sort, Java Arrays.sort algorithms'],
    ['bits', 'Bit manipulation', 'XOR tricks, masks, counting bits, power of two checks, shifts and sign'],
  ]),
  sec('design', 'System design', [
    ['scalability', 'Scalability basics', 'vertical vs horizontal scaling, stateless services, load balancing algorithms, auto-scaling'],
    ['cap', 'CAP and consistency', 'CAP theorem, PACELC, strong vs eventual consistency, quorum reads/writes'],
    ['estimation', 'Back-of-the-envelope estimation', 'QPS, storage and bandwidth estimates, read/write ratios, powers of ten'],
    ['rate-limiting', 'Rate limiting', 'token bucket, leaky bucket, fixed vs sliding window, distributed rate limiting with Redis'],
    ['ids-hashing', 'IDs and consistent hashing', 'UUID vs Snowflake IDs, auto-increment trade-offs, consistent hashing and virtual nodes'],
    ['microservices', 'Microservices', 'monolith vs microservices, API gateway, service discovery, circuit breakers, retries with backoff and jitter'],
    ['reliability', 'Reliability and observability', 'idempotency, timeouts, bulkheads, health checks, logs/metrics/traces, SLOs and P99 latency'],
    ['lld', 'Low-level design and patterns', 'singleton, factory, builder, strategy, observer, decorator; class design for parking lot, LRU cache, elevator'],
  ]),
];

export const ALL_SUBS = MOCK_SECTIONS.flatMap((s) => s.subs.map((t) => ({ ...t, sectionId: s.id, sectionTitle: s.title })));

/** A whole-section test is stored under "sec:<sectionId>" and covers all its sub-topics. */
export const sectionTestId = (sectionId: string) => `sec:${sectionId}`;

/** Sub-topic or whole section, in the same shape. */
export function subById(id: string): (MockSubtopic & { sectionId: string; sectionTitle: string; whole?: boolean }) | undefined {
  if (id.startsWith('sec:')) {
    const sec = MOCK_SECTIONS.find((x) => x.id === id.slice(4));
    if (!sec) return undefined;
    return { id, title: `${sec.title} (whole section)`, points: sec.subs.map((t) => `${t.title}: ${t.points}`).join('; '), sectionId: sec.id, sectionTitle: sec.title, whole: true };
  }
  return ALL_SUBS.find((s) => s.id === id);
}

export const QUESTIONS_PER_MOCK = 10;
export const MOCK_PASS = 70;
/** Seconds per question for the timer */
export const SECONDS_PER_Q: Record<Exclude<MockLevel, 'mixed'>, number> = { easy: 60, medium: 90, hard: 120 };
export const LEVEL_LABEL: Record<MockLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard (FAANG)', mixed: 'Mixed' };

export interface MockQuestion {
  id: string; // short hash of the question text
  level: Exclude<MockLevel, 'mixed'>;
  type: 'concept' | 'output' | 'bug' | 'scenario' | 'complexity';
  question: string;
  code?: string;
  options: string[];
  answer: number;
  explanation: string;
  verified: boolean;
}

export interface MockAttempt {
  at: string;
  level: MockLevel;
  score: number;
  total: number;
  seconds: number;
  timedOut?: boolean;
}

export interface MockMistake {
  id: string;
  subId: string;
  level: MockQuestion['level'];
  question: string;
  code?: string;
  options: string[];
  answer: number;
  picked: number | null;
  explanation: string;
  at: string;
  addedToBank?: boolean;
}

export interface MockState {
  version: 1;
  attempts: Record<string, MockAttempt[]>;
  /** Question ids already shown per sub-topic (to avoid repeats) */
  seen: Record<string, string[]>;
  /** Short stems of recent questions per sub-topic, sent to the AI so it writes new ones */
  stems: Record<string, string[]>;
  reported: string[];
  mistakes: MockMistake[];
}

export const emptyMockState = (): MockState => ({ version: 1, attempts: {}, seen: {}, stems: {}, reported: [], mistakes: [] });

export function normalizeMock(x: Partial<MockState> | null | undefined): MockState {
  const e = emptyMockState();
  if (!x || x.version !== 1) return e;
  return { ...e, ...x };
}

export const pct = (a: Pick<MockAttempt, 'score' | 'total'>) => (a.total ? Math.round((a.score / a.total) * 100) : 0);

/** Best percentage for one level of a sub-topic, or null if never taken. */
export function best(s: MockState, subId: string, level: MockLevel): number | null {
  const xs = (s.attempts[subId] ?? []).filter((a) => a.level === level);
  return xs.length ? Math.max(...xs.map(pct)) : null;
}

/** Hard and Mixed open after 70%+ in Medium. */
export const hardUnlocked = (s: MockState, subId: string) => (best(s, subId, 'medium') ?? 0) >= MOCK_PASS;

export type SubStatus = 'not-started' | 'started' | 'easy' | 'medium' | 'faang';
export const STATUS_TEXT: Record<SubStatus, string> = {
  'not-started': 'Not started', started: 'In progress', easy: 'Easy cleared', medium: 'Medium cleared', faang: 'FAANG-ready',
};

export function subStatus(s: MockState, subId: string): SubStatus {
  if ((best(s, subId, 'hard') ?? 0) >= MOCK_PASS) return 'faang';
  if ((best(s, subId, 'medium') ?? 0) >= MOCK_PASS) return 'medium';
  if ((best(s, subId, 'easy') ?? 0) >= MOCK_PASS) return 'easy';
  return (s.attempts[subId] ?? []).length ? 'started' : 'not-started';
}

/** Weakest sub-topics: latest score below the pass mark, lowest first. */
export function weakSubs(s: MockState, n = 5): { id: string; title: string; sectionTitle: string; level: MockLevel; score: number }[] {
  const out: { id: string; title: string; sectionTitle: string; level: MockLevel; score: number }[] = [];
  for (const sub of ALL_SUBS) {
    const xs = s.attempts[sub.id] ?? [];
    const last = xs[xs.length - 1];
    if (last && pct(last) < MOCK_PASS) out.push({ id: sub.id, title: sub.title, sectionTitle: sub.sectionTitle, level: last.level, score: pct(last) });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, n);
}

/** Small stable hash for de-duplicating questions. */
export function qHash(text: string): string {
  let h = 2166136261;
  const t = text.toLowerCase().replace(/\s+/g, ' ').trim();
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
