import type {
  CacheConfig,
  CacheStatus,
  CacheStrategy,
  EvictionPolicy,
} from "./types";

export const REDIS_INSIGHT_URL = "http://localhost:5540";

export interface ScenarioPreset {
  id: string;
  name: string;
  description: string;
  tags: string[];
  config: Partial<CacheConfig>;
  accent: "sky" | "cyan" | "teal" | "violet";
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "high-read-ecommerce",
    name: "High-Read E-Commerce",
    description: "Balanced lazy-loading read cache with moderate DB latency.",
    tags: ["CACHE_ASIDE", "TTL 60s", "DB 250ms", "allkeys-lru"],
    config: {
      strategy: "CACHE_ASIDE",
      ttlSeconds: 60,
      simulatedDbLatencyMs: 250,
      evictionPolicy: "allkeys-lru",
      stampedeProtection: false,
      nullCachingEnabled: false,
    },
    accent: "sky",
  },
  {
    id: "write-heavy-inventory",
    name: "Write-Heavy Inventory",
    description: "Fast async Redis writes flushed to Postgres in batches.",
    tags: ["WRITE_BEHIND", "TTL 45s", "DB 300ms", "WB 1500ms", "allkeys-lru"],
    config: {
      strategy: "WRITE_BEHIND",
      ttlSeconds: 45,
      simulatedDbLatencyMs: 300,
      writeBehindDelayMs: 1500,
      evictionPolicy: "allkeys-lru",
    },
    accent: "cyan",
  },
  {
    id: "thundering-herd-shield",
    name: "Thundering Herd Shield",
    description: "Short TTL under high latency guarded by mutex coalescing.",
    tags: ["CACHE_ASIDE", "TTL 15s", "DB 400ms", "Stampede ON"],
    config: {
      strategy: "CACHE_ASIDE",
      ttlSeconds: 15,
      simulatedDbLatencyMs: 400,
      stampedeProtection: true,
      nullCachingEnabled: false,
    },
    accent: "teal",
  },
  {
    id: "penetration-guard",
    name: "Penetration Guard",
    description: "Loader-managed reads shielded with negative/null caching.",
    tags: ["READ_THROUGH", "TTL 30s", "DB 250ms", "Null ON"],
    config: {
      strategy: "READ_THROUGH",
      ttlSeconds: 30,
      simulatedDbLatencyMs: 250,
      nullCachingEnabled: true,
      stampedeProtection: false,
    },
    accent: "violet",
  },
];

export function isPresetActive(
  config: CacheConfig,
  preset: ScenarioPreset
): boolean {
  const entries = Object.entries(preset.config) as [
    keyof CacheConfig,
    CacheConfig[keyof CacheConfig],
  ][];
  return entries.every(([key, value]) => config[key] === value);
}

export interface StrategyMeta {
  id: CacheStrategy;
  label: string;
  shortLabel: string;
  category: "Read" | "Write";
  summary: string;
  tradeoff: string;
  readBehavior: string;
  writeBehavior: string;
}

