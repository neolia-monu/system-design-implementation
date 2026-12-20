export interface LabStep {
  id: string;
  title: string;
  goal: string;
  instructions: string;
  insight: string;
}

export interface TriviaQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const LAB_STEPS: LabStep[] = [
  {
    id: "step-1-quorum-acquire",
    title: "1. Acquire & Inspect a Redlock Quorum",
    goal: "Observe majority agreement across 3 independent Redis nodes.",
    instructions:
      "In the Playground tab, ensure Mode is REDLOCK_QUORUM. Click Acquire on Worker A and inspect the trace showing SET NX PX granted on all 3 nodes with a monotonically increasing fencing token.",
    insight:
      "With N=3 nodes, quorum is floor(N/2)+1 = 2. Because any two majorities share at least one node, two healthy clients cannot simultaneously hold quorum.",
  },
  {
    id: "step-2-contention",
    title: "2. Prove Mutual Exclusion Under Contention",
    goal: "Confirm Worker B cannot steal an active lease held by Worker A.",
    instructions:
      "While Worker A holds the lease, click Acquire on Worker B. Watch Worker B get DENIED across Redis nodes and trigger a clean rollback if it grabs a minority grant.",
    insight:
      "In Redlock, a failed majority acquisition MUST immediately release any partial locks via Lua compare-and-delete so other clients are not starved until TTL expiry.",
  },
  {
    id: "step-3-partition-tolerance",
    title: "3. Survive a Single Node Partition (Fail Over vs Fail Closed)",
    goal: "Test quorum availability when 1 node vs 2 nodes are partitioned.",
    instructions:
      "Toggle redis-3 Partitioned ON and acquire with Worker A — it succeeds with 2/3. Now also partition redis-2 (only 1/3 available) and attempt Acquire — observe the safe failure & rollback. Or run the Quorum Partition test in Tab 3.",
    insight:
      "A 3-node quorum tolerates f=1 crash/partition without losing safety or availability. Losing 2 nodes makes majority impossible, forcing a fail-closed response to prevent split-brain.",
  },
  {
    id: "step-4-compare-and-delete",
    title: "4. Inspect Redis TTLs & Safe Compare-and-Delete",
    goal: "Understand why lock values must carry unique owner tokens.",
    instructions:
      "Open the Lock & Storage Inspector tab while holding a lock. Notice each node stores lock:<resource> -> <owner>:<uuid> with live PTTL countdowns. Try releasing from Worker A and verify all nodes clean up safely.",
    insight:
      "A naive DEL command could accidentally delete another worker's lock if the first worker stalled past its TTL. Atomic Lua compare-and-delete verifies the random token before deleting.",
  },
  {
    id: "step-5-kleppmann-safe",
    title: "5. Run Kleppmann's GC-Pause Split-Brain (Fencing ON)",
    goal: "See how PostgreSQL blocks zombie writes from paused lock holders.",
    instructions:
      "Go to Split-Brain & Quorum Labs, ensure Fencing Tokens are ON, and run the GC-Pause Split-Brain simulator. Watch Worker A wake up after its lease expired and receive HTTP 409 Conflict.",
    insight:
      "Locks alone are only leases in an asynchronous network. Only the storage layer checking a strictly increasing fencing token can guarantee stale clients cannot corrupt committed data.",
  },
  {
    id: "step-6-kleppmann-unsafe",
    title: "6. Reproduce Silent Corruption (Fencing OFF)",
    goal: "Witness why Redlock without fencing tokens is unsafe for correctness.",
    instructions:
      "Switch Fencing Tokens OFF in the Playground, then re-run the GC-Pause Split-Brain simulator. Inspect the PostgreSQL write audit history in Tab 2 to see Worker A's stale token overwrite Worker B's newer write.",
    insight:
      "Martin Kleppmann demonstrated that GC pauses, OS scheduling delays, or network stalls can cause two workers to believe they hold the same lock. Fencing turns unsafe optimism into deterministic protection.",
  },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 1,
    question:
      "For a Redlock cluster with N = 5 independent Redis masters, what is the minimum quorum required to safely acquire a lock?",
    options: ["2 nodes", "3 nodes", "4 nodes", "All 5 nodes"],
    correctIndex: 1,
    explanation:
      "Quorum is floor(N/2) + 1. For N = 5, quorum is 3. Any two sets of 3 nodes intersect in at least 1 node, guaranteeing mutual exclusion when nodes behave normally.",
  },
  {
    id: 2,
    question:
      "Why must the Redis lock value be a unique random token (e.g., owner:uuid) rather than a static string like 'LOCKED'?",
    options: [
      "Redis compresses random tokens faster than static strings",
      "To ensure a worker only renews or deletes its own lock using atomic compare-and-delete/expire",
      "To make keys sort evenly across Redis hash slots",
      "To prevent Redis from evicting the key under maxmemory",
    ],
    correctIndex: 1,
    explanation:
      "If Client A pauses until its lease expires and Client B acquires the lock, Client A running a blind DEL would remove Client B's lock. Checking the unique token in a Lua script guarantees ownership safety.",
  },
  {
    id: 3,
    question:
      "What core flaw did Martin Kleppmann highlight in his critique of Redis Redlock for correctness-critical mutual exclusion?",
    options: [
      "Redis does not support millisecond-level key expiration",
      "Redlock relies on bounded wall-clock timing assumptions and provides no built-in monotonic fencing token",
      "Lua scripts cannot execute atomically inside Redis",
      "SET NX PX cannot reject concurrent requests from multiple TCP connections",
    ],
    correctIndex: 1,
    explanation:
      "Stop-the-world GC pauses, VM migrations, or asymmetric network delays can exceed a lock's TTL while the client believes it still holds the lock. Without a monotonic fencing token verified by storage, a zombie client can corrupt data.",
  },
  {
    id: 4,
    question:
      "What happens when a client acquires a lock on only 1 out of 3 Redis nodes in REDLOCK_QUORUM mode?",
    options: [
      "The client retries indefinitely without releasing the 1 node",
      "The client upgrades the single node to primary status",
      "The acquisition fails and the client immediately rolls back (releases) the partial lock on that 1 node",
      "The client accepts the lock with a halved TTL",
    ],
    correctIndex: 2,
    explanation:
      "Partial grants must be immediately unlocked using compare-and-delete so they do not block other healthy clients from reaching quorum until the TTL expires.",
  },
  {
    id: 5,
    question:
      "How does a fencing token prevent split-brain data corruption inside PostgreSQL?",
    options: [
      "By encrypting the row with the client's UUID",
      "By rejecting any write whose token is less than or equal to (or strictly less than) the highest token already persisted for that resource",
      "By broadcasting invalidations to all paused JVM processes",
      "By lengthening Redis TTL whenever Postgres sees slow queries",
    ],
    correctIndex: 1,
    explanation:
      "The storage engine enforces monotonic ordering: once a write with token N+1 commits, any delayed write arriving later with stale token N is rejected (HTTP 409 Conflict).",
  },
  {
    id: 6,
    question:
      "Why does Redlock subtract both elapsed acquisition time and a clock drift allowance from the lease TTL to compute validity time?",
    options: [
      "To reduce Redis memory fragmentation",
      "Because different Redis nodes may expire keys slightly earlier due to clock skew and network latency during acquire",
      "To reserve headroom for PostgreSQL fsync latency",
      "Because Redis PTTL rounds up to the nearest minute",
    ],
    correctIndex: 1,
    explanation:
      "If acquiring the lock across N nodes took t_elapsed ms and clocks can drift by drift ms, the true safe window where all quorum nodes still hold the lock is TTL - t_elapsed - drift.",
  },
  {
    id: 7,
    question:
      "Which command atomically acquires a lock with a millisecond expiration in Redis?",
    options: [
      "SETNX key val followed by PEXPIRE key ttl",
      "SET key val NX PX ttl",
      "GETSET key val EX ttl",
      "MSETNX key val ttl",
    ],
    correctIndex: 1,
    explanation:
      "Running SETNX and PEXPIRE as two separate commands creates a crash window where the lock has no TTL and deadlocks forever. SET key val NX PX ttl performs both atomically.",
  },
  {
    id: 8,
    question:
      "What is the classic distinction between an 'efficiency lock' and a 'correctness lock' (Kleppmann)?",
    options: [
      "Efficiency locks use PostgreSQL; correctness locks use Memcached",
      "Efficiency locks avoid duplicate expensive work where rare overlap is harmless; correctness locks prevent data corruption or double-billing where overlap is catastrophic",
      "Correctness locks never use TTLs",
      "Efficiency locks require consensus protocols like Raft or Paxos",
    ],
    correctIndex: 1,
    explanation:
      "For efficiency (e.g., deduplicating a cache refresh), a simple Redis lock is fine. For correctness (e.g., financial transfers), you need consensus-backed fencing tokens enforced by the storage layer.",
  },
  {
    id: 9,
    question:
      "Which Redis configuration risk can break even a SINGLE_NODE lock if a master crashes right after replying OK?",
    options: [
      "Asynchronous master-to-replica replication can lose the newly granted lock during failover, letting another client acquire it",
      "Redis strips TTL values on RDB snapshots",
      "Replica promotion changes Lua script syntax",
      "TCP keepalive drops idle SET keys",
    ],
    correctIndex: 0,
    explanation:
      "Because standard Redis replication is asynchronous, a replica promoted after master crash may not yet contain Client A's lock, allowing Client B to acquire the exact same lock simultaneously.",
  },
  {
    id: 10,
    question:
      "In a 3-node Redlock setup where redis-2 and redis-3 are both network-partitioned, what is the safest behavior on a new Acquire request?",
    options: [
      "Succeed on redis-1 alone because 1 node is still reachable",
      "Fail closed (refuse the lock) and roll back redis-1 because 1 < quorum (2)",
      "Queue the lock silently in browser localStorage",
      "Reset the fencing token sequence back to 1",
    ],
    correctIndex: 1,
    explanation:
      "Another partition on the other side of the network could still see redis-2 and redis-3 (a 2-node majority!). Refusing the lock on the minority side prevents split-brain mutual exclusion failure.",
  },
];
