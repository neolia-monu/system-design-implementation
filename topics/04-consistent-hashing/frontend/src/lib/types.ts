export type HashMode = "CONSISTENT_HASH" | "MODULO_HASH";

export interface LabConfig {
  virtualNodesPerNode: number;
  hashMode: HashMode;
  hotKeySaltingEnabled: boolean;
  saltBuckets: number;
}

export interface VirtualNode {
  nodeId: string;
  replicaIndex: number;
  label: string;
  hashValue: number;
  angleDegrees: number;
}

export interface MigrationEvent {
  timestamp: string;
  action: string;
  key: string;
  fromNode: string;
  toNode: string;
  hashValue: number;
  reason: string;
}

export interface NodeActionResult {
  nodeId: string;
  action: string;
  activeNodesAfter: string[];
  totalKeysBefore: number;
  totalKeysAfter: number;
  keysMoved: number;
  movementPercent: number;
  moduloWouldMovePercent: number;
  theoreticalMovePercent: number;
  durationMs: number;
  migrationEvents: MigrationEvent[];
  note: string;
}

export interface RingLookupTrace {
  key: string;
  effectiveKey: string;
  saltBucket: number | null;
  salted: boolean;
  hashValue: number;
  angleDegrees: number;
  hashMode: HashMode;
  targetNode: string;
  virtualNodeLabel: string | null;
  virtualNodeHash: number | null;
  virtualNodeAngle: number | null;
  clockwiseWalk: number;
  wrappedAround: boolean;
  found: boolean;
  value: string | null;
  latencyMs: number;
  steps: string[];
}

export interface ShardHealth {
  id: string;
  label: string;
  host: string;
  port: number;
  up: boolean;
  activeOnRing: boolean;
  keyCount: number;
  latencyMs: number;
  error: string | null;
}

export interface HealthResponse {
  status: string;
  shardsUp: number;
  totalShards: number;
  shards: Record<string, ShardHealth>;
  timestamp: string;
}

export interface ConfigUpdateResponse {
  config: LabConfig;
  keysMigrated: number;
  note: string;
}

export interface PutKeyRequest {
  key: string;
  value: string;
}

export interface PutKeyResponse {
  stored: boolean;
  replicasWritten: number;
  trace: RingLookupTrace;
}

export interface GetKeyResponse {
  found: boolean;
  trace: RingLookupTrace;
}

export interface ShardSummary {
  id: string;
  label: string;
  host: string;
  port: number;
  color: string;
  up: boolean;
  active: boolean;
  virtualNodeCount: number;
  keyCount: number;
  keySharePercent: number;
  sampleKeys: string[];
}

export interface SampleKeyPosition {
  key: string;
  hashValue: number;
  angleDegrees: number;
  shardId: string;
  virtualNodeLabel: string | null;
}

export interface RingStateResponse {
  config: LabConfig;
  ringSize: number;
  activeNodes: string[];
  inactiveNodes: string[];
  shards: ShardSummary[];
  virtualNodes: VirtualNode[];
  totalKeys: number;
  meanKeysPerShard: number;
  stdDev: number;
  skewRatio: number;
  coefficientOfVariationPercent: number;
  sampleKeyPositions: SampleKeyPosition[];
  lastLookupTrace: RingLookupTrace | null;
  timestamp: string;
}

export interface SeedKeysRequest {
  count?: number;
  prefix?: string;
}

export interface SeedKeysResponse {
  keysRequested: number;
  keysStored: number;
  prefix: string;
  distribution: Record<string, number>;
  durationMs: number;
  stdDev: number;
  skewRatio: number;
}

export interface CompareRebalanceRequest {
  keyCount?: number;
  vnodes?: number;
}

export interface RebalanceScenario {
  label: string;
  transition: string;
  totalKeys: number;
  consistentMoved: number;
  consistentMovePercent: number;
  moduloMoved: number;
  moduloMovePercent: number;
  theoreticalConsistentPercent: number;
  savingsPercentPoints: number;
}

export interface CompareRebalanceResponse {
  keyCount: number;
  vnodes: number;
  includesLiveCounts: boolean;
  addFourthNode: RebalanceScenario;
  removeFourthNode: RebalanceScenario;
  beforeDistribution: Record<string, number>;
  afterAddConsistentDistribution: Record<string, number>;
  afterAddModuloDistribution: Record<string, number>;
  summary: string;
}

export interface VNodeSweepRequest {
  keyCount?: number;
}

export interface VNodeSweepPoint {
  vnodesPerNode: number;
  totalVirtualNodes: number;
  meanKeys: number;
  stdDev: number;
  coefficientOfVariationPercent: number;
  minKeys: number;
  maxKeys: number;
  skewRatio: number;
  distribution: Record<string, number>;
}

export interface VNodeSweepResponse {
  keyCount: number;
  activeShardCount: number;
  shards: string[];
  points: VNodeSweepPoint[];
  summary: string;
}

export interface HotKeyDemoRequest {
  key?: string;
  requests?: number;
  saltBuckets?: number;
}

export interface HotKeyDemoResponse {
  key: string;
  totalRequests: number;
  saltBuckets: number;
  unsaltedDistribution: Record<string, number>;
  saltedDistribution: Record<string, number>;
  unsaltedHotShard: string;
  unsaltedPeakPercent: number;
  saltedPeakPercent: number;
  reductionFactor: number;
}

export interface CommandLogEntry {
  timestamp: string;
  type: string;
  key: string;
  targetShard: string;
  detail: string;
  latencyMs: number;
}

export interface MetricsResponse {
  totalGets: number;
  getHits: number;
  getMisses: number;
  totalPuts: number;
  totalKeysSeeded: number;
  totalMigrations: number;
  totalNodeJoins: number;
  totalNodeLeaves: number;
  totalFlushes: number;
  avgLookupLatencyMs: number;
  hitsByShard: Record<string, number>;
  putsByShard: Record<string, number>;
  recentMigrations: MigrationEvent[];
  recentCommands: CommandLogEntry[];
  timestamp: string;
}

export interface FlushResponse {
  shardsFlushed: number;
  keysDeleted: number;
  durationMs: number;
}

export interface ErrorResponse {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
}
