import type { LoadBalancingAlgorithm } from "./types";

export interface AlgorithmMeta {
  id: LoadBalancingAlgorithm;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  bestFor: string;
}

export const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: "ROUND_ROBIN",
    label: "Round Robin",
    shortLabel: "RR",
    badge: "Stateless",
    description:
      "Cycles sequentially across every healthy upstream instance with equal share.",
    bestFor: "Homogeneous servers & fast stateless APIs",
  },
  {
    id: "WEIGHTED_ROUND_ROBIN",
    label: "Weighted Round Robin",
    shortLabel: "WRR",
    badge: "Smooth Nginx SWRR",
    description:
      "Smooth weighted interleaving proportional to each node's configured weight (1–10).",
    bestFor: "Mixed instance sizes or canary rollouts",
  },
  {
    id: "LEAST_CONNECTIONS",
    label: "Least Connections",
    shortLabel: "LC",
    badge: "Load-Aware",
    description:
      "Picks the node with the fewest active in-flight calls; breaks ties by avg latency.",
    bestFor: "Uneven request durations or slow upstreams",
  },
  {
    id: "IP_HASH",
    label: "IP Hash",
    shortLabel: "HASH",
    badge: "Sticky",
    description:
      "Deterministically hashes the client IP (SHA-256) so repeat callers hit the same node.",
    bestFor: "Local cache warmth & soft session affinity",
  },
  {
    id: "SPRING_CLOUD_LB",
    label: "Spring Cloud LB",
    shortLabel: "SCLB",
    badge: "Service Discovery",
    description:
      "Delegates selection to LoadBalancerClient + custom dynamic ServiceInstanceListSupplier.",
    bestFor: "JVM microservice fleets with Resilience4j",
  },
];

export const NODE_COLORS: Record<
  string,
  { stroke: string; fill: string; text: string; bar: string; badge: string }
