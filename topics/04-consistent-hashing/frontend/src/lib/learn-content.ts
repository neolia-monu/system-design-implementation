export interface LabStep {
  id: string;
  title: string;
  description: string;
  hint: string;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const LAB_CHECKLIST_STEPS: LabStep[] = [
  {
    id: "seed-keys",
    title: "Seed 200 keys onto the 3-shard ring",
    description:
      "Use the Seed Keys control on the Hash Ring tab to populate shard-1, shard-2, and shard-3 with distributed keys.",
    hint: "Watch the KPI cards update with Total Keys, StdDev, CV%, and Skew Ratio.",
  },
  {
    id: "trace-lookup",
    title: "Put & Get a key and inspect its clockwise walk",
    description:
      "Write a custom key (e.g., user:42) and immediately GET it. Observe the hashed angle, clockwise walk arc, and wrap-around flag.",
    hint: "A wrap-around occurs when the key hashes past the highest virtual node on the 0°–360° ring and lands on the smallest hash.",
  },
  {
    id: "join-shard-4",
    title: "Join shard-4 and measure minimal key migration",
    description:
      "Click Join on shard-4 while in CONSISTENT_HASH mode. Compare the actual movement % against what modulo hashing would have moved (~75%).",
    hint: "Theory predicts ~1/(N+1) = 25% of keys move when scaling from 3 to 4 shards.",
  },
  {
    id: "leave-shard",
    title: "Drain/Leave a shard and inspect migration events",
    description:
      "Click Leave on shard-4 (or another shard) and open Tab 2 (Shard Keyspace & Migrations) to verify keys migrate only to clockwise neighbors.",
    hint: "Other shards should retain their existing key ranges without a full cluster reshuffle.",
  },
  {
    id: "vnode-sweep",
    title: "Run the VNode Sweep Lab (1 to 200 vnodes/node)",
    description:
      "Open Tab 3 (Rebalance & VNode Sweep Labs) and run the sweep to observe how increasing virtual nodes shrinks StdDev and skew ratio.",
    hint: "Notice the sharp drop in coefficient of variation between 1 and 50 vnodes, then diminishing returns.",
  },
  {
    id: "hot-key-salting",
    title: "Mitigate a hot key with salting buckets",
    description:
      "Run the Hot-Key Salting demo (or toggle Hot-Key Salting on Tab 1) to split a single celebrity key across multiple shards.",
    hint: "Salting trades fan-out read complexity for even write/read load across shards.",
  },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: "q1",
    question:
      "With modulo hashing (hash(k) % N), roughly what fraction of keys must be remapped when scaling from 3 nodes to 4 nodes?",
    options: ["~25%", "~50%", "~75%", "~10%"],
    correctIndex: 2,
    explanation:
      "Because N changes from 3 to 4, nearly all residues change. Only values whose remainder is identical mod 3 and mod 4 (1 in 4, or ~25% of keys in the first cycle) stay put—so roughly 75% (in general N/(N+1)) of keys move.",
  },
  {
    id: "q2",
    question:
      "In consistent hashing with N nodes and K total keys, how many keys move on average when one new node joins?",
    options: ["K / N", "K / (N + 1)", "K * (N / (N + 1))", "All K keys"],
    correctIndex: 1,
    explanation:
      "The new node takes ownership of roughly 1/(N+1) of the ring circumference, pulling approximately K/(N+1) keys solely from its clockwise neighbor(s) while leaving all other keys untouched.",
  },
  {
    id: "q3",
    question:
      "How does a consistent hash ring assign a key to its owning node?",
    options: [
      "Closest node by absolute difference |hash(k) - hash(node)|",
      "First virtual node encountered walking clockwise (with wrap-around to the smallest hash)",
      "Highest hash value strictly smaller than hash(k)",
      "Round-robin among the top 3 nodes by hash",
    ],
    correctIndex: 1,
    explanation:
      "Standard consistent hashing uses a ceiling lookup (TreeMap.ceilingEntry) on the sorted ring; if no node hash >= key hash exists, it wraps around to firstEntry().",
  },
  {
    id: "q4",
    question: "What primary problem do virtual nodes (vnodes) solve?",
    options: [
      "They eliminate network latency between client and shard",
      "They guarantee strong ACID transactions across shards",
      "They reduce partition skew and smooth load transfer when nodes join or fail",
      "They compress key payloads inside Redis",
    ],
    correctIndex: 2,
    explanation:
      "Placing many virtual positions per physical node averages out random hash spacing, shrinking standard deviation of key counts and distributing a failed node's load evenly across all survivors.",
  },
  {
    id: "q5",
    question:
      "What is the time complexity of routing a key on a ring with V total virtual nodes stored in a balanced BST (e.g., TreeMap) or sorted array?",
    options: ["O(1)", "O(log V)", "O(V)", "O(V log V)"],
    correctIndex: 1,
    explanation:
      "A binary search on a sorted array or ceiling lookup in a balanced binary search tree finds the clockwise virtual node in O(log V) time.",
  },
  {
    id: "q6",
    question:
      "What happens if you use a very small number of virtual nodes (e.g., 1 vnode per node) with 4 physical nodes?",
    options: [
      "Keys are perfectly balanced (25% each)",
      "Hash collisions become impossible",
      "Random ring positions can cause severe key skew and cascading load on a single neighbor when a node fails",
      "Lookup complexity becomes O(N^2)",
    ],
    correctIndex: 2,
    explanation:
      "With only 1 point per node, random gaps vary wildly. One shard can end up owning 50%+ of the ring, and if a node fails its entire arc dumps onto a single clockwise neighbor.",
  },
  {
    id: "q7",
    question:
      "How do virtual nodes naturally support heterogeneous hardware (e.g., a server with 2x the RAM/CPU)?",
    options: [
      "By doubling the hash output bit width for that server",
      "By assigning that server 2x as many virtual nodes on the ring",
      "By running modulo hashing exclusively for that server",
      "By disabling clockwise wrap-around on that server",
    ],
    correctIndex: 1,
    explanation:
      "Assigning vnodes proportional to node capacity (weighted consistent hashing) gives beefier nodes proportionally more arc length and traffic.",
  },
  {
    id: "q8",
    question:
      "Does adding virtual nodes solve the 'hot key' problem (e.g., a single viral celebrity key receiving 80% of traffic)?",
    options: [
      "Yes, because the single key gets duplicated across all vnodes automatically",
      "No, because a single key always hashes to one exact position and one owning shard",
      "Yes, as long as vnodes > 150",
      "Only when hashMode is set to MODULO_HASH",
    ],
    correctIndex: 1,
    explanation:
      "Virtual nodes balance the number of DISTINCT keys per shard. A single hot key still deterministically maps to one ring position; mitigating it requires salting/sharding the key (e.g., key#0..key#B-1), local caching, or read replicas.",
  },
  {
    id: "q9",
    question:
      "What is a known trade-off of setting virtual nodes per physical node extremely high (e.g., 10,000+)?",
    options: [
      "Higher metadata memory, slower ring rebuild/gossip updates, and slightly larger lookup trees",
      "Keys can no longer wrap around from 360° to 0°",
      "Modulo hashing becomes more stable than consistent hashing",
      "Replication factor drops to zero",
    ],
    correctIndex: 0,
    explanation:
      "Beyond ~100–200 vnodes per node, balance gains show diminishing returns (standard deviation scales roughly as 1/sqrt(vnodes)), while ring memory, routing table sync, and rebuild costs keep growing.",
  },
  {
    id: "q10",
    question:
      "Why do systems like Amazon Dynamo and Apache Cassandra prefer non-cryptographic or fast uniform hashes (like Murmur3/xxHash/truncated SHA-1/MD5) on a consistent hash ring?",
    options: [
      "To encrypt customer data in transit",
      "For fast computation with uniform avalanche distribution across the 32-bit/64-bit/128-bit ring space",
      "So sequential keys like user:1 and user:2 always stay on the same shard",
      "Because Java String.hashCode() is guaranteed collision-free",
    ],
    correctIndex: 1,
    explanation:
      "Good ring hashes exhibit strong avalanche (flipping one input bit flips ~50% of output bits), scattering sequential keys uniformly across the ring at low CPU cost. Simple hash codes like String.hashCode() cluster sequential keys badly.",
  },
];
