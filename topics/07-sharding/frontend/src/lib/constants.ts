import type { ShardingStrategy, SkewPattern } from "./types";

export const PRIMARY_SHARDS = ["shard-0", "shard-1", "shard-2"] as const;
export const REPLICA_ID = "replica-0";

export const NODE_PORTS: Record<string, number> = {
  "shard-0": 5440,
  "shard-1": 5441,
  "shard-2": 5442,
  "replica-0": 5443,
};

export const NODE_ACCENT: Record<string, { text: string; bg: string; border: string; bar: string; hex: string }> = {
  "shard-0": {
    text: "text-sky-300",
    bg: "bg-sky-500/10",
    border: "border-sky-500/30",
    bar: "bg-sky-500",
    hex: "#38bdf8",
  },
  "shard-1": {
    text: "text-emerald-300",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    bar: "bg-emerald-500",
    hex: "#10b981",
  },
  "shard-2": {
    text: "text-violet-300",
    bg: "bg-violet-500/10",
    border: "border-violet-500/30",
    bar: "bg-violet-500",
    hex: "#8b5cf6",
  },
  "replica-0": {
    text: "text-amber-300",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    bar: "bg-amber-500",
    hex: "#f59e0b",
  },
};

export const REGIONS = ["US", "EU", "APAC", "AMER", "EMEA", "ASIA"] as const;

export const STRATEGY_META: Record<
  ShardingStrategy,
  { label: string; rule: string; strength: string; tradeoff: string }
> = {
  HASH_MODULO: {
    label: "Hash Modulo",
    rule: "abs(hash(userId)) % 3",
    strength: "Even write & read distribution for uniform or sequential IDs",
    tradeoff: "Range scans need scatter-gather; resizing N reshuffles keys",
  },
  RANGE_BASED: {
    label: "Range Based",
    rule: "<1000 → shard-0 · 1000..1999 → shard-1 · >=2000 → shard-2",
    strength: "Fast contiguous range scans & straightforward time/ID archival",
    tradeoff: "Severe hot-shard skew when new or celebrity users cluster",
  },
  GEO_DIRECTORY: {
    label: "Geo Directory",
    rule: "US/AMER → shard-0 · EU/EMEA → shard-1 · APAC/ASIA → shard-2",
    strength: "Data residency compliance & low regional latency",
    tradeoff: "Regional spikes (e.g., APAC_SPIKE) overload a single shard",
  },
};

export const SKEW_PATTERNS: {
  id: SkewPattern;
  label: string;
  description: string;
  hotspotStrategy: ShardingStrategy;
}[] = [
  {
    id: "HOT_USER_RANGE",
    label: "Hot User Range",
    description: "85% of orders use userId >= 2000 — hammers shard-2 under RANGE_BASED.",
    hotspotStrategy: "RANGE_BASED",
  },
  {
    id: "APAC_SPIKE",
    label: "APAC Regional Spike",
    description: "85% of orders originate in APAC — hammers shard-2 under GEO_DIRECTORY.",
    hotspotStrategy: "GEO_DIRECTORY",
  },
  {
    id: "UNIFORM",
    label: "Uniform Traffic",
    description: "Evenly distributed user IDs and regions across all 3 shards.",
    hotspotStrategy: "HASH_MODULO",
  },
];

export interface ChecklistStep {
  id: string;
  title: string;
  detail: string;
  tab: "router" | "distribution" | "experiments";
}

