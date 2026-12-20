import type { Algorithm, KeyStrategy, RateLimitConfig } from "./types";

export const DEFAULT_CONFIG: RateLimitConfig = {
  enabled: true,
  algorithm: "TOKEN_BUCKET",
  capacity: 10,
  windowSeconds: 10,
  refillRatePerSecond: 2,
  keyStrategy: "CLIENT_ID",
  failOpen: true,
};

export interface AlgorithmMeta {
  id: Algorithm;
  name: string;
  shortName: string;
  dataType: string;
  time: string;
  space: string;
  boundarySafe: boolean;
  summary: string;
  accent: string;
}

export const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: "TOKEN_BUCKET",
    name: "Token Bucket",
    shortName: "TB",
    dataType: "HASH",
    time: "O(1)",
    space: "O(1)",
    boundarySafe: true,
    summary: "Allows controlled bursts up to capacity while refilling at a steady rate.",
    accent: "#38bdf8",
  },
  {
    id: "LEAKY_BUCKET",
    name: "Leaky Bucket",
    shortName: "LB",
    dataType: "HASH",
    time: "O(1)",
    space: "O(1)",
    boundarySafe: true,
    summary: "Queues requests up to capacity and drains at a strict constant outflow rate.",
    accent: "#2dd4bf",
  },
  {
    id: "FIXED_WINDOW",
    name: "Fixed Window",
    shortName: "FW",
    dataType: "STRING",
    time: "O(1)",
    space: "O(1)",
    boundarySafe: false,
    summary: "Fast integer counter per discrete window; vulnerable to 2x boundary spikes.",
    accent: "#f59e0b",
  },
  {
    id: "SLIDING_WINDOW_LOG",
    name: "Sliding Window Log",
    shortName: "SWL",
    dataType: "ZSET",
    time: "O(log N)",
    space: "O(limit)",
    boundarySafe: true,
    summary: "Exact rolling window tracking every accepted timestamp in a sorted set.",
    accent: "#a78bfa",
  },
  {
    id: "SLIDING_WINDOW_COUNTER",
    name: "Sliding Window Counter",
    shortName: "SWC",
    dataType: "STRING × 2",
    time: "O(1)",
    space: "O(1)",
    boundarySafe: true,
    summary: "Weighted blend of previous and current window counters for O(1) smoothing.",
    accent: "#34d399",
  },
];

export const KEY_STRATEGIES: { id: KeyStrategy; label: string; hint: string }[] = [
  { id: "CLIENT_ID", label: "Client ID", hint: "Per authenticated user or tenant" },
  { id: "API_KEY", label: "API Key", hint: "Masked prefix/suffix in Redis key" },
  { id: "IP_ADDRESS", label: "IP Address", hint: "Best for unauthenticated edge limits" },
];

export interface LabChecklistItem {
  id: string;
  title: string;
  detail: string;
  tab: "playground" | "inspector" | "labs";
}