> = {
  "node-1": {
    stroke: "#10b981",
    fill: "rgba(16, 185, 129, 0.14)",
    text: "text-emerald-300",
    bar: "bg-emerald-500",
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  "node-2": {
    stroke: "#a78bfa",
    fill: "rgba(167, 139, 250, 0.14)",
    text: "text-violet-300",
    bar: "bg-violet-500",
    badge: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  },
  "node-3": {
    stroke: "#f59e0b",
    fill: "rgba(245, 158, 11, 0.14)",
    text: "text-amber-300",
    bar: "bg-amber-500",
    badge: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
};

export interface LabStep {
  id: string;
  title: string;
  goal: string;
  howToVerify: string;
}

export const LAB_CHECKLIST: LabStep[] = [
  {
    id: "step-rr",
    title: "1. Equal Share with Round Robin",
    goal: "Confirm 30 random requests split ~33% / 33% / 33% across node-1, node-2, and node-3.",
    howToVerify: "Run Traffic Burst (30 req, RANDOM IP) under ROUND_ROBIN and inspect the bar chart.",
  },
  {
    id: "step-wrr",
    title: "2. Smooth Weighted Round Robin",
    goal: "Skew traffic proportionally to node capacity without bursty streaks on the heaviest node.",
    howToVerify: "Switch to WEIGHTED_ROUND_ROBIN (weights 1:2:5) or click the Weighted Skew Demo in Chaos Labs.",
  },
  {
    id: "step-lc",
    title: "3. Slow-Node Avoidance (Least Connections)",
    goal: "Watch traffic naturally steer away from a sluggish upstream node with lingering requests.",
    howToVerify: "Run the Least-Connections Skew Demo (180ms delay on node-1) under concurrency.",
  },
  {
    id: "step-iphash",
    title: "4. Client Affinity via IP Hash",
    goal: "Prove a fixed client IP consistently lands on the exact same Nginx container.",
    howToVerify: "Select IP_HASH, set Traffic Burst to FIXED IP (203.0.113.42), and verify 100% single-node routing.",
  },
  {
    id: "step-cb",
    title: "5. Trip the Resilience4j Circuit Breaker",
    goal: "Trigger consecutive upstream failures so Resilience4j transitions CLOSED → OPEN and short-circuits calls.",
    howToVerify: "Run the Failover & Circuit Breaker Lab with error injection enabled and check the node badge.",
  },
  {
    id: "step-sclb",
    title: "6. Spring Cloud LoadBalancer Integration",
    goal: "Route through Spring Cloud's LoadBalancerClient backed by the live ServiceInstanceListSupplier.",
    howToVerify: "Select SPRING_CLOUD_LB, mark node-2 DOWN, send requests, and confirm automatic exclusion.",
  },
];

export interface TriviaQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 1,
    question: "Why does Nginx use Smooth Weighted Round Robin (SWRR) instead of classic weighted round robin?",
    options: [
      "Classic WRR drops requests when weights exceed 5",
      "SWRR interleaves requests evenly instead of bursting consecutive hits onto the highest-weight node",
      "SWRR eliminates TCP handshakes between proxy and backend",
      "Classic WRR only works with UDP traffic",
    ],
    correctIndex: 1,
    explanation:
      "Classic WRR might send 5 requests in a row to node-3 before touching node-1. Smooth WRR tracks a dynamic currentWeight so hits are spread smoothly across the cycle.",
  },
  {
    id: 2,
    question: "When does Least Connections dramatically outperform Round Robin?",
    options: [
      "When every endpoint completes in the exact same time",
      "When requests have highly variable latency or one upstream node slows down",
      "When DNS caching is disabled on clients",
      "When TLS termination happens at the client",
    ],
    correctIndex: 1,
    explanation:
      "Round Robin blindly keeps feeding a slow node. Least Connections observes active in-flight calls and shifts new requests toward nodes finishing faster.",
  },
  {
    id: 3,
    question: "What is the main operational trade-off of naive IP Hash (hash(ip) % N) when a node fails or scales?",
    options: [
      "CPU usage grows exponentially with request count",
      "Changing N remaps almost every client IP to a different node at once",
      "It requires storing every session in PostgreSQL",
      "It cannot route HTTP GET requests",
    ],
    correctIndex: 1,
    explanation:
      "Modulo-N hashing shuffles most keys when N changes, causing cold caches and session misses. Consistent hashing rings minimize remapping to roughly 1/N keys.",
  },
  {
    id: 4,
    question: "In Resilience4j, what does the HALF_OPEN circuit breaker state do?",
    options: [
      "Drops 50% of traffic permanently",
      "Allows a small number of probe calls through to test if the upstream has recovered",
      "Re-routes traffic exclusively to Redis",
      "Doubles the request timeout automatically",
    ],
    correctIndex: 1,
    explanation:
      "After waitDurationInOpenState elapses, the breaker moves to HALF_OPEN and permits a few test calls. If they succeed, it closes; if they fail, it re-opens immediately.",
  },
  {
    id: 5,
    question: "What is the difference between active and passive health checks?",
    options: [
      "Active checks only run after an outage; passive checks run every second",
      "Active checks send synthetic probes (e.g. GET /health) on a schedule; passive checks react to real user request failures",
      "Active checks require L4 switches; passive checks only work in DNS",
      "There is no practical difference",
    ],
    correctIndex: 1,
    explanation:
      "Active probes detect dead nodes even when idle (e.g. /health), while passive outlier detection/circuit breakers trip quickly during live production traffic.",
  },
  {
    id: 6,
    question: "Why should a load balancer prefer L7 (application-layer) over L4 (transport-layer) routing for microservices?",
    options: [
      "L7 can inspect HTTP paths, headers, cookies, and perform content-based routing & retries",
      "L7 uses fewer CPU cycles than L4 packet forwarding",
      "L4 cannot load balance TCP connections",
      "L7 bypasses TLS encryption completely",
    ],
    correctIndex: 0,
    explanation:
      "L7 reverse proxies terminate HTTP so they can route by URL/header, inject trace IDs, retry idempotent calls, and handle graceful per-request load balancing.",
  },
  {
    id: 7,
    question: "What is the role of ServiceInstanceListSupplier in Spring Cloud LoadBalancer?",
    options: [
      "It renders the browser UI topology",
      "It supplies the live candidate list of ServiceInstance objects (host, port, metadata) for LoadBalancerClient to choose from",
      "It stores HTTP cookies in Redis",
      "It replaces the Java Servlet container",
    ],
    correctIndex: 1,
    explanation:
      "Spring Cloud LoadBalancer decouples instance discovery from selection strategy. Your ServiceInstanceListSupplier provides healthy instances dynamically.",
  },
  {
    id: 8,
    question: "Why is externalizing sticky session mapping (e.g. to Redis) safer than relying solely on IP Hash behind corporate NATs?",
    options: [
      "Corporate NATs hide thousands of users behind one IP, skewing IP Hash onto a single server",
      "Redis compresses HTML responses automatically",
      "NAT devices strip HTTP status codes",
      "IP Hash only supports IPv6 addresses",
    ],
    correctIndex: 0,
    explanation:
      "When many users share a single egress IP, IP Hash creates severe hot-spotting. Session/token-based stickiness stored in Redis distributes individual users evenly.",
  },
  {
    id: 9,
    question: "What happens if every retry attempt hits the same failing node without an exclusion list or open circuit breaker?",
    options: [
      "Tail latency drops immediately",
      "A retry storm amplifies load on the degraded upstream and can cascade into a full outage",
      "DNS TTL shrinks to zero",
      "The proxy automatically switches to UDP",
    ],
    correctIndex: 1,
    explanation:
      "Retrying blindly multiplies pressure on an already struggling node. Excluding tried nodes and short-circuiting with a circuit breaker prevents cascading failures.",
  },
  {
    id: 10,
    question: "In Resilience4j, why is minimumNumberOfCalls critical alongside failureRateThreshold?",
    options: [
      "It prevents a single transient error on the very first call from opening the circuit at 100% failure rate",
      "It enforces a strict rate limit per IP address",
      "It guarantees 100% uptime for upstream containers",
      "It configures the JDBC connection pool size",
    ],
    correctIndex: 0,
    explanation:
      "Without minimumNumberOfCalls, 1 failure out of 1 call equals a 100% failure rate and trips the breaker prematurely. A minimum sample window keeps tripping statistically meaningful.",
  },
];