export const LEARN_CHECKLIST: ChecklistStep[] = [
  {
    id: "health",
    title: "Verify all 4 PostgreSQL nodes are UP",
    detail: "Confirm shard-0 (5440), shard-1 (5441), shard-2 (5442), and replica-0 (5443) pills are emerald in the sticky header.",
    tab: "router",
  },
  {
    id: "hash-write",
    title: "Route writes with HASH_MODULO",
    detail: "Create 3+ orders with different userIds and inspect the live SVG diagram and TraceSteps to see abs(hash(userId)) % 3 routing.",
    tab: "router",
  },
  {
    id: "scatter-gather",
    title: "Compare targeted lookup vs scatter-gather",
    detail: "Run a targeted lookup (1 shard) and a scatter-gather query (3 shards in parallel). Compare total rows scanned and tail latency.",
    tab: "router",
  },
  {
    id: "skew-lab",
    title: "Trigger hot-shard skew with RANGE_BASED",
    detail: "Switch to RANGE_BASED, run HOT_USER_RANGE skew test in Labs, and inspect the 3-strategy comparison showing why hash stays balanced.",
    tab: "experiments",
  },
  {
    id: "stale-read",
    title: "Reproduce a stale read and fix it with RYOW",
    detail: "Run the Replication Lag Lab (OFF vs ON) and watch replica-0 miss immediately after a primary write while RYOW pins the writer to primary.",
    tab: "experiments",
  },
  {
    id: "sql-console",
    title: "Inspect sample rows & SQL replication log",
    detail: "Open Distribution & SQL Console to verify shard distribution bars, pending async lag queue, and raw SQL statements across all 4 DBs.",
    tab: "distribution",
  },
];

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const LEARN_QUIZ: TriviaQuestion[] = [
  {
    id: "q1",
    question: "Which operation forces a scatter-gather query across all 3 shards under HASH_MODULO on userId?",
    options: [
      "SELECT * FROM orders WHERE order_id = ? AND user_id = 42",
      "SELECT * FROM orders WHERE region = 'US' ORDER BY updated_at DESC LIMIT 20",
      "INSERT INTO orders (order_id, user_id, ...) VALUES ('ORD-1', 42, ...)",
      "UPDATE orders SET status = 'PAID' WHERE user_id = 42 AND order_id = 'ORD-1'",
    ],
    correctIndex: 1,
    explanation: "Because the shard key is userId, filtering only by region lacks routing info and forces the router to fan out to all 3 primary shards and merge results.",
  },
  {
    id: "q2",
    question: "What determines the total wall-clock latency of a parallel scatter-gather query across 3 shards?",
    options: [
      "The sum of all 3 shard latencies",
      "The fastest shard latency",
      "The slowest shard latency (tail latency) plus merge overhead",
      "Always twice the average write latency",
    ],
    correctIndex: 2,
    explanation: "With parallel fan-out, the coordinator must wait for every shard to respond before merging and sorting, so tail latency equals max(shard_0, shard_1, shard_2).",
  },
  {
    id: "q3",
    question: "Why does RANGE_BASED sharding suffer severe hot-shard skew on monotonically increasing userIds?",
    options: [
      "Hash collisions increase over time",
      "All newly created users fall into the top range bucket on the same shard",
      "PostgreSQL disables indexes on range partitions",
      "Async replication stops forwarding writes to replicas",
    ],
    correctIndex: 1,
    explanation: "Sequential IDs cluster in the highest open-ended range (here userId >= 2000 on shard-2), concentrating active writes and reads onto a single node.",
  },
  {
    id: "q4",
    question: "What is the main drawback of naive hash modulo (hash(key) % N) when scaling from 3 to 4 shards?",
    options: [
      "Reads stop working on primary nodes",
      "Nearly all existing keys remap to a different shard and must be moved",
      "Duplicate rows appear on every shard",
      "Data residency rules automatically trigger",
    ],
    correctIndex: 1,
    explanation: "Changing N changes the modulo result for most keys (~75% moving from 3 to 4). Consistent hashing minimizes data movement to roughly 1/N.",
  },
  {
    id: "q5",
    question: "In this lab, what happens when readFromReplica=true and readYourWritesEnabled=false right after a write?",
    options: [
      "The write blocks until replica-0 acknowledges",
      "The router rejects the read with HTTP 409",
      "The read hits replica-0 before async lag expires, causing a stale read or missing row",
      "The router automatically runs scatter-gather instead",
    ],
    correctIndex: 2,
    explanation: "With async replication lag, the primary commits first and schedules the replica upsert later. An unguarded replica read inside that lag window sees stale state.",
  },
  {
    id: "q6",
    question: "How does Read-Your-Own-Writes (RYOW) prevent self-inflicted stale reads while still using replicas?",
    options: [
      "By turning all replication into synchronous two-phase commit",
      "By pinning a user's reads to their primary shard until their recent write fence expires",
      "By disabling replicas whenever traffic exceeds 10 RPS",
      "By duplicating every row onto all 3 primary shards",
    ],
    correctIndex: 1,
    explanation: "Tracking lastWriteByUser for the replication lag window routes only the recent writer to the primary while letting other users keep offloading reads to replica-0.",
  },
  {
    id: "q7",
    question: "Which sharding strategy is the strongest fit for GDPR/regional data residency compliance?",
    options: [
      "HASH_MODULO",
      "RANGE_BASED",
      "GEO_DIRECTORY",
      "Random round-robin",
    ],
    correctIndex: 2,
    explanation: "GEO_DIRECTORY maps region codes (e.g., EU/EMEA → shard-1) via a lookup directory so regional records stay pinned to the compliant shard.",
  },
  {
    id: "q8",
    question: "What risk does GEO_DIRECTORY introduce during an APAC_SPIKE traffic event?",
    options: [
      "Zero impact because hashing spreads APAC traffic",
      "Hot-shard overload on shard-2 while shard-0 and shard-1 sit underutilized",
      "All EU reads return APAC rows",
      "PRIMARY shards automatically merge into one DB",
    ],
    correctIndex: 1,
    explanation: "Regional isolation trades load balance for locality: a burst in one geography concentrates both storage and compute load on that region's shard.",
  },
  {
    id: "q9",
    question: "Why does the backend detect stale reads by comparing replica-0 row version against the primary shard?",
    options: [
      "To verify both whether the row is missing on the replica or trails a newer primary update",
      "Because PostgreSQL cannot store timestamps",
      "To force replica-0 to become the new leader",
      "To skip SQL query logging",
    ],
    correctIndex: 0,
    explanation: "A stale read occurs either when a brand-new order hasn't arrived yet (miss) or when an updated order on replica-0 has a lower version than the primary.",
  },
  {
    id: "q10",
    question: "In the Skew Lab, a skewRatio of 1.0x vs 5.0x indicates what?",
    options: [
      "1.0x means all shards are empty; 5.0x means 5 shards are online",
      "1.0x is perfectly balanced (max == min); 5.0x means the hottest shard holds 5x the rows of the coldest shard",
      "1.0x is slowest latency; 5.0x is 5x faster",
      "Ratio measures only replica lag milliseconds",
    ],
    correctIndex: 1,
    explanation: "skewRatio = max(counts) / min(counts) (or max when min is 0). Values near 1.0x reflect even balance; >= 1.8x–2.0x signal hot-shard skew.",
  },
];

