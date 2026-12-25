import type { QuizQuestion } from "@/types/portal";

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // 01 - Caching
  {
    id: "cache-1",
    topicId: "01-caching",
    difficulty: "Intermediate",
    question:
      "A viral product key expires and 2,000 concurrent requests miss Redis simultaneously, spiking PostgreSQL CPU to 100%. What is this failure mode and best mitigation?",
    options: [
      "Cache Penetration — add a Bloom filter in front of Redis",
      "Cache Stampede (Thundering Herd) — use single-flight mutex locking or logical early refresh",
      "Cache Avalanche — increase Redis maxmemory to avoid eviction",
      "Split-Brain — enable Write-Behind batching",
    ],
    correctIndex: 1,
    explanation:
      "Cache Stampede occurs when a single hot key expires under heavy concurrency and every thread races to recompute it from the DB. A per-key mutex (or probabilistic early recomputation / request coalescing) ensures only one leader rebuilds the cache while others wait or serve stale.",
  },
  {
    id: "cache-2",
    topicId: "01-caching",
    difficulty: "Advanced",
    question:
      "An attacker floods your API with random non-existent IDs (/products/ghost-948271). Both Redis and PostgreSQL miss on every call. Which pair of defenses stops DB saturation?",
    options: [
      "Write-Around caching + shorter TTL on valid products",
      "Sticky sessions + Least Connections load balancing",
      "Null/Negative caching with short TTL and/or a Bloom filter checking existence before DB lookup",
      "Increasing Redis eviction policy from allkeys-lru to noeviction",
    ],
    correctIndex: 2,
    explanation:
      "Cache Penetration bypasses the cache layer with keys that do not exist in the DB. Storing short-TTL sentinel null entries blocks repeated probes for the same ID, while a Bloom filter rejects arbitrary nonexistent IDs in O(k) memory lookups.",
  },
  {
    id: "cache-3",
    topicId: "01-caching",
    difficulty: "Principal",
    question:
      "Which write strategy achieves the lowest p99 write latency while explicitly accepting a window of data loss if the cache node crashes before flushing?",
    options: [
      "Write-Through",
      "Cache-Aside with synchronous DEL",
      "Write-Around",
      "Write-Behind (Write-Back)",
    ],
    correctIndex: 3,
    explanation:
      "Write-Behind acknowledges writes as soon as Redis accepts them and flushes dirty entries asynchronously to PostgreSQL in batches. This slashes write latency and coalesces hot writes, at the cost of durability risk during cache crashes.",
  },

  // 02 - Rate Limiting
  {
    id: "rl-1",
    topicId: "02-rate-limiting",
    difficulty: "Intermediate",
    question:
      "With a Fixed Window limit of 100 req/min, how can a client legitimately send 200 requests in a 2-second span without triggering HTTP 429?",
    options: [
      "By changing the HTTP User-Agent header between requests",
      "By sending 100 requests at 00:59 and 100 more at 01:01 across the minute boundary",
      "By sending requests from a single keep-alive TCP socket",
      "By appending random query parameters to bypass Redis INCR",
    ],
    correctIndex: 1,
    explanation:
      "Fixed Window counters reset abruptly at minute boundaries. A burst of N requests just before reset plus N just after reset yields 2N traffic inside a tiny rolling interval — the classic 2x boundary spike.",
  },
  {
    id: "rl-2",
    topicId: "02-rate-limiting",
    difficulty: "Advanced",
    question:
      "Why are Redis rate limiters implemented as atomic Lua scripts instead of separate Java GET followed by SET/INCR commands?",
    options: [
      "Lua compresses HTTP headers before sending them over TCP",
      "Separate network round-trips create check-then-act race conditions under concurrency",
      "Redis forbids INCR outside Lua when TTL is enabled",
      "Lua scripts automatically replicate synchronously across all Redis shards",
    ],
    correctIndex: 1,
    explanation:
      "Redis executes a Lua script single-threadedly and atomically from start to finish. Splitting read/calculate/write across multiple RTTs lets concurrent workers both observe remaining=1 and admit excess traffic.",
  },
  {
    id: "rl-3",
    topicId: "02-rate-limiting",
    difficulty: "Principal",
    question:
      "You must enforce smooth rate limiting across 20M active users with O(1) memory per key and minimal boundary spike error. Which algorithm fits best?",
    options: [
      "Sliding Window Log storing every epoch millisecond in a Redis ZSET",
      "Fixed Window with 10-minute buckets",
      "Sliding Window Counter (weighted overlap of current and previous fixed windows)",
      "Unbounded in-memory Java HashMap per pod",
    ],
    correctIndex: 2,
    explanation:
      "Sliding Window Log is exact but consumes O(limit) memory per user (expensive at scale). Sliding Window Counter uses only two integer counters per key and weights the previous window by overlap percentage, giving near-exact smoothing in O(1) memory.",
  },

  // 03 - Load Balancing
  {
    id: "lb-1",
    topicId: "03-load-balancing",
    difficulty: "Intermediate",
    question:
      "Node 1 responds in 15ms while Node 2 experiences a 400ms GC/IO stall. Why does Least Connections protect tail latency better than Round Robin?",
    options: [
      "Least Connections automatically restarts stalled containers",
      "Round Robin sends equal request rates regardless of queue depth, while Least Connections drains traffic away from the slow node holding open sockets",
      "Least Connections hashes client IPs directly to healthy nodes only",
      "Round Robin cannot run over HTTP/1.1 keep-alive connections",
    ],
    correctIndex: 1,
    explanation:
      "A slow backend accumulates in-flight requests. Round Robin blindly keeps feeding it 1/N of traffic, compounding queueing delay. Least Connections routes to backends with fewer active requests, naturally steering load toward faster healthy nodes.",
  },
  {
    id: "lb-2",
    topicId: "03-load-balancing",
    difficulty: "Advanced",
    question:
      "When Resilience4j transitions a downstream node's Circuit Breaker to OPEN, what happens during the waitDurationInOpenState window?",
    options: [
      "Requests continue to hit the node with doubled socket timeouts",
      "Calls fail fast immediately without waiting on the unhealthy downstream, preventing thread-pool exhaustion",
      "All traffic is buffered in RAM until the node restarts",
      "Spring Cloud LB deletes the service from DNS permanently",
    ],
    correctIndex: 1,
    explanation:
      "An OPEN circuit breaker sheds load immediately (fail-fast) so upstream caller threads are not trapped waiting for timeouts. After the cool-down period, HALF_OPEN admits a few probe requests to verify recovery before closing.",
  },
  {
    id: "lb-3",
    topicId: "03-load-balancing",
    difficulty: "Principal",
    question:
      "What is a subtle downside of naive IP Hash load balancing behind a corporate NAT or mobile carrier gateway?",
    options: [
      "IP Hash breaks TLS certificate validation",
      "Thousands of distinct users share one egress IP, hot-spotting a single backend node",
      "IP Hash forces synchronous replication between backend pods",
      "IP Hash drops UDP DNS lookups automatically",
    ],
    correctIndex: 1,
    explanation:
      "Because corporate proxies and carrier-grade NAT mask many clients behind a single public IP, IP Hash concentrates all those users on the same server, defeating uniform load distribution.",
  },

  // 04 - Consistent Hashing
  {
    id: "ch-1",
    topicId: "04-consistent-hashing",
    difficulty: "Intermediate",
    question:
      "When expanding a cache cluster from 3 shards to 4 shards, roughly what fraction of keys must move with Consistent Hashing vs Modulo (hash % N)?",
    options: [
      "Consistent Hashing ~75%, Modulo ~25%",
      "Consistent Hashing ~25% (K/N), Modulo ~75%",
      "Both move exactly 50% of all keys",
      "Consistent Hashing moves 0% of keys",
    ],
    correctIndex: 1,
    explanation:
      "Adding a 4th node to a consistent hash ring only steals the arc segment immediately preceding its positions (~1/4 = 25% of keys). Naive hash % N changes the divisor for nearly every key, remapping ~75% of keys and causing a massive cache miss storm.",
  },
  {
    id: "ch-2",
    topicId: "04-consistent-hashing",
    difficulty: "Advanced",
    question:
      "Why do production consistent hash rings assign 50–200 virtual nodes (vnodes) per physical shard instead of placing each shard at one angle?",
    options: [
      "To encrypt key names with SHA-256 multiple times",
      "To reduce arc-size variance across shards and smooth load redistribution when a node fails",
      "To bypass TCP port limits on Redis servers",
      "To guarantee strict linearizability across ring replicas",
    ],
    correctIndex: 1,
    explanation:
      "With only 3–4 physical positions on a ring, random placement creates huge skew (one shard can own 60%+ of the ring). Vnodes interleave each shard around the ring, drastically lowering standard deviation and spreading a failed node's load across all survivors.",
  },
  {
    id: "ch-3",
    topicId: "04-consistent-hashing",
    difficulty: "Principal",
    question:
      "Even with 150 vnodes, a celebrity user key (`celebrity:42`) generates 40% of cluster QPS. How does hot-key salting help?",
    options: [
      "It removes all virtual nodes from the ring",
      "It appends a bounded random/hashed suffix (e.g., `:0..3`) to fan the single key across multiple ring positions and shards",
      "It disables TTL expiration for hot keys",
      "It converts SHA-256 hashes to modulo 1 hashing",
    ],
    correctIndex: 1,
    explanation:
      "Consistent hashing balances key count, not per-key request volume. Salting splits a hot key into N logical replicas mapped to distinct shards, absorbing read spikes across multiple nodes (with the trade-off of updating or scattering across N salts).",
  },

  // 05 - Message Queues
  {
    id: "mq-1",
    topicId: "05-message-queues",
    difficulty: "Intermediate",
    question:
      "In RabbitMQ, you want one `order.created` event to simultaneously update Inventory, trigger Email Notification, and emit Analytics. Which topology fits?",
    options: [
      "Single queue with 3 competing consumers",
      "Fanout (or Topic) exchange bound to 3 separate durable queues",
      "Direct HTTP polling from all 3 services to the producer",
      "One DLQ shared as the primary input queue",
    ],
    correctIndex: 1,
    explanation:
      "Competing consumers on one queue deliver each message to only one worker (load sharing). Pub/Sub broadcast requires an exchange routing a copy into each subscriber's dedicated queue.",
  },
  {
    id: "mq-2",
    topicId: "05-message-queues",
    difficulty: "Advanced",
    question:
      "A malformed JSON payload fails deserialization on every retry and blocks consumer throughput in an infinite requeue loop. What is the correct architectural pattern?",
    options: [
      "Increase consumer thread count to 200",
      "Switch from manual ack to auto-ack on receipt",
      "Cap retry attempts (with backoff) and dead-letter the poison pill to a DLQ for inspection & replay",
      "Flush the entire RabbitMQ exchange automatically",
    ],
    correctIndex: 2,
    explanation:
      "Poison pills fail deterministically. Bounding retries with exponential backoff and routing exhausted messages to a Dead Letter Queue (DLQ) isolates bad data so healthy traffic keeps flowing while operators can inspect, patch, and replay.",
  },
  {
    id: "mq-3",
    topicId: "05-message-queues",
    difficulty: "Principal",
    question:
      "Why must payment consumers store an idempotency key in a durable ledger even when RabbitMQ acknowledgments are enabled?",
    options: [
      "Because AMQP cannot serialize BigDecimal amounts",
      "Because if a worker commits to the DB and crashes before sending ACK, the broker redelivers the message (at-least-once semantics)",
      "Because fanout exchanges corrupt every second message",
      "Because DLQ replay deletes primary keys",
    ],
    correctIndex: 1,
    explanation:
      "Exactly-once processing across a broker and an external database cannot be guaranteed by transport ACKs alone. Deduplicating via a unique message/idempotency key inside the same DB transaction prevents double charges on redelivery.",
  },

  // 06 - Distributed Locking
  {
    id: "dl-1",
    topicId: "06-distributed-locking",
    difficulty: "Intermediate",
    question:
      "In a 3-node Redlock cluster, Node 3 is network-partitioned while Worker A acquires locks on Node 1 and Node 2 within the validity window. What is the outcome?",
    options: [
      "Lock is rolled back because all 3 nodes are mandatory",
      "Lock is GRANTED because 2/3 satisfies strict quorum (floor(N/2) + 1)",
      "Worker A enters read-only mode automatically",
      "Redis promotes Node 3 as the sole authority",
    ],
    correctIndex: 1,
    explanation:
      "Redlock requires a strict majority quorum (N/2 + 1). For N=3, 2 nodes form a majority, ensuring any competing lock attempt cannot simultaneously hold a majority on the remaining 1 node.",
  },
  {
    id: "dl-2",
    topicId: "06-distributed-locking",
    difficulty: "Advanced",
    question:
      "Why is `DEL key` unsafe when releasing a distributed lock without verifying the caller's unique owner token via Lua?",
    options: [
      "DEL triggers a full cluster snapshot",
      "If Worker A's lease expired during a pause and Worker B acquired the lock, Worker A's blind DEL deletes Worker B's valid lock",
      "DEL ignores TTL settings in Redis 7",
      "DEL only works on integer keys",
    ],
    correctIndex: 1,
    explanation:
      "Compare-and-delete via Lua (`if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end`) guarantees a stalled holder never strips a lock that now belongs to another worker.",
  },
  {
    id: "dl-3",
    topicId: "06-distributed-locking",
    difficulty: "Principal",
    question:
      "In Martin Kleppmann's GC-pause critique of Redlock, Worker A pauses past lease TTL while Worker B acquires the lock and writes token #34. Worker A wakes up and sends its write with token #33. How do we prevent corruption?",
    options: [
      "Make the lock TTL 24 hours",
      "Attach a strictly increasing monotonic fencing token to every write and have the storage engine reject any token < highest seen (e.g., HTTP 409)",
      "Run Redlock on 5 nodes instead of 3",
      "Disable Java garbage collection in production",
    ],
    correctIndex: 1,
    explanation:
      "Client-side checks cannot survive arbitrary process pauses after the check completes. Storage-enforced fencing tokens (e.g., `WHERE last_fence_token < :token`) ensure stale writes from zombie leaders are deterministically rejected with 409 Conflict.",
  },

  // 07 - Sharding
  {
    id: "sh-1",
    topicId: "07-sharding",
    difficulty: "Intermediate",
    question:
      "A time-series app shards writes across 3 PostgreSQL databases by timestamp range (Shard 0: 2024, Shard 1: 2025, Shard 2: 2026). What operational issue arises in 2026?",
    options: [
      "Every query automatically becomes a cached read",
      "Hot-shard skew: 100% of new writes hammer Shard 2 while Shards 0 and 1 sit nearly idle",
      "Range sharding cannot support SQL B-Tree indexes",
      "PostgreSQL disables asynchronous replication for range tables",
    ],
    correctIndex: 1,
    explanation:
      "Monotonic range keys (dates, auto-increment IDs) concentrate all active writes onto the newest shard. Hash partitioning distributes writes evenly, whereas range sharding excels at range scans if carefully managed.",
  },
  {
    id: "sh-2",
    topicId: "07-sharding",
    difficulty: "Advanced",
    question:
      "A user updates their profile on Primary Shard 0, then refreshes 80ms later. Async replication lag is 400ms, so their read hits Replica 0 and displays old data. Which guarantee fixes this UX bug?",
    options: [
      "Read-Your-Writes (RYOW) consistency — route that user's reads to Primary Shard 0 for a short window or until replica LSN >= write LSN",
      "Adding a second Read Replica with the same lag",
      "Switching from Hash Modulo to Range Sharding",
      "Clearing the browser's localStorage on every POST",
    ],
    correctIndex: 0,
    explanation:
      "Read-Your-Writes (RYOW) tracks the user's recent write timestamp/LSN and pins their subsequent reads to the primary (or waits for a caught-up replica), eliminating jarring stale-after-write flashes without forcing all global reads onto the primary.",
  },
  {
    id: "sh-3",
    topicId: "07-sharding",
    difficulty: "Principal",
    question:
      "What happens when you execute a query filtering by a non-shard-key column (e.g., `WHERE email = ?` on a DB sharded by `tenant_id`)?",
    options: [
      "PostgreSQL routes it directly to Shard 0 in O(1)",
      "The router must perform a Scatter-Gather query across ALL shards, making p99 latency equal to the slowest shard",
      "The query automatically fails with HTTP 429",
      "The router silently returns only rows from the local replica",
    ],
    correctIndex: 1,
    explanation:
      "Without a secondary lookup index/directory mapping `email -> tenant_id`, the router cannot know which shard holds the row and fans out to every shard. Tail latency degrades to the slowest node, and throughput drops linearly with shard count.",
  },
];