export const LAB_CHECKLIST: LabChecklistItem[] = [
  {
    id: "step-1",
    title: "Exhaust a Token Bucket and inspect HTTP 429 headers",
    detail: "Set capacity to 5, click Send Burst (15), and verify Retry-After and X-RateLimit-Remaining=0.",
    tab: "playground",
  },
  {
    id: "step-2",
    title: "Wait for refill and observe recovery",
    detail: "Pause 2–3 seconds and send a single request to watch tokens refill without resetting Redis.",
    tab: "playground",
  },
  {
    id: "step-3",
    title: "Trigger the Fixed-Window 2x Boundary Spike Attack",
    detail: "Run the Boundary Attack Lab and compare Fixed Window (up to 2.0x) against Sliding Window Log (1.0x).",
    tab: "labs",
  },
  {
    id: "step-4",
    title: "Compare all 5 algorithms side by side",
    detail: "Run the 5-Algorithm Comparison and observe how each handles an identical tight burst.",
    tab: "labs",
  },
  {
    id: "step-5",
    title: "Inspect Redis key structures & Lua script SHA1s",
    detail: "Open the Redis Lua Inspector and compare HASH (Token/Leaky), STRING (Fixed/SWC), and ZSET (SWL).",
    tab: "inspector",
  },
  {
    id: "step-6",
    title: "Verify global bypass with the ON/OFF toggle",
    detail: "Turn the Rate Limiter OFF in the sticky header and confirm requests return HTTP 200 (bypassed).",
    tab: "playground",
  },
];

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: "q1",
    question: "Why do distributed rate limiters execute algorithms inside Redis Lua scripts?",
    options: [
      "Lua automatically compresses Redis memory by 10x",
      "Redis executes a Lua script atomically on a single thread, preventing check-then-act race conditions",
      "Lua allows horizontal sharding without hash tags",
      "HTTP 429 headers can only be generated inside Redis",
    ],
    correctIndex: 1,
    explanation:
      "Without atomic execution, two API nodes can read the same remaining count concurrently and both admit requests beyond the cap.",
  },
  {
    id: "q2",
    question: "Which algorithm is classically vulnerable to allowing 2x the configured limit across a window edge?",
    options: ["Token Bucket", "Sliding Window Log", "Fixed Window Counter", "Leaky Bucket"],
    correctIndex: 2,
    explanation:
      "Sending N requests at the end of window k and N requests at the start of window k+1 slips 2N requests through in a brief span.",
  },
  {
    id: "q3",
    question: "What is the space complexity per client of Sliding Window Log?",
    options: ["O(1)", "O(log N)", "O(limit)", "O(windowSeconds^2)"],
    correctIndex: 2,
    explanation:
      "Sliding Window Log stores a timestamp entry for every accepted request inside the current rolling window in a Redis ZSET.",
  },
  {
    id: "q4",
    question: "Why does this lab wrap `{strategy:identity}` in curly braces in Redis keys?",
    options: [
      "To enable JSON parsing inside Redis",
      "They are Redis Cluster hash tags guaranteeing multi-key algorithms land on the same shard",
      "To prevent key expiration under volatile-ttl",
      "To escape special characters in IPv6 addresses",
    ],
    correctIndex: 1,
    explanation:
      "Redis Cluster rejects multi-key Lua scripts with CROSSSLOT errors unless all keys share the same hash slot via `{...}`.",
  },
  {
    id: "q5",
    question: "How does Sliding Window Counter avoid storing every request timestamp?",
    options: [
      "It keeps a Bloom filter of request IDs",
      "It computes a weighted sum of the previous window counter and the current window counter",
      "It samples only 10% of incoming traffic",
      "It sleeps until the next discrete boundary",
    ],
    correctIndex: 1,
    explanation:
      "Approximating the rolling window as `prevCount * overlapRatio + currCount` achieves O(1) memory while smoothing boundary spikes.",
  },
  {
    id: "q6",
    question: "When should an API gateway prefer Fail-Open over Fail-Closed if Redis goes down?",
    options: [
      "On high-value login or OTP verification endpoints against brute force",
      "On general read-heavy product/content endpoints where availability outweighs brief quota loss",
      "Never — rate limiters must always return HTTP 500 on Redis timeouts",
      "Only when using Fixed Window counters",
    ],
    correctIndex: 1,
    explanation:
      "Fail-Open keeps the business online during cache/limiter outages; Fail-Closed protects sensitive or costly endpoints from abuse.",
  },
  {
    id: "q7",
    question: "What is the main operational difference between Token Bucket and Leaky Bucket?",
    options: [
      "Token Bucket cannot run in Redis",
      "Token Bucket allows short bursts up to capacity; Leaky Bucket smooths outflow to a constant rate",
      "Leaky Bucket stores every timestamp in a sorted set",
      "Token Bucket only works per IP address",
    ],
    correctIndex: 1,
    explanation:
      "Both use O(1) state, but Token Bucket is burst-friendly while Leaky Bucket shapes traffic to protect steady-rate downstream services.",
  },
  {
    id: "q8",
    question: "Which HTTP status code and header tell well-behaved clients to back off?",
    options: [
      "403 Forbidden + Cache-Control",
      "429 Too Many Requests + Retry-After",
      "503 Service Unavailable + ETag",
      "409 Conflict + Location",
    ],
    correctIndex: 1,
    explanation:
      "RFC 6585 defines HTTP 429 Too Many Requests, paired with `Retry-After` and `X-RateLimit-*` quota headers.",
  },
  {
    id: "q9",
    question: "Which Redis maxmemory eviction policy is safest for a dedicated rate-limiter instance when memory fills?",
    options: ["allkeys-random", "allkeys-lru", "volatile-ttl", "noeviction only with fail-open disabled"],
    correctIndex: 2,
    explanation:
      "`volatile-ttl` evicts keys closest to expiring first so active long-lived quotas are less likely to be prematurely dropped.",
  },
  {
    id: "q10",
    question: "Why is `EVALSHA` preferred over `EVAL` on the hot path?",
    options: [
      "EVALSHA executes scripts on multiple threads simultaneously",
      "EVALSHA avoids re-sending the Lua source code over the network on every request",
      "EVALSHA bypasses Redis authentication",
      "EVALSHA persists keys to disk automatically",
    ],
    correctIndex: 1,
    explanation:
      "Redis caches compiled scripts by SHA-1 hash; `EVALSHA` sends just the 40-char digest, reducing bandwidth and parsing overhead.",
  },
];