export const STRATEGIES: StrategyMeta[] = [
  {
    id: "CACHE_ASIDE",
    label: "Cache-Aside",
    shortLabel: "Lazy Load",
    category: "Read",
    summary: "App checks Redis first; on miss, reads DB and populates cache.",
    tradeoff: "Resilient to cache failure; first read is always a cold miss.",
    readBehavior: "Redis GET -> miss -> PG SELECT -> Redis SET",
    writeBehavior: "PG UPDATE -> Redis DEL (invalidate)",
  },
  {
    id: "READ_THROUGH",
    label: "Read-Through",
    shortLabel: "Loader Managed",
    category: "Read",
    summary: "Cache provider transparently loads from DB on miss before returning.",
    tradeoff: "Cleaner app code; couples cache layer to data-source schema.",
    readBehavior: "App asks Cache -> Cache loads PG on miss -> returns",
    writeBehavior: "PG UPDATE -> Redis DEL (invalidate)",
  },
  {
    id: "WRITE_THROUGH",
    label: "Write-Through",
    shortLabel: "Sync Write",
    category: "Write",
    summary: "Writes hit Redis and PostgreSQL synchronously in the same request.",
    tradeoff: "Strong read freshness; higher write latency on every mutation.",
    readBehavior: "Redis GET -> warm hits from prior writes",
    writeBehavior: "PG UPDATE + Redis SET (both synchronous)",
  },
  {
    id: "WRITE_BEHIND",
    label: "Write-Behind",
    shortLabel: "Async Flush",
    category: "Write",
    summary: "Writes return immediately after Redis SET; DB flushes asynchronously.",
    tradeoff: "Ultra-fast write latency; risk of data loss if cache crashes.",
    readBehavior: "Redis GET -> serves latest unflushed value",
    writeBehavior: "Redis SET -> return -> queued async PG flush",
  },
  {
    id: "WRITE_AROUND",
    label: "Write-Around",
    shortLabel: "Skip Cache",
    category: "Write",
    summary: "Writes go straight to PostgreSQL and invalidate any stale cache entry.",
    tradeoff: "Prevents cache pollution for cold writes; next read is a miss.",
    readBehavior: "Redis GET -> miss after recent write -> reloads",
    writeBehavior: "PG UPDATE only (+ Redis DEL if present)",
  },
];

export interface EvictionPolicyMeta {
  id: EvictionPolicy;
  label: string;
  description: string;
}

export const EVICTION_POLICIES: EvictionPolicyMeta[] = [
  {
    id: "allkeys-lru",
    label: "allkeys-lru",
    description: "Evicts least recently used keys across all keys (recommended general default).",
  },
  {
    id: "allkeys-lfu",
    label: "allkeys-lfu",
    description: "Evicts least frequently used keys — ideal for skewed hot-key workloads.",
  },
  {
    id: "volatile-lru",
    label: "volatile-lru",
    description: "Evicts LRU keys only among keys with an explicit TTL set.",
  },
  {
    id: "volatile-ttl",
    label: "volatile-ttl",
    description: "Evicts keys with the shortest remaining TTL first.",
  },
  {
    id: "allkeys-random",
    label: "allkeys-random",
    description: "Evicts random keys across the keyspace with minimal CPU overhead.",
  },
  {
    id: "noeviction",
    label: "noeviction",
    description: "Returns errors on writes when maxmemory is reached; never drops keys.",
  },
];

export const MAX_MEMORY_OPTIONS = [16, 32, 64, 128, 256, 512];

export interface StatusStyle {
  label: string;
  badge: string;
  text: string;
  dot: string;
  bar: string;
  hex: string;
}

export const STATUS_STYLES: Record<CacheStatus, StatusStyle> = {
  HIT: {
    label: "HIT",
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    text: "text-emerald-400",
    dot: "bg-emerald-400",
    bar: "bg-emerald-500",
    hex: "#10b981",
  },
  MISS: {
    label: "MISS",
    badge: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    text: "text-amber-400",
    dot: "bg-amber-400",
    bar: "bg-amber-500",
    hex: "#f59e0b",
  },
  BYPASSED: {
    label: "BYPASSED",
    badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    text: "text-rose-400",
    dot: "bg-rose-400",
    bar: "bg-rose-500",
    hex: "#f43f5e",
  },
  NULL_HIT: {
    label: "NULL HIT",
    badge: "border-violet-500/40 bg-violet-500/15 text-violet-300",
    text: "text-violet-400",
    dot: "bg-violet-400",
    bar: "bg-violet-500",
    hex: "#a78bfa",
  },
  WRITE_THROUGH: {
    label: "WRITE-THROUGH",
    badge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    text: "text-sky-400",
    dot: "bg-sky-400",
    bar: "bg-sky-500",
    hex: "#38bdf8",
  },
  WRITE_BEHIND: {
    label: "WRITE-BEHIND",
    badge: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
    text: "text-cyan-400",
    dot: "bg-cyan-400",
    bar: "bg-cyan-500",
    hex: "#22d3ee",
  },
  WRITE_AROUND: {
    label: "WRITE-AROUND",
    badge: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
    text: "text-indigo-400",
    dot: "bg-indigo-400",
    bar: "bg-indigo-500",
    hex: "#818cf8",
  },
  INVALIDATED: {
    label: "INVALIDATED",
    badge: "border-orange-500/40 bg-orange-500/15 text-orange-300",
    text: "text-orange-400",
    dot: "bg-orange-400",
    bar: "bg-orange-500",
    hex: "#fb923c",
  },
  STAMPEDE_COALESCED: {
    label: "COALESCED",
    badge: "border-teal-500/40 bg-teal-500/15 text-teal-300",
    text: "text-teal-400",
    dot: "bg-teal-400",
    bar: "bg-teal-500",
    hex: "#2dd4bf",
  },
};