export function formatMs(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "0.00ms";
  return `${value.toFixed(2)}ms`;
}

export function formatCurrency(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "$0.00";
  return `$${Number(value).toFixed(2)}`;
}

export function formatTime(iso: string | undefined | null): string {
  if (!iso) return "--:--:--";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return "--:--:--";
  }
}

export function predictPrimaryShard(strategy: ShardingStrategy, userId: number, region: string): string {
  const norm = (region || "US").trim().toUpperCase();
  if (strategy === "RANGE_BASED") {
    if (userId < 1000) return "shard-0";
    if (userId < 2000) return "shard-1";
    return "shard-2";
  }
  if (strategy === "GEO_DIRECTORY") {
    if (["US", "AMER", "NA", "LATAM"].includes(norm)) return "shard-0";
    if (["EU", "EMEA"].includes(norm)) return "shard-1";
    if (["APAC", "ASIA"].includes(norm)) return "shard-2";
    return "shard-0";
  }
  // Matches Java Long.hashCode(long value) = (int)(value ^ (value >>> 32))
  const big = BigInt(Math.trunc(Number.isFinite(userId) ? userId : 0));
  const unsigned = BigInt.asUintN(64, big);
  const xor = unsigned ^ (unsigned >> 32n);
  const hash = Number(BigInt.asIntN(32, xor));
  const idx = hash === -2147483648 ? 0 : Math.abs(hash) % 3;
  return PRIMARY_SHARDS[idx];
}
