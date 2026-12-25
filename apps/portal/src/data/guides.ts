import type { TopicGuide, TopicId } from "@/types/portal";

export const TOPIC_GUIDES: Record<TopicId, TopicGuide> = {
  "01-caching": {
    topicId: "01-caching",
    overview: [
      "Distributed caching places a fast, in-memory data tier (typically Redis or Memcached) between stateless application servers and the durable database. Because reads outnumber writes by 10:1 to 100:1 in most web systems, absorbing hot keys in RAM slashes tail latency and keeps database CPU free for transactional writes.",
      "The hard part of caching is never putting data in—it is keeping it fresh and surviving misses at scale. When a hot key expires under peak traffic, thousands of concurrent requests can stampede the origin database simultaneously. Worse, malicious or buggy lookups for nonexistent IDs (cache penetration) bypass the cache on every request.",
      "Mature architectures pair a clear topology (usually Cache-Aside for reads plus explicit invalidation on writes) with defensive patterns: single-flight mutexes or probabilistic early expiration for stampedes, short-TTL null sentinels or Bloom filters for penetration, and jittered TTLs to eliminate synchronized avalanche expirations.",
    ],
    requestFlow: [
      "Client sends a read request for entity key (e.g., product:42) to the stateless API service.",
      "Application checks Redis first (sub-millisecond RTT). On a hit, return immediately—unless it is a cached NULL sentinel, which returns 404 without hitting Postgres.",
      "On a cache miss, acquire a short-lived single-flight mutex or lease for that key so only one caller queries the origin database while concurrent peers wait or serve slightly stale data.",
      "Origin loader executes the SQL query against PostgreSQL (tens of milliseconds) and transforms the row into the serialized cache payload.",
      "Application writes the result back to Redis with a base TTL plus random jitter (e.g., 300s +/- 30s) and releases the mutex before returning the response.",
    ],
    rulesOfThumb: [
      { metric: "Redis RTT", value: "~0.5–1 ms", note: "Same-AZ GET latency vs ~5–50 ms for an indexed SSD DB query." },
      { metric: "Target Hit Ratio", value: "90–99%", note: "Below 80% usually signals poor TTLs, bad key design, or oversized working sets." },
      { metric: "TTL Jitter", value: "+/- 10–20%", note: "Spreads expirations so a bulk-warmed batch never causes a cache avalanche." },
      { metric: "Null Sentinel TTL", value: "30–60 s", note: "Blocks penetration floods without permanently masking newly created records." },
      { metric: "Eviction Policy", value: "allkeys-lfu", note: "Retains hot Zipfian keys better than LRU when scan workloads burst through." },
    ],
    caseStudy: {
      company: "Facebook / Meta",
      title: "Leases & Regional Pools in Look-Aside Memcache",
      summary:
        "At billions of reads per second, Facebook saw thundering herds whenever popular keys expired and stale-set races when slow reads overwrote newer invalidations. They introduced 64-bit cache leases: on a miss, Memcache grants one caller a token to refill the DB, tells concurrent callers to wait ~10ms, and rejects any stale set whose lease was invalidated by an intervening write.",
    },
    whenToUse: [
      "Read-heavy workloads with skewed access patterns (80/20 or Zipfian hot keys).",
      "Expensive derived computations, aggregations, or cross-service fan-out payloads.",
      "Protecting a primary database from sudden traffic spikes or launch-day surges.",
      "Data that tolerates bounded staleness (seconds to minutes) or clean explicit invalidation.",
    ],
    whenNotToUse: [
      "Strong-consistency transactional paths like wallet balances, inventory decrements, or ledgers.",
      "Write-heavy streams where keys are mutated more frequently than they are read.",
      "Queries with unbounded cardinality and near-zero key reuse (causes constant eviction churn).",
      "When the dataset already fits comfortably in PostgreSQL's shared buffers with fast query latency.",
    ],
    interviewQA: [
      {
        question: "Why delete the cache key on writes instead of updating it directly?",
        answer:
          "Updating the cache directly races under concurrent writes: Writer A updates DB (v1), Writer B updates DB (v2), Writer B updates cache (v2), and a delayed Writer A overwrites the cache with stale v1. Deleting the key on write (lazy invalidation) is idempotent and ensures the next miss loads the latest committed value. For extreme races where a concurrent reader loads v1 right before a delete, add a brief delayed double-delete or a version/lease check.",
      },
      {
        question: "Explain the difference between Cache Stampede, Penetration, and Avalanche—and how to mitigate each.",
        answer:
          "Stampede (thundering herd) happens when a single ultra-hot key expires and thousands of threads hit the DB simultaneously; mitigate with single-flight mutexes, Memcache-style leases, or probabilistic early refresh (XFetch). Penetration happens when requests ask for keys that never exist in the DB; mitigate with negative/null caching (short TTL) and a front-line Bloom filter. Avalanche happens when thousands of keys expire together or the cache cluster crashes; mitigate with randomized TTL jitter, tiered local L1 caches, and circuit breakers.",
      },
      {
        question: "How do you decide between Write-Through and Write-Behind (Write-Back)?",
        answer:
          "Write-Through writes synchronously to both cache and database before acknowledging, maximizing durability and minimizing read-after-write staleness at the cost of higher write latency. Write-Behind acknowledges immediately after updating the cache and flushes dirty batches asynchronously to the database—ideal for high-write telemetry, view counters, or gaming state, provided you accept potential data loss if a cache node dies before flushing.",
      },
      {
        question: "What happens when Redis runs out of memory with LRU vs LFU vs noeviction?",
        answer:
          "With noeviction, every write fails with OOM errors—safe for distributed locks or queues, disastrous for a pure cache. Approximated LRU evicts the least recently accessed key, but a one-time batch scan can flush hot keys. LFU tracks access frequency with logarithmic decay, preserving genuinely hot keys during bursty scans. Use allkeys-* when every key is expendable cache data; use volatile-* only when un-expiring keys must survive.",
      },
    ],
  },

  "02-rate-limiting": {
    topicId: "02-rate-limiting",
    overview: [
      "Rate limiting enforces a ceiling on how many requests a client, tenant, API key, or IP address can make within a time window. It sits at the edge (API gateway, CDN, or Spring MVC interceptor) to protect downstream compute, prevent noisy-neighbor starvation, control cloud billing, and blunt credential-stuffing or DoS bursts.",
      "Every rate-limiting algorithm balances three constraints: memory footprint per key, burst tolerance, and accuracy around window boundaries. Fixed Window counters use O(1) memory but allow up to 2x the nominal limit right across the reset boundary. Sliding Window Log is exact but stores every timestamp in a sorted set—expensive for high-volume users.",
      "In production distributed systems, Token Bucket (great for APIs where short bursts are normal) and Sliding Window Counter (weighted average of previous and current fixed windows in O(1) memory) hit the sweet spot. Crucially, checks and increments must execute atomically—typically via Redis Lua scripts—so concurrent API pods never suffer check-then-act races.",
    ],
    requestFlow: [
      "Incoming HTTP request reaches the API gateway or interceptor, which extracts the rate-limit key (e.g., tenantId, API key, or client IP) and rule tier.",
      "Gateway invokes an atomic Redis Lua script carrying the current server timestamp, limit, window size, and cost (usually 1 token).",
      "Inside Redis's single-threaded event loop, the script refills tokens or computes the weighted sliding counter and checks whether the request fits inside the quota.",
      "If allowed, the script decrements tokens / increments the counter, refreshes the key TTL, and returns remaining quota plus reset epoch.",
      "If denied, the gateway short-circuits with HTTP 429 Too Many Requests, sets Retry-After and X-RateLimit-* headers, and emits drop metrics without touching backend workers.",
    ],
    rulesOfThumb: [
      { metric: "Lua Execution", value: "< 0.2 ms", note: "Keep scripts tiny and O(1); Redis blocks all commands while Lua runs." },
      { metric: "Fixed Window Spike", value: "Up to 2x", note: "Full quota at 00:59 + full quota at 01:00 doubles instant load." },
      { metric: "Sliding Counter RAM", value: "~16 bytes/key", note: "Stores just 2 counters + TTL vs O(requests) for Sliding Log." },
      { metric: "Redis Timeout", value: "10–25 ms", note: "Fail-open for normal traffic if the limiter itself degrades." },
      { metric: "Clock Source", value: "Redis TIME", note: "Avoids skew across dozens of app pods calling System.currentTimeMillis()." },
    ],
    caseStudy: {
      company: "Stripe",
      title: "Four-Tier Rate Limiting for Global Payments Stability",
      summary:
        "Stripe discovered a single RPS cap was insufficient because slow endpoints could tie up every Ruby worker even at modest RPS. They layered four Redis-backed limiters: request rate limiters (Token Bucket), concurrent request limiters (in-flight semaphores), fleet usage load shedders (reserving capacity for critical mutations), and worker utilization shedders that drop lowest-priority traffic first.",
    },
    whenToUse: [
      "Public or partner APIs requiring per-tenant fairness and tiered subscription quotas.",
      "Authentication, OTP, search, and checkout endpoints vulnerable to brute-force or scraping.",
      "Protecting expensive downstream dependencies (LLMs, payment gateways, heavy SQL reports).",
      "Smoothing traffic spikes before they trigger autoscaling lag or thread-pool exhaustion.",
    ],
    whenNotToUse: [
      "As a substitute for upstream L3/L4 DDoS scrubbing (volumetric floods must drop at the CDN/edge).",
      "Hard business invariants like exact billing ledger counts—use durable transactional counters instead.",
      "Latency-critical internal RPCs where even a Redis hop matters—favor local in-memory adaptive limiters.",
      "When throttling a single abusive key should never block unrelated healthy tenants (isolate keys).",
    ],
    interviewQA: [
      {
        question: "Why does Fixed Window Counter allow 2x traffic, and how does Sliding Window Counter fix it?",
        answer:
          "If the limit is 100 req/min, a client can send 100 requests in the last second of minute 1 (00:59) and 100 in the first second of minute 2 (01:00)—200 requests in 2 seconds. Sliding Window Counter keeps only the previous and current fixed window counts and weights the previous window by the remaining overlap percentage: estimate = prevCount * (1 - elapsed/window) + currCount. It achieves near-exact smoothing in O(1) memory.",
      },
      {
        question: "Should a rate limiter fail-open or fail-closed when Redis goes down?",
        answer:
          "For most customer-facing APIs, fail-open (plus a lightweight local in-memory fallback cap) is preferred so a Redis outage does not become a full platform outage. Fail-closed is reserved for security-critical paths like password resets, coupon redemption, or high-cost third-party billing endpoints where unlimited traffic causes irreversible damage.",
      },
      {
        question: "How do you prevent race conditions across 50 stateless API pods hitting one Redis key?",
        answer:
          "A naive GET followed by INCR in application code has a TOCTOU race where 50 pods all read count=99 and allow the 100th request 50 times. Wrap the read, refill/window math, conditional write, and TTL expiration inside a single Redis Lua script (or Redis Function). Redis executes Lua atomically without interleaving other commands.",
      },
      {
        question: "How would you scale rate limiting globally across multiple regions with low latency?",
        answer:
          "Doing a cross-region Redis round-trip on every request adds 50–150ms of latency. Instead, rate-limit locally in each regional PoP against an eventually synchronized global counter (gossip/async replication every few hundred milliseconds), or partition the quota across regions with dynamic rebalancing. Cloudflare uses local edge counters synced periodically for massive scale.",
      },
    ],
  },

  "03-load-balancing": {
    topicId: "03-load-balancing",
    overview: [
      "Load balancers distribute incoming client requests across a pool of healthy backend instances so no single server saturates while peers sit idle. They operate at Layer 4 (TCP/UDP packet forwarding with ultra-low overhead) or Layer 7 (HTTP/gRPC-aware routing supporting TLS termination, path rules, header matching, and retries).",
      "Routing policy matters sharply when real latency is uneven. Round Robin assumes every request costs the same work—fine for tiny stateless JSON, poor when one node runs a slow GC pause or serves heavy queries. Least Connections automatically shifts traffic away from bogged-down instances, while Weighted Round Robin matches heterogeneous hardware capacities.",
      "Availability comes from pairing routing with fast failure isolation. Active/passive health checks remove crashed nodes from rotation, while client-side Resilience4j Circuit Breakers trip OPEN when error rates or slow-call ratios cross thresholds—stopping retry storms before a partial outage cascades into total fleet collapse.",
    ],
    requestFlow: [
      "Client opens a TLS connection to the load balancer VIP (or resolves service instances via client-side Spring Cloud LoadBalancer).",
      "L7 proxy terminates TLS, inspects the HTTP path/headers, and consults the healthy upstream pool maintained by active/passive health checks.",
      "Selection policy picks an upstream node (e.g., Least Connections checks active in-flight counts; IP Hash maps the client IP deterministically).",
      "Circuit breaker wrapper records start time and forwards the request with a strict timeout budget smaller than the caller's timeout.",
      "On timeout or 5xx failure, the node's failure counter increments; once thresholds trip, the circuit opens to fail fast and periodically sends half-open probes to detect recovery.",
    ],
    rulesOfThumb: [
      { metric: "L7 Proxy Overhead", value: "~1–3 ms", note: "Adds TLS termination + HTTP parsing; L4 DSR drops overhead under 0.2 ms." },
      { metric: "Health Probe", value: "2–5 s interval", note: "Mark unhealthy after 2–3 consecutive failures; require 2 successes to rejoin." },
      { metric: "CB Open Threshold", value: "50% errors", note: "Evaluate over a sliding window (e.g., 20–100 calls) plus a slow-call ratio." },
      { metric: "Timeout Hierarchy", value: "Client > LB > App", note: "Inner timeouts must fire first so callers don't retry live work." },
      { metric: "Retry Budget", value: "<= 10% extra", note: "Always add exponential backoff + full jitter to stop synchronized retry storms." },
    ],
    caseStudy: {
      company: "Google",
      title: "Subsetting & Weighted Load Balancing in the Datacenter",
      summary:
        "In Google's Borg clusters, connecting every frontend task to every backend task exploded connection overhead and amplified retry storms. Their SRE team documented deterministic subsetting (each client talks to a balanced slice of backends) paired with backend-reported CPU/queue weights and adaptive client-side load shedding—dramatically flattening P99 latency during partial brownouts.",
    },
    whenToUse: [
      "Horizontally scaling stateless HTTP, REST, or gRPC microservices across multiple AZs.",
      "Zero-downtime blue/green or canary deployments via weighted traffic shifting.",
      "Isolating slow or failing dependencies with circuit breakers and strict timeouts.",
      "Centralizing TLS termination, compression, and ingress observability (Nginx/Envoy).",
    ],
    whenNotToUse: [
      "Sticky in-memory session architectures without externalizing state (IP Hash skews under NAT).",
      "Blindly retrying non-idempotent POST mutations like payments without idempotency keys.",
      "Single-node internal dev utilities where proxy hops only add debugging overhead.",
      "Assuming Round Robin protects against a single 'gray failure' node returning slow 200s.",
    ],
    interviewQA: [
      {
        question: "Compare Layer 4 and Layer 7 load balancing—when would you combine both?",
        answer:
          "L4 balances TCP/UDP connections by IP and port with minimal CPU and memory overhead, so it handles massive raw packet rates and TLS passthrough. L7 parses HTTP/gRPC headers, paths, and cookies for smart routing, retries, and auth, at higher CPU cost. Production stacks routinely stack both: an L4 BGP/ECMP tier (like AWS NLB or Maglev) fronts an autoscaled fleet of L7 proxies (Envoy/NGINX/ALB).",
      },
      {
        question: "Why does Least Connections beat Round Robin during a partial node slowdown?",
        answer:
          "Suppose Node A suffers GC pressure and slows from 10ms to 500ms while still passing ping checks. Round Robin blindly sends Node A 33% of new traffic, queuing requests until threads exhaust. Least Connections tracks active in-flight requests—because Node A finishes slowly, its open count stays high, naturally starving it of new traffic while healthy peers absorb the load.",
      },
      {
        question: "Walk through the three Circuit Breaker states and how half-open prevents flapping.",
        answer:
          "CLOSED forwards all calls and tracks error/slow-call rates in a sliding window. When the threshold trips, it moves to OPEN and immediately rejects calls (returning fallback or 503) for a cooldown duration so the struggling dependency can recover. Afterward, HALF_OPEN lets a small fixed number of probe requests through: if they succeed, it closes; if any fail, it snaps back to OPEN without flooding the fragile service.",
      },
      {
        question: "What causes a retry storm and how do you defend against it across a deep call graph?",
        answer:
          "If every layer in a 4-hop service chain retries 3 times, a single upstream hiccup generates 3^4 = 81x traffic against the failing leaf service. Defend with single-layer retries (usually at the edge caller only), capped retry budgets (e.g., max 10% of normal requests), exponential backoff with full jitter, deadline propagation, and circuit breakers.",
      },
    ],
  },

  "04-consistent-hashing": {
    topicId: "04-consistent-hashing",
    overview: [
      "Naive modulo sharding (`hash(key) % N`) works only as long as the cluster size N never changes. The moment you add or remove a node, the divisor changes and roughly `(N-1)/N` of all keys—nearly 75% to 95%—suddenly map to the wrong server, triggering cache-miss storms or massive cross-node data migrations.",
      "Consistent hashing maps both physical nodes and object keys onto the same circular hash space (e.g., 0 to 2^32 - 1, visualized as a 360° ring). Each key walks clockwise around the ring to the first node it encounters. Adding or removing a node affects only the keys residing in the single arc immediately behind that node—moving roughly `K / N` keys on average.",
      "With only a few physical nodes, random placement on the ring produces lopsided arcs (skew). Virtual nodes (VNodes) fix this by placing 100–200 logical tokens per physical node around the circle. VNodes smooth load distribution, let bigger machines carry proportionally more tokens, and scatter recovery work across every surviving peer when a server crashes.",
    ],
    requestFlow: [
      "Cluster membership coordinator maintains a sorted map (TreeMap) mapping each virtual node hash token to its owning physical shard ID.",
      "When a read or write arrives for key K, compute a uniform cryptographic or non-crypto hash (e.g., SHA-256 prefix or MurmurHash3).",
      "Execute a binary search / ceilingEntry() lookup on the ring in O(log(N * V)) time to locate the first VNode hash >= hash(K).",
      "If hash(K) exceeds the largest token on the ring, wrap around clockwise to the smallest token (ring index 0).",
      "Route the request to the primary shard (and for replication factor R, continue clockwise collecting the next R-1 distinct physical nodes).",
    ],
    rulesOfThumb: [
      { metric: "Key Migration", value: "~K / N keys", note: "Adding 1 node to a 4-node ring moves ~20% vs ~80% for naive modulo." },
      { metric: "Virtual Nodes", value: "100–200 / node", note: "Reduces load standard deviation across physical shards below ~5–10%." },
      { metric: "Lookup Time", value: "O(log(N * V))", note: "Binary search on 1,000 VNodes takes ~10 comparisons (nanoseconds)." },
      { metric: "Replication", value: "R = 3 distinct", note: "Skip duplicate VNodes belonging to the same physical host or rack." },
      { metric: "Hot-Key Defense", value: "Salt / Split", note: "Append random suffix 0..M to viral keys so load spans multiple shards." },
    ],
    caseStudy: {
      company: "Amazon",
      title: "Dynamo's Ring Partitioning & Virtual Nodes",
      summary:
        "Amazon's SOSP '07 Dynamo paper popularized consistent hashing with virtual nodes for shopping-cart storage. Each physical server hosted multiple ring tokens proportional to its hardware capacity. When a node failed or joined, load transferred evenly across all remaining peers instead of hammering a single clockwise neighbor—enabling incremental elastic scaling across datacenters.",
    },
    whenToUse: [
      "Distributed caches (Memcached, Redis clusters, CDNs) minimizing miss storms on resize.",
      "Partitioned NoSQL stores (Cassandra, DynamoDB, Riak) needing seamless node joins/leaves.",
      "Sticky stateless routing where a specific server holds warm connection pools or tenant state.",
      "Work distribution rings assigning streaming partitions or scheduled shards across workers.",
    ],
    whenNotToUse: [
      "Range queries or ordered scans (hash rings intentionally destroy key sort order).",
      "Fixed tiny clusters (1–2 nodes) where ring maintenance adds unnecessary complexity.",
      "Extremely skewed single-key hotspots without secondary mitigations (salting or local L1 cache).",
      "Cross-key ACID transactions requiring co-located rows—use explicit co-location hash tags.",
    ],
    interviewQA: [
      {
        question: "Why does consistent hashing need virtual nodes, and how do you handle heterogeneous hardware?",
        answer:
          "Without virtual nodes, hashing 4 servers onto a circle produces wildly uneven arc lengths—one node can easily own 50% of the keyspace while another owns 5%. Assigning 100–200 virtual nodes per server averages out the gaps via the law of large numbers. For heterogeneous servers, simply assign proportionally more VNodes to higher-capacity machines (e.g., 2x RAM gets 2x VNodes).",
      },
      {
        question: "A single celebrity key receives 40% of all traffic on a perfectly balanced ring. What happens and how do you fix it?",
        answer:
          "Consistent hashing balances key count, not request volume—one viral key still lands on a single physical shard and melts it. Mitigate by detecting hot keys and applying key salting (writing/reading `key#0` through `key#9` across 10 shards), placing a small local L1 in-memory cache with short TTL on every API server, or serving read replicas for hot segments.",
      },
      {
        question: "When replicating to R=3 nodes on a consistent hash ring, what subtle bug do candidates often miss?",
        answer:
          "Walking clockwise to the next 3 VNodes can accidentally pick two VNodes owned by the same physical server (or same rack/AZ), silently reducing fault tolerance. The preference list must walk clockwise while skipping any VNode whose physical host or failure domain is already selected, ensuring R truly independent replicas.",
      },
      {
        question: "How does Rendezvous Hashing (Highest Random Weight) compare to a consistent hash ring?",
        answer:
          "Rendezvous Hashing computes `score(key, node)` for every node and picks the highest score. It gives the exact same ~K/N minimal remapping property without needing virtual nodes or maintaining a ring structure, and handles unequal weights easily. The trade-off is O(N) lookup instead of O(log(NV)), making it ideal for small-to-medium pools (under ~100 nodes).",
      },
    ],
  },

  "05-message-queues": {
    topicId: "05-message-queues",
    overview: [
      "Message queues and event brokers decouple producers from consumers in time, throughput, and failure domain. Instead of forcing a checkout API to synchronously wait on email, billing, inventory, and analytics RPCs, it emits one durable event and returns fast while independent worker groups process downstream tasks at their own pace.",
      "Two classic broker topologies dominate: work queues (RabbitMQ Direct/Topic exchanges with competing consumers deleting acknowledged messages) and distributed event logs (Kafka/Pulsar append-only partitions supporting replay, multiple consumer groups, and very high throughput). Both trade synchronous simplicity for asynchronous resilience.",
      "In real distributed networks, exactly-once delivery across broker and consumer side effects is a myth—you almost always design for at-least-once delivery. That demands three non-negotiable safeguards: durable publisher confirms, idempotent consumers backed by a unique key ledger, and bounded retry policies routing poison pills to a Dead Letter Queue (DLQ) for inspection and replay.",
    ],
    requestFlow: [
      "Producer commits its domain change (ideally via the Transactional Outbox pattern) and publishes an event carrying a unique idempotency/eventId to the broker exchange.",
      "Broker routes the message via Direct (point-to-point) or Fanout (pub/sub) binding to one or more durable queues and returns a publisher confirm ACK.",
      "Worker pulls (or receives via prefetch=N) a message and checks the durable idempotency table before executing the side effect inside a database transaction.",
      "If processing succeeds, the worker sends a manual ACK so the broker marks the message complete (or advances the consumer offset).",
      "If processing throws a transient error, route to a delayed retry queue with backoff; after max retries (e.g., 3x), route the poison pill to the DLQ and alert on-call.",
    ],
    rulesOfThumb: [
      { metric: "Delivery Guarantee", value: "At-Least-Once", note: "Pair with consumer idempotency for effective exactly-once outcomes." },
      { metric: "Retry Cap", value: "3–5 attempts", note: "Use exponential backoff (1s, 5s, 30s) before sending poison pills to DLQ." },
      { metric: "RabbitMQ Prefetch", value: "10–100 msgs", note: "Prevents one slow worker from hogging unacked jobs while peers idle." },
      { metric: "DLQ Alert SLA", value: "> 0 unexpected", note: "A silent DLQ hides lost orders, emails, and billing events." },
      { metric: "Queue Depth", value: "Monitor age, not count", note: "Oldest-message-age catches stalled consumers faster than raw backlog size." },
    ],
    caseStudy: {
      company: "Stripe",
      title: "Idempotency Keys & Safe Webhook Retries",
      summary:
        "Payment APIs cannot risk charging a customer twice when a network packet drops after commit. Stripe popularized client-supplied Idempotency-Key headers persisted in atomic storage alongside request state and serialized responses. Whether triggered by an HTTP retry or an asynchronous queue redelivery, duplicate keys replay the original result safely without repeating side effects.",
    },
    whenToUse: [
      "Absorbing spiky traffic bursts (flash sales, bulk uploads) without over-provisioning downstream DBs.",
      "Fanning out one domain event (OrderPlaced) to many decoupled microservices.",
      "Slow or flaky side effects (emails, PDF generation, webhooks, third-party APIs).",
      "Rebuilding read projections or replaying history when using log-based brokers.",
    ],
    whenNotToUse: [
      "Synchronous user-facing queries requiring an immediate computed answer (e.g., login validation).",
      "Simple in-process async tasks where an extra broker cluster adds huge operational burden.",
      "Strict global ordering across thousands of concurrent entities without a partition key strategy.",
      "Fire-and-forget writes where you actually cannot afford eventual consistency delays.",
    ],
    interviewQA: [
      {
        question: "How do you prevent losing an event if the database commits but the app crashes before publishing to RabbitMQ/Kafka?",
        answer:
          "That is the classic dual-write problem. Solve it with the Transactional Outbox pattern: inside the same local ACID database transaction as the business update, insert the event payload into an `outbox` table. A separate relay process (or Debezium CDC tailing the WAL) reads unpublished rows, sends them to the broker, and marks them sent—guaranteeing at-least-once publication.",
      },
      {
        question: "Why is manual ACK + DLQ critical when handling poison pill messages?",
        answer:
          "With auto-ACK, a crashing worker silently drops messages forever. With naive infinite requeue, a single malformed payload bounces back to the head of the queue in a tight loop, burning 100% CPU and starving healthy jobs behind it. Use manual ACK, track retry counts (e.g., `x-death` headers or retry queues), and divert failing messages to a DLQ after bounded attempts.",
      },
      {
        question: "How do you guarantee idempotency when a consumer writes to Postgres and then crashes before ACKing?",
        answer:
          "On redelivery, the consumer sees the same `eventId`. Maintain a `processed_events(event_id PRIMARY KEY, processed_at)` ledger table and insert the `event_id` inside the exact same Postgres transaction as the business mutation. If the insert fails with a unique-constraint violation, the work already committed—skip execution and safely ACK the duplicate.",
      },
      {
        question: "When would you choose RabbitMQ over Kafka (and vice versa)?",
        answer:
          "Choose RabbitMQ for traditional task queues, complex exchange routing (direct/topic/headers), per-message TTL/DLX workflows, and low-latency push delivery where messages are deleted once ACKed. Choose Kafka for durable append-only event logs, massive horizontal throughput, independent consumer groups reading at different speeds, stream processing, and the ability to rewind and replay historical events.",
      },
    ],
  },

  "06-distributed-locking": {
    topicId: "06-distributed-locking",
    overview: [
      "Distributed locks coordinate mutually exclusive access to a shared resource across separate processes or machines—for example, running a singleton billing cron job, preventing double-booking a concert seat, or serializing a schema migration. Unlike an OS mutex, distributed locks must operate across unreliable networks, crashing nodes, and arbitrary thread pauses.",
      "A single-node Redis lock uses `SET key uniqueToken NX PX ttl` to acquire atomically and a Lua compare-and-delete script to release safely. Redlock extends this across N independent Redis masters (typically 3 or 5), requiring a quorum of `N/2 + 1` grants within a small fraction of the TTL to tolerate a single master crash.",
      "Even quorum locks cannot guarantee safety by lease duration alone. As Martin Kleppmann famously demonstrated, a lock holder can freeze inside a stop-the-world GC pause, lose its lease, let Client B acquire the lock, and then wake up and overwrite Client B's data. Correctness locks require a strictly increasing **fencing token** checked and rejected by the storage engine itself.",
    ],
    requestFlow: [
      "Client generates a globally unique owner token and requests lock acquisition across N independent Redis nodes with `SET resource token NX PX leaseMs`.",
      "Measure total elapsed acquisition time; if at least `N/2 + 1` nodes succeed and elapsed time < validity margin, the lock is granted—otherwise release all partial locks immediately.",
      "A monotonic fencing token (strictly increasing integer) is issued with the lock grant; optionally a background watchdog renews the lease if the holder is still healthy.",
      "Client sends its write together with `fencingToken` to PostgreSQL/storage, which enforces `WHERE fencing_token < :newToken` atomically.",
      "If the client paused past TTL and a newer holder wrote with a higher token, storage rejects the stale write. Finally, client releases the lock via a Lua compare-and-delete script.",
    ],
    rulesOfThumb: [
      { metric: "Quorum Formula", value: "floor(N/2) + 1", note: "3 nodes tolerate 1 failure; 5 nodes tolerate 2 failures." },
      { metric: "Lease TTL Margin", value: "3–5x work p99", note: "Must exceed worst-case RTT + clock drift + expected processing time." },
      { metric: "Safe Unlock", value: "Lua Token Match", note: "Never call plain DEL—you might delete another client's active lock." },
      { metric: "Efficiency vs Safety", value: "Use Fencing!", note: "Skip Redlock complexity for duplicate-work avoidance; require fencing for money." },
      { metric: "Clock Drift Risk", value: "NTP jumps", note: "Redlock relies on bounded physical clock drift; Raft/ZooKeeper do not." },
    ],
    caseStudy: {
      company: "Google / Apache",
      title: "Chubby Sequencers & Kleppmann's Fencing Critique",
      summary:
        "Google's Chubby lock service recognized early that leases cannot prevent delayed network packets or paused processes from corrupting state. Chubby attaches an opaque monotonic 'sequencer' (fencing token) to every lock grant, passed along to storage servers. Martin Kleppmann applied the same lens to Redis Redlock, proving that safety requires storage-side token enforcement or consensus-backed services like etcd/ZooKeeper.",
    },
    whenToUse: [
      "Efficiency locks: avoiding wasted duplicate work across clustered cron schedulers.",
      "Correctness locks (paired with DB fencing tokens): ledger payouts, seat holds, leader election.",
      "Coordinating infrequent control-plane mutations like failover promotion or config swaps.",
      "Preventing concurrent cache stampede refills where a brief best-effort mutex suffices.",
    ],
    whenNotToUse: [
      "High-frequency row-level contention—prefer Postgres optimistic locking (`version`) or `SELECT FOR UPDATE`.",
      "When you have no fencing token or unique constraint on the target storage system.",
      "Holding a distributed lock across slow external HTTP calls (blocks all contenders & risks expiry).",
      "Using plain `DEL` or `SETNX` without an atomic expiration (guarantees deadlocks on crash).",
    ],
    interviewQA: [
      {
        question: "Walk through the GC-pause split-brain scenario and why a fencing token solves it.",
        answer:
          "Client A acquires a 10s lock (token #33) and enters a 15s stop-the-world GC pause before writing. The lease expires at t=10s. Client B acquires the lock (token #34) and commits its write to storage. At t=15s, Client A wakes up unaware its lease expired and sends its write carrying token #33. Without fencing, Client A silently corrupts Client B's data. With storage-side fencing, the DB tracks `last_token = 34` and rejects token #33.",
      },
      {
        question: "Why must unlocking a Redis lock use a Lua script instead of a bare DEL command?",
        answer:
          "Suppose Client A pauses until its lock expires and Client B acquires the same key. If Client A wakes up and calls `DEL lock_key`, it accidentally deletes Client B's live lock, allowing Client C inside the critical section. Instead, store a unique UUID per holder and execute a Lua script that deletes the key *only* if `redis.call('GET', KEYS[1]) == ARGV[1]`.",
      },
      {
        question: "What is the key difference between efficiency locks and correctness locks?",
        answer:
          "An efficiency lock saves work—if two nodes accidentally run the same report once in a blue moon, nothing breaks, so single-node Redis `SET NX PX` is fine and cheap. A correctness lock prevents data corruption or double-charging—even one violation is unacceptable, so you must use a consensus service (ZooKeeper/etcd) or DB transactions combined with monotonic fencing tokens.",
      },
      {
        question: "Why are 5 Redis nodes often recommended over 3 for Redlock, and what if 2 nodes restart simultaneously?",
        answer:
          "With 3 nodes (quorum 2), losing 1 node works, but losing 2 stalls all locks. With 5 nodes (quorum 3), up to 2 nodes can fail while keeping availability. A subtle pitfall is crash-recovery persistence: if a node restarts without fsynced state (AOF), it can forget a lock it just granted and re-grant it to a second client—mitigate by delaying restarted nodes for longer than max TTL.",
      },
    ],
  },

  "07-sharding": {
    topicId: "07-sharding",
    overview: [
      "Database sharding (horizontal partitioning across independent database nodes) splits a dataset and its write throughput once a single primary server hits CPU, RAM, disk I/O, or connection limits. Each shard owns a disjoint subset of rows—allowing the cluster to scale writes linearly by adding machines.",
      "Choosing the **shard key** is the single highest-stakes architectural decision. Hash sharding (`hash(userId) % N`) distributes writes uniformly but breaks range scans and complicates resharding (unless paired with consistent hashing). Range sharding (by date or ID block) makes scans fast but creates brutal hot-shard skew on monotonically increasing keys. Geo/directory sharding pins users to regional shards for low latency and data residency (GDPR).",
      "Scaling reads normally uses asynchronous read replicas—introducing **replication lag** where a user updates their profile on the primary and immediately refreshes from a lagging replica, seeing old data. A Read-Your-Own-Writes (RYOW) guard routes post-write reads back to the primary (or waits for the WAL LSN to catch up) for a short consistency window.",
    ],
    requestFlow: [
      "Application receives a query containing the tenant or user shard key (e.g., `user_id = 84920`).",
      "Shard router resolves the owning shard using Hash Modulo, Range boundaries, or Geo Directory lookup (embedded shard ID in PK avoids an extra lookup).",
      "For writes, route strictly to the shard's primary PostgreSQL node and record the current timestamp or LSN in a short-lived RYOW session marker.",
      "For reads, check if the caller wrote within the RYOW window (e.g., last 2s): if yes, route to the shard primary; otherwise route to an async read replica.",
      "For cross-shard analytics queries lacking the shard key, execute scatter-gather across all shards in parallel and merge-sort results in the coordinator—slow and used sparingly.",
    ],
    rulesOfThumb: [
      { metric: "Shard First?", value: "No — Shard Last", note: "Exhaust indexing, caching, read replicas, and partitioning before sharding." },
      { metric: "Single PG Primary", value: "Multi-TB / 10k+ TPS", note: "Modern NVMe instances handle far more than most teams expect." },
      { metric: "Async Replica Lag", value: "10–500 ms typical", note: "Can jump to seconds during vacuum, DDL, or bulk backfills." },
      { metric: "RYOW Window", value: "1–5 s", note: "Short TTL sticky-primary flag hides replication lag after user edits." },
      { metric: "Shard Key Cardinality", value: "High & Balanced", note: "Avoid low-cardinality booleans, countries, or hot tenant IDs alone." },
    ],
    caseStudy: {
      company: "Instagram",
      title: "Logical Shards & K-Sorted 64-Bit IDs on PostgreSQL",
      summary:
        "Instagram needed to scale PostgreSQL across thousands of logical shards without a central routing lookup on every read. They encoded three fields inside a 64-bit integer primary key using PL/pgSQL: 41 bits of timestamp, 13 bits of logical shard ID (supporting 8,192 logical shards on fewer physical hosts), and 10 bits of auto-increment sequence. Any service could route any photo ID straight to its owning shard with a single bit-shift.",
    },
    whenToUse: [
      "Primary database write throughput, index RAM, or vacuum overhead genuinely saturates vertical scaling.",
      "Strict data residency laws (EU vs US) requiring physical isolation per geography.",
      "Multi-tenant SaaS where isolating whale tenants protects smaller customers from blast radius.",
      "Time-series or append-heavy datasets approaching multi-terabyte operational backup limits.",
    ],
    whenNotToUse: [
      "Read-only scaling bottlenecks (add indexes, caching, and read replicas instead—zero app refactor).",
      "Workloads relying heavily on arbitrary cross-entity SQL JOINs and distributed ACID transactions.",
      "Early-stage products with <1 TB of data where sharding prematurely slows feature velocity.",
      "When single-node PostgreSQL declarative partitioning solves archival and index bloat cleanly.",
    ],
    interviewQA: [
      {
        question: "How do you diagnose and mitigate a hot shard (celebrity tenant skew)?",
        answer:
          "Spot it via uneven CPU/IOPS, lock waits, or disk growth across identical shard instances. If caused by monotonic range keys (like auto-increment timestamps), switch to hashing or composite keys. If caused by one whale tenant, isolate that tenant onto a dedicated shard, add a suffix bucket (`tenantId#0..N`) to split writes across shards, or offload its hot reads to caching.",
      },
      {
        question: "How do you handle cross-shard secondary index queries without brutal scatter-gather latency?",
        answer:
          "Two main approaches: local secondary indexes (fast writes, requires parallel scatter-gather across all shards on read, merged by the router) vs. global secondary indexes (partitioned separately by the indexed column—fast single-shard reads, but requires async eventual sync via CDC/queues or expensive 2PC on write). Most teams keep primary hot paths shard-aligned and push ad-hoc analytics to a separate OLAP warehouse.",
      },
      {
        question: "Explain three ways to implement Read-Your-Own-Writes (RYOW) consistency with async read replicas.",
        answer:
          "(1) Sticky primary window: record `lastWriteAt` per user in Redis/cookie and route that user's reads to primary for 2–5 seconds after a write. (2) LSN/monotonic check: return the primary's write WAL position (LSN) and have the router only pick a replica whose replay LSN >= client LSN (falling back to primary). (3) Entity routing: always serve user-editable profile/settings reads from primary while routing public feeds to replicas.",
      },
      {
        question: "How do you reshard a live database from 3 shards to 6 with zero downtime?",
        answer:
          "Allocate many *logical* shards up front (e.g., 1,024 virtual shards mapped to 3 physical hosts) so resharding only moves whole logical shards instead of rewriting keys. Use dual-write / CDC shadow migration: spin up new hosts, copy a consistent snapshot, stream live binlog/WAL changes until lag hits zero, verify row checksums, atomically flip the routing map, and monitor before retiring old shards.",
      },
    ],
  },
};

export function getTopicGuide(topicId: TopicId): TopicGuide {
  return TOPIC_GUIDES[topicId];
}