export function getStatusStyle(status: string): StatusStyle {
  return (
    STATUS_STYLES[status as CacheStatus] ?? {
      label: status,
      badge: "border-slate-600/50 bg-slate-700/40 text-slate-300",
      text: "text-slate-300",
      dot: "bg-slate-400",
      bar: "bg-slate-500",
      hex: "#94a3b8",
    }
  );
}

export interface LabStep {
  id: string;
  number: number;
  title: string;
  goal: string;
  instructions: string;
  expectedObservation: string;
  targetTab: "playground" | "inspector" | "experiments";
}

export const LAB_STEPS: LabStep[] = [
  {
    id: "cold-vs-hot",
    number: 1,
    title: "Cold Miss vs Hot Hit",
    goal: "Observe the latency gap between PostgreSQL and Redis.",
    instructions:
      "Flush the cache, keep Cache ON with Cache-Aside, then click GET on any product twice in a row.",
    expectedObservation:
      "First request is MISS (slow, hits PostgreSQL). Second request is HIT (sub-few-ms from Redis) and increments DB Queries Saved.",
    targetTab: "playground",
  },
  {
    id: "disable-bypass",
    number: 2,
    title: "Disable Cache & Observe Bypass",
    goal: "Verify graceful degradation when Redis is bypassed.",
    instructions:
      "Flip the top-bar Cache toggle to OFF (or click Bypass on a row) and GET a product.",
    expectedObservation:
      "Trace reports BYPASSED, dbQueried is true, and latency reflects simulated DB latency every single time.",
    targetTab: "playground",
  },
  {
    id: "custom-ttl-expire",
    number: 3,
    title: "Custom TTL & Live Expiration",
    goal: "Watch Redis TTL countdowns tick and auto-evict.",
    instructions:
      "Re-enable cache, GET a product, switch to Redis Inspector, set its TTL to 10s, and wait for it to reach 0.",
    expectedObservation:
      "The TTL bar shrinks live every second. Once expired, the key disappears and the next GET becomes a cold MISS.",
    targetTab: "inspector",
  },
  {
    id: "write-strategies",
    number: 4,
    title: "Write-Through vs Write-Behind",
    goal: "Compare synchronous durability against async write batching.",
    instructions:
      "Switch Strategy to WRITE_THROUGH and edit a product price. Then switch to WRITE_BEHIND (delay 2500ms), edit again, and watch the Pending Write-Behind badge.",
    expectedObservation:
      "Write-Through pays DB latency inline. Write-Behind returns almost instantaneously from Redis and flushes to PostgreSQL asynchronously.",
    targetTab: "playground",
  },
  {
    id: "stampede-lab",
    number: 5,
    title: "Trigger Cache Stampede OFF vs ON",
    goal: "See how request coalescing protects your database from thundering herds.",
    instructions:
      "Open Failure & Benchmark Labs. Run Stampede with Stampede Protection OFF (concurrency 12), then toggle it ON and re-run.",
    expectedObservation:
      "OFF sends many duplicate queries straight to Postgres. ON lets 1 mutex holder query DB while the other 11 requests coalesce or hit warm cache.",
    targetTab: "experiments",
  },
  {
    id: "penetration-lab",
    number: 6,
    title: "Trigger Cache Penetration OFF vs ON",
    goal: "Defend against repeated queries for non-existent IDs.",
    instructions:
      "Run the Penetration Simulator for ID 99999 with Null Caching OFF, then enable Null Caching and run again.",
    expectedObservation:
      "OFF hits PostgreSQL on every request. ON stores a violet NULL sentinel in Redis so subsequent misses return NULL_HIT without touching the DB.",
    targetTab: "experiments",
  },
];

