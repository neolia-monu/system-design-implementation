import type { LearningResource, TopicId } from "@/types/portal";

export const LEARNING_RESOURCES: LearningResource[] = [
  // 01-caching (4)
  {
    id: "cache-fb-memcache",
    topicId: "01-caching",
    title: "Scaling Memcache at Facebook",
    author: "Nishtala et al., USENIX NSDI '13",
    type: "PAPER",
    difficulty: "DEEP_DIVE",
    duration: "30 min read",
    url: "https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala",
    summary:
      "Classic production paper detailing how Facebook scaled look-aside Memcache clusters to serve billions of requests per second across regions while handling thundering herds and stale sets.",
    keyTakeaway:
      "Leases solve both thundering herds and stale sets under concurrent cache misses without heavy locking.",
    featured: true,
  },
  {
    id: "cache-redis-eviction",
    topicId: "01-caching",
    title: "Redis Key Eviction Policies (LRU, LFU, Volatile)",
    author: "Redis Official Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "10 min read",
    url: "https://redis.io/docs/latest/develop/reference/eviction/",
    summary:
      "Authoritative reference covering maxmemory behavior, approximated LRU/LFU sampling, and the trade-offs between allkeys-* and volatile-* eviction policies.",
    keyTakeaway:
      "Choose allkeys-lfu for skewed hot-key workloads; reserve volatile-* only when un-expiring keys must never be evicted.",
  },
  {
    id: "cache-bytebytego-systems",
    topicId: "01-caching",
    title: "Cache Systems Every Developer Should Know",
    author: "ByteByteGo",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "12 min watch",
    url: "https://www.youtube.com/watch?v=iuqCAL_kWXM",
    summary:
      "Visual walkthrough of caching layers from browser and CDN to Redis, covering read/write topologies, invalidation pitfalls, and eviction intuition.",
    keyTakeaway:
      "Caching belongs at every tier, but each extra layer multiplies invalidation complexity and staleness risk.",
    featured: true,
  },
  {
    id: "cache-ddia-ch3-ch5",
    topicId: "01-caching",
    title: "Designing Data-Intensive Applications (DDIA) — Ch. 3 & Ch. 5",
    author: "Martin Kleppmann",
    type: "BOOK",
    difficulty: "DEEP_DIVE",
    duration: "60 min read",
    summary:
      "Foundational chapters on storage engines, indexes, replication lag, and derived data trade-offs explaining why keeping caches consistent with a system of record is fundamentally hard.",
    keyTakeaway:
      "Treat caches as derived, rebuildable views—never as the sole source of durable truth.",
  },

  // 02-rate-limiting (5)
  {
    id: "rl-stripe-blog",
    topicId: "02-rate-limiting",
    title: "Scaling your API with rate limiters",
    author: "Stripe Engineering",
    type: "BLOG",
    difficulty: "CORE",
    duration: "15 min read",
    url: "https://stripe.com/blog/rate-limiters",
    summary:
      "Practical engineering breakdown of four distinct production limiters—request, concurrent, fleet usage, and worker utilization—implemented in Redis for global API stability.",
    keyTakeaway:
      "Combine per-client request limits with concurrency limiters so slow endpoints cannot exhaust worker pools.",
    featured: true,
  },
  {
    id: "rl-cloudflare-blog",
    topicId: "02-rate-limiting",
    title: "How we built rate limiting capable of scaling to millions of domains",
    author: "Cloudflare Blog",
    type: "BLOG",
    difficulty: "DEEP_DIVE",
    duration: "18 min read",
    url: "https://blog.cloudflare.com/counting-things-a-lot-of-them-lets-build-a-scalable-rate-limiter-with-cloudflare-workers/",
    summary:
      "Deep look at sliding-window counters, approximate distributed counting at the edge, and balancing accuracy against cross-PoP synchronization overhead.",
    keyTakeaway:
      "Edge rate limiters favor low-latency approximate counts over strict global consensus on every packet.",
  },
  {
    id: "rl-redis-pattern",
    topicId: "02-rate-limiting",
    title: "Redis Rate Limiter Pattern Guide",
    author: "Redis Official Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "10 min read",
    url: "https://redis.io/docs/latest/develop/use-cases/rate-limiter/",
    summary:
      "Official implementation patterns showing atomic counter updates, sliding windows, and Lua script execution semantics in Redis.",
    keyTakeaway:
      "Execute check-and-increment inside a single Lua script or atomic pipeline to eliminate TOCTOU race conditions.",
  },
  {
    id: "rl-bytebytego-design",
    topicId: "02-rate-limiting",
    title: "Rate Limiter System Design: Token Bucket, Leaky Bucket & Scaling",
    author: "ByteByteGo",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "14 min watch",
    url: "https://www.youtube.com/watch?v=FUw_Ejw-420",
    summary:
      "Side-by-side comparison of Token Bucket, Leaky Bucket, Fixed Window, Sliding Log, and Sliding Window Counter with clear burst and memory trade-offs.",
    keyTakeaway:
      "Token Bucket allows healthy bursts; Sliding Window Counter prevents the 2x boundary spike in O(1) memory.",
    featured: true,
  },
  {
    id: "rl-alex-xu-ch4",
    topicId: "02-rate-limiting",
    title: "System Design Interview Vol. 1 — Ch. 4: Design a Rate Limiter",
    author: "Alex Xu",
    type: "BOOK",
    difficulty: "CORE",
    duration: "35 min read",
    summary:
      "End-to-end interview blueprint covering requirements gathering, algorithm selection, HTTP 429 headers, distributed Redis architecture, and graceful degradation.",
    keyTakeaway:
      "Always clarify fail-open vs fail-closed behavior and return X-RateLimit-Remaining and Retry-After headers.",
  },

  // 03-load-balancing (5)
  {
    id: "lb-nginx-docs",
    topicId: "03-load-balancing",
    title: "Using NGINX as an HTTP Load Balancer",
    author: "NGINX Official Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "12 min read",
    url: "https://nginx.org/en/docs/http/load_balancing.html",
    summary:
      "Concise official guide to upstream blocks, round-robin, least_conn, ip_hash, server weights, and passive max_fails health checking.",
    keyTakeaway:
      "Weighted routing and passive health checks handle heterogeneous node sizes and sudden upstream crashes cleanly.",
  },
  {
    id: "lb-spring-cloud-docs",
    topicId: "03-load-balancing",
    title: "Spring Cloud LoadBalancer Reference Documentation",
    author: "Spring Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "15 min read",
    url: "https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html",
    summary:
      "Reference documentation for client-side load balancing in Spring Boot, covering ServiceInstanceListSupplier, caching, and zone-affinity policies.",
    keyTakeaway:
      "Client-side load balancers cut an extra network hop but require reliable service discovery and stale-instance eviction.",
  },
  {
    id: "lb-resilience4j-docs",
    topicId: "03-load-balancing",
    title: "Resilience4j Circuit Breaker Getting Started",
    author: "Resilience4j Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "12 min read",
    url: "https://resilience4j.readme.io/docs/getting-started-3",
    summary:
      "Practical guide to configuring sliding-window failure rate thresholds, half-open probe counts, wait durations, and slow-call detection in Java services.",
    keyTakeaway:
      "Trip circuit breakers on slow calls as well as errors—tail latency saturates thread pools faster than 500s.",
  },
  {
    id: "lb-bytebytego-overview",
    topicId: "03-load-balancing",
    title: "What is a Load Balancer really about?",
    author: "ByteByteGo",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "10 min watch",
    url: "https://www.youtube.com/watch?v=9g0x_QJg-8k",
    summary:
      "Clear explanation of L4 vs L7 load balancers, TLS termination, active/passive health probes, and high-availability active-passive pairs.",
    keyTakeaway:
      "Use L4 for raw TCP/UDP throughput and L7 when routing depends on paths, headers, cookies, or gRPC methods.",
  },
  {
    id: "lb-google-sre-ch20",
    topicId: "03-load-balancing",
    title: "Site Reliability Engineering (Google SRE Book), Ch. 20: Load Balancing in the Datacenter",
    author: "Google SRE",
    type: "BOOK",
    difficulty: "DEEP_DIVE",
    duration: "35 min read",
    url: "https://sre.google/sre-book/load-balancing-datacenter/",
    summary:
      "Essential chapter on backend subsetting, weighted round-robin with error/latency feedback, and avoiding herd behavior across thousands of microservices.",
    keyTakeaway:
      "Deterministic subsetting plus dynamic load shedding prevents retry storms from taking down entire fleets.",
    featured: true,
  },

  // 04-consistent-hashing (4)
  {
    id: "ch-dynamo-paper",
    topicId: "04-consistent-hashing",
    title: "Dynamo: Amazon's Highly Available Key-Value Store",
    author: "DeCandia et al., SOSP '07",
    type: "PAPER",
    difficulty: "DEEP_DIVE",
    duration: "45 min read",
    url: "https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf",
    summary:
      "Landmark systems paper demonstrating consistent hashing with virtual nodes, sloppy quorums, hinted handoff, and vector clocks in an always-writable store.",
    keyTakeaway:
      "Virtual nodes eliminate ring hotspots, smooth heterogeneity, and spread rebalancing work across the whole cluster.",
    featured: true,
  },
  {
    id: "ch-bytebytego-algo",
    topicId: "04-consistent-hashing",
    title: "Consistent Hashing | Algorithms You Should Know",
    author: "ByteByteGo",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "9 min watch",
    url: "https://www.youtube.com/watch?v=za-NaeLVnlo",
    summary:
      "Animated introduction contrasting naive modulo hashing against ring-based routing, clockwise lookups, and virtual node balancing.",
    keyTakeaway:
      "When cluster size changes from N to N+1, consistent hashing remaps only ~K/N keys instead of almost every key.",
  },
  {
    id: "ch-gaurav-sen",
    topicId: "04-consistent-hashing",
    title: "What is Consistent Hashing and Where is it Used?",
    author: "Gaurav Sen",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "14 min watch",
    url: "https://www.youtube.com/watch?v=zaRyt_VA9AE",
    summary:
      "Intuitive explanation of ring geometry, node additions/removals, replication along clockwise successors, and real-world uses in Cassandra and CDNs.",
    keyTakeaway:
      "Walk clockwise to the next N distinct physical nodes to place replicas across independent failure domains.",
    featured: true,
  },
  {
    id: "ch-alex-xu-ch5",
    topicId: "04-consistent-hashing",
    title: "System Design Interview Vol. 1 — Ch. 5: Design Consistent Hashing",
    author: "Alex Xu",
    type: "BOOK",
    difficulty: "CORE",
    duration: "25 min read",
    summary:
      "Step-by-step design walkthrough deriving the ring data structure, binary search lookup, virtual node variance reduction, and affected key ranges.",
    keyTakeaway:
      "100–200 virtual nodes per physical server typically reduces partition variance below 10%.",
  },

  // 05-message-queues (4)
  {
    id: "mq-rabbitmq-dlx",
    topicId: "05-message-queues",
    title: "RabbitMQ Dead Letter Exchanges (DLX)",
    author: "RabbitMQ Official Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "12 min read",
    url: "https://www.rabbitmq.com/docs/dlx",
    summary:
      "Official guide to routing rejected, expired, or overflowed messages to dead-letter exchanges and inspecting the x-death header for bounded retry loops.",
    keyTakeaway:
      "Never endlessly requeue poison pills at the head of a hot queue; cap attempts and isolate failures in a DLQ.",
  },
  {
    id: "mq-stripe-idempotency",
    topicId: "05-message-queues",
    title: "Designing robust and predictable APIs with idempotency",
    author: "Stripe Engineering",
    type: "BLOG",
    difficulty: "CORE",
    duration: "15 min read",
    url: "https://stripe.com/blog/idempotency",
    summary:
      "Battle-tested blueprint for idempotency keys, atomic database persistence, and safe retry semantics when network timeouts leave outcomes ambiguous.",
    keyTakeaway:
      "At-least-once delivery is only safe when consumers record idempotency keys atomically with the side effect.",
  },
  {
    id: "mq-bytebytego-deep-dive",
    topicId: "05-message-queues",
    title: "Message Queue Deep Dive: Kafka & RabbitMQ",
    author: "ByteByteGo",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "13 min watch",
    url: "https://www.youtube.com/watch?v=0w1g0hYVq7c",
    summary:
      "Compares push-based smart brokers (RabbitMQ) against pull-based immutable event logs (Kafka), highlighting replayability, ordering, and throughput.",
    keyTakeaway:
      "Pick RabbitMQ for complex routing and work queues; pick Kafka for durable replay, fan-out streams, and huge throughput.",
  },
  {
    id: "mq-ddia-ch11",
    topicId: "05-message-queues",
    title: "Designing Data-Intensive Applications (DDIA) — Ch. 11: Stream Processing & Message Brokers",
    author: "Martin Kleppmann",
    type: "BOOK",
    difficulty: "DEEP_DIVE",
    duration: "55 min read",
    summary:
      "Deep synthesis of broker models, partitioned logs, consumer offsets, backpressure, out-of-order events, and the transactional outbox pattern.",
    keyTakeaway:
      "Log-based brokers turn transient notifications into replayable facts, decoupling producers from consumer speed.",
  },

  // 06-distributed-locking (5)
  {
    id: "dl-kleppmann-blog",
    topicId: "06-distributed-locking",
    title: "How to do distributed locking",
    author: "Martin Kleppmann",
    type: "BLOG",
    difficulty: "DEEP_DIVE",
    duration: "25 min read",
    url: "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html",
    summary:
      "Iconic critique distinguishing efficiency locks from correctness locks, demonstrating GC-pause split-brain and why monotonic fencing tokens are required.",
    keyTakeaway:
      "A lease expiry does not stop a paused client from writing; only storage-enforced fencing tokens guarantee safety.",
    featured: true,
  },
  {
    id: "dl-redis-redlock",
    topicId: "06-distributed-locking",
    title: "Distributed Locks with Redis (The Redlock Algorithm)",
    author: "Redis Official Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "15 min read",
    url: "https://redis.io/docs/latest/develop/use-cases/distributed-locks/",
    summary:
      "Official specification of single-instance SET NX PX locks, safe Lua unlock verification, and the multi-master Redlock quorum algorithm.",
    keyTakeaway:
      "Always pair a lock key with a unique random token and release it via a compare-and-delete Lua script.",
  },
  {
    id: "dl-kleppmann-lectures",
    topicId: "06-distributed-locking",
    title: "Distributed Systems Lecture Series (Full Playlist)",
    author: "Martin Kleppmann (Cambridge)",
    type: "VIDEO",
    difficulty: "DEEP_DIVE",
    duration: "8 hrs playlist",
    url: "https://www.youtube.com/playlist?list=PLeKd45zvjcDFUEv_ohr_HdUFe97RItdiB",
    summary:
      "University-grade lectures covering physical/logical clocks, Lamport timestamps, broadcast ordering, Raft consensus, and fault models.",
    keyTakeaway:
      "Reasoning with logical clocks and causal ordering prevents subtle race bugs hidden by drifting wall clocks.",
  },
  {
    id: "dl-mit-6824-playlist",
    topicId: "06-distributed-locking",
    title: "MIT 6.824: Distributed Systems (Full Lecture Playlist)",
    author: "Robert Morris (MIT)",
    type: "VIDEO",
    difficulty: "DEEP_DIVE",
    duration: "20 hrs playlist",
    url: "https://www.youtube.com/playlist?list=PLrw6LRfgKTEra9mCVCa3r89xS8N2M6q3F",
    summary:
      "Gold-standard graduate course covering MapReduce, Raft, ZooKeeper, linearizability, two-phase commit, and distributed transactions.",
    keyTakeaway:
      "Linearizable coordination services like ZooKeeper/etcd earn their latency cost on correctness-critical metadata.",
    featured: true,
  },
  {
    id: "dl-ddia-ch8-ch9",
    topicId: "06-distributed-locking",
    title: "Designing Data-Intensive Applications (DDIA) — Ch. 8 & Ch. 9",
    author: "Martin Kleppmann",
    type: "BOOK",
    difficulty: "DEEP_DIVE",
    duration: "75 min read",
    summary:
      "Essential chapters on unreliable networks, clock skew, unbounded process pauses, linearizability, total order broadcast, and distributed consensus.",
    keyTakeaway:
      "Assume networks drop/reorder packets, clocks jump, and any thread can pause longer than your lock TTL.",
  },

  // 07-sharding (5)
  {
    id: "sh-postgres-partitioning",
    topicId: "07-sharding",
    title: "PostgreSQL Official Documentation: Table Partitioning",
    author: "PostgreSQL Docs",
    type: "DOCS",
    difficulty: "CORE",
    duration: "20 min read",
    url: "https://www.postgresql.org/docs/current/ddl-partitioning.html",
    summary:
      "Official reference for declarative range, list, and hash partitioning, partition pruning, index constraints, and maintenance best practices.",
    keyTakeaway:
      "Start with single-node declarative partitioning before taking on the operational cost of cross-node sharding.",
  },
  {
    id: "sh-instagram-ids",
    topicId: "07-sharding",
    title: "Sharding & IDs at Instagram",
    author: "Instagram Engineering",
    type: "BLOG",
    difficulty: "CORE",
    duration: "12 min read",
    url: "https://instagram-engineering.tumblr.com/post/10853187575/sharding-ids-at-instagram",
    summary:
      "Classic case study explaining how Instagram generated k-sorted 64-bit IDs inside PostgreSQL shards encoding timestamp, shard ID, and local sequence.",
    keyTakeaway:
      "Embed the shard ID in primary keys so lookups route directly to one shard without a central directory service.",
  },
  {
    id: "sh-hussein-nasser",
    topicId: "07-sharding",
    title: "When should you shard your database?",
    author: "Hussein Nasser",
    type: "VIDEO",
    difficulty: "CORE",
    duration: "16 min watch",
    url: "https://www.youtube.com/watch?v=5faMjKuB9bc",
    summary:
      "Pragmatic engineering perspective weighing vertical scaling, read replicas, indexing, and partitioning before committing to multi-shard complexity.",
    keyTakeaway:
      "Shard last—exhaust indexing, caching, read replicas, and archival first because cross-shard queries hurt.",
  },
  {
    id: "sh-mit-6824-notes",
    topicId: "07-sharding",
    title: "MIT 6.824 Distributed Systems Course Notes & Papers",
    author: "MIT PDOS",
    type: "DOCS",
    difficulty: "DEEP_DIVE",
    duration: "Ongoing reference",
    url: "https://pdos.csail.mit.edu/6.824/",
    summary:
      "Complete syllabus, lecture notes, lab specs (including sharded KV store migration), and seminal paper reading list from MIT.",
    keyTakeaway:
      "Live shard reconfiguration requires atomic ownership transfer and careful duplicate suppression during handoff.",
  },
  {
    id: "sh-ddia-ch5-ch6",
    topicId: "07-sharding",
    title: "Designing Data-Intensive Applications (DDIA) — Ch. 5 & Ch. 6",
    author: "Martin Kleppmann",
    type: "BOOK",
    difficulty: "DEEP_DIVE",
    duration: "70 min read",
    summary:
      "Authoritative guide to single/multi-leader replication, read-your-writes consistency, range vs hash partitioning, secondary indexes, and rebalancing.",
    keyTakeaway:
      "Route a user's post-write reads to the primary (RYOW) so async replication lag never hides their own updates.",
  },
];

export const FEATURED_RESOURCES: LearningResource[] = LEARNING_RESOURCES.filter((r) => r.featured);

export const RESOURCES_BY_TOPIC: Record<TopicId, LearningResource[]> = LEARNING_RESOURCES.reduce(
  (acc, resource) => {
    if (!acc[resource.topicId]) {
      acc[resource.topicId] = [];
    }
    acc[resource.topicId].push(resource);
    return acc;
  },
  {} as Record<TopicId, LearningResource[]>
);

export function getResourcesForTopic(topicId: TopicId): LearningResource[] {
  return RESOURCES_BY_TOPIC[topicId] ?? [];
}