export interface TriviaQuestion {
  id: number;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 1,
    topic: "Read Patterns",
    question:
      "What is the primary operational difference between Cache-Aside and Read-Through?",
    options: [
      "Cache-Aside is only used for writes, while Read-Through is only for reads.",
      "In Cache-Aside the application orchestrates miss loading from the DB; in Read-Through the cache layer itself transparently loads missing entries.",
      "Read-Through never suffers from cold misses because it preloads all rows at boot.",
      "Cache-Aside guarantees zero stale data without invalidation.",
    ],
    correctIndex: 1,
    explanation:
      "With Cache-Aside (lazy loading), application code explicitly calls cache.get(), falls back to the DB on miss, and calls cache.set(). With Read-Through, the cache provider owns the loader callback and fetches from the DB transparently on a miss.",
  },
  {
    id: 2,
    topic: "Write Patterns",
    question:
      "Why do financial ledgers usually avoid Write-Behind (Write-Back) caching?",
    options: [
      "Write-Behind is slower than Write-Through on the request path.",
      "It forbids storing TTLs in Redis.",
      "Acknowledged writes sit temporarily in memory before flushing to the DB, risking permanent data loss if the cache node crashes.",
      "Write-Behind requires locking every table in PostgreSQL.",
    ],
    correctIndex: 2,
    explanation:
      "Write-Behind achieves ultra-low write latency by acknowledging after updating Redis and batching/delaying the DB write asynchronously. If Redis fails before the flush completes, committed-looking updates can be lost.",
  },
  {
    id: 3,
    topic: "Eviction Policies",
    question:
      "A flash-sale catalog has 1 key hit 50,000 times/min and millions of one-off long-tail product scans. Which Redis policy best preserves the hot key?",
    options: [
      "allkeys-random",
      "noeviction",
      "allkeys-lfu",
      "volatile-ttl",
    ],
    correctIndex: 2,
    explanation:
      "allkeys-lfu tracks access frequency using a Morris counter with decay, so scanning millions of one-off keys won't push out a heavily accessed hot key the way LRU (recency-only) can under scan workloads.",
  },
  {
    id: 4,
    topic: "Cache Stampede",
    question:
      "Besides a distributed mutex/singleflight lock, which technique prevents thundering herds by refreshing a hot key just before its TTL expires?",
    options: [
      "Consistent hashing",
      "Probabilistic early expiration (XFetch)",
      "Disabling Redis persistence",
      "Switching from TCP to UDP",
    ],
    correctIndex: 1,
    explanation:
      "Probabilistic early expiration (e.g., XFetch) lets a single request stochastically decide to recompute the value slightly before TTL hits 0, keeping the key warm without blocking concurrent readers behind a lock.",
  },
  {
    id: 5,
    topic: "Cache Penetration",
    question:
      "An attacker floods GET /products/{random_nonexistent_id}. Which pair of defenses stops every request from hitting PostgreSQL?",
    options: [
      "Write-Behind and longer session cookies",
      "Null/sentinel caching with short TTL and/or a Bloom filter in front of the cache",
      "Increasing Redis maxmemory and disabling TLS",
      "Changing eviction policy to noeviction",
    ],
    correctIndex: 1,
    explanation:
      "Normal caching only caches rows that exist. Null caching stores a short-lived sentinel for missing IDs (blocking repeats of the same bad ID), while a Bloom filter rejects almost all non-existent random IDs in O(k) memory before touching Redis or the DB.",
  },
  {
    id: 6,
    topic: "Cache Avalanche",
    question:
      "You warm 100,000 product keys at midnight with an identical 3600s TTL. At 01:00 DB CPU hits 100%. What is the simplest, highest-leverage fix?",
    options: [
      "Add randomized TTL jitter (e.g., 3600s ± 10%) so expirations spread smoothly over time",
      "Reduce TTL to 60 seconds so misses are smaller",
      "Disable connection pooling in the app",
      "Use GETALL instead of GET",
    ],
    correctIndex: 0,
    explanation:
      "Synchronized TTL expiration causes a cache avalanche where huge batches of keys expire simultaneously. Adding random jitter (plus circuit breakers / soft TTLs for critical data) desynchronizes reloads across the window.",
  },
  {
    id: 7,
    topic: "Hot Key Problem",
    question:
      "A single celebrity profile key saturates the NIC/CPU of one Redis shard despite Redis Cluster having 12 nodes. How do you relieve that shard?",
    options: [
      "Add a short-lived L1 in-process local cache (and/or replicate the hot key across shards with key suffixes)",
      "Switch from JSON to XML serialization",
      "Increase the TTL from 1 minute to 10 years",
      "Force all writes to bypass Redis",
    ],
    correctIndex: 0,
    explanation:
      "All requests for a single key hash to the same cluster slot/shard. A tiny L1 local cache (e.g. Caffeine with 1–5s TTL) or salted hot-key copies distributes read load off the single hot shard.",
  },
  {
    id: 8,
    topic: "Consistency",
    question:
      "Under concurrent Cache-Aside read + write, why is 'update DB first, then delete cache' usually preferred over 'delete cache first, then update DB'?",
    options: [
      "Deleting cache first is illegal in Redis.",
      "With delete-first, a concurrent reader immediately sees a miss, reads the old DB value, and writes stale data back after the writer finishes—persisting until TTL expiry.",
      "Updating DB first automatically rolls back Redis inside PostgreSQL transactions.",
      "Update-first avoids any network call to Redis.",
    ],
    correctIndex: 1,
    explanation:
      "In the delete-first race, Reader A reads the pre-commit DB value and writes it back into cache right after Writer B commits—leaving stale data for the full TTL. In update-first, the rare stale write window requires Reader A to start before Writer B commits AND finish its cache SET after Writer B's DEL, which is much less likely.",
  },
  {
    id: 9,
    topic: "TTL & Policies",
    question:
      "What happens when Redis runs with `volatile-lru` and hits `maxmemory`, but none of your keys have a TTL configured?",
    options: [
      "Redis automatically switches to allkeys-lru.",
      "Redis evicts the oldest keys anyway.",
      "Redis behaves like noeviction and rejects new writes with an OOM error.",
      "Redis flushes the entire database to disk and restarts.",
    ],
    correctIndex: 2,
    explanation:
      "All `volatile-*` policies only consider keys with an expiration (`EXPIRE`/`TTL`). If no keys have a TTL, there are zero eviction candidates, so Redis returns OOM errors on writes just like `noeviction`.",
  },
  {
    id: 10,
    topic: "Redis Internals",
    question:
      "Because Redis executes commands on a single main event-loop thread, which command is dangerous in production on a 5-million-key instance?",
    options: [
      "GET product:101",
      "KEYS *",
      "SCAN 0 MATCH product:* COUNT 100",
      "EXPIRE product:101 60",
    ],
    correctIndex: 1,
    explanation:
      "`KEYS *` is O(N) and blocks the single-threaded event loop until the entire keyspace is scanned, stalling every client request and triggering timeouts/failovers. Always use incremental `SCAN` in production.",
  },
];
