export type ShardingStrategy = "HASH_MODULO" | "RANGE_BASED" | "GEO_DIRECTORY";

export type SkewPattern = "HOT_USER_RANGE" | "APAC_SPIKE" | "UNIFORM";

export interface LabConfig {
  strategy: ShardingStrategy;
  replicationLagMs: number;
  readFromReplica: boolean;
  readYourWritesEnabled: boolean;
}

export interface HealthResponse {
  status: string;
  shards: Record<string, string>;
  replica: string;
  timestamp: string;
}

export interface OrderRecord {
  orderId: string;
  userId: number;
  region: string;
  amount: number;
  status: string;
  shardSource: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TraceStep {
  stage: string;
  target: string;
  detail: string;
  durationMs: number;
  status: string;
}

export interface QueryLogEntry {
  id: number;
  timestamp: string;
  operation: string;
  targetNode: string;
  sql: string;
  detail: string;
  durationMs: number;
  outcome: string;
}

export interface CreateOrderRequest {
  orderId: string;
  userId: number;
  region: string;
  amount: number;
  status?: string;
}

export interface CreateOrderResponse {
  order: OrderRecord;
  strategy: string;
  targetShard: string;
  routingReason: string;
  replicationQueued: boolean;
  replicationLagMs: number;
  pendingReplicationCount: number;
  latencyMs: number;
  steps: TraceStep[];
}

export interface LookupResponse {
  orderId: string;
  userId: number | null;
  region: string;
  strategy: string;
  expectedPrimaryShard: string;
  servedBy: string;
  readFromReplicaConfigured: boolean;
  readYourWritesSticky: boolean;
  staleReadDetected: boolean;
  latencyMs: number;
  order: OrderRecord | null;
  steps: TraceStep[];
}

export interface ShardQueryBreakdown {
  rowsScanned: number;
  rowsMatched: number;
  latencyMs: number;
  status: string;
}

export interface ScatterGatherResponse {
  regionFilter: string;
  limit: number;
  shardsQueried: number;
  totalRowsScanned: number;
  rowsReturned: number;
  latencyMs: number;
  estimatedTargetedLatencyMs: number;
  slowestShardLatencyMs: number;
  perShard: Record<string, ShardQueryBreakdown>;
  orders: OrderRecord[];
  steps: TraceStep[];
}

export interface ShardStats {
  shardId: string;
  port: number;
  rowCount: number;
  status: string;
  sharePercent: number;
  sampleRows: OrderRecord[];
}

export interface PendingLagItem {
  orderId: string;
  userId: number;
  sourceShard: string;
  enqueuedAt: string;
  applyAt: string;
  remainingMs: number;
}

export interface ShardsOverviewResponse {
  strategy: string;
  totalPrimaryRows: number;
  replicaRowCount: number;
  pendingReplicationCount: number;
  replicaLagItems: PendingLagItem[];
  skewRatio: number;
  stdDev: number;
  skewed: boolean;
  shards: ShardStats[];
  replica: ShardStats;
  recentQueries: QueryLogEntry[];
  timestamp: string;
}

export interface MetricsResponse {
  totalWrites: number;
  totalTargetedReads: number;
  totalScatterGatherReads: number;
  replicaReadsServed: number;
  primaryReadsServed: number;
  ryowStickyRedirects: number;
  staleReadsDetected: number;
  replicationsQueued: number;
  replicationsCompleted: number;
  avgWriteLatencyMs: number;
  avgTargetedReadLatencyMs: number;
  avgScatterGatherLatencyMs: number;
  writesByShard: Record<string, number>;
  readsByNode: Record<string, number>;
  timestamp: string;
}

export interface SkewTestRequest {
  count: number;
  pattern: SkewPattern;
}

export interface StrategyComparison {
  strategy: string;
  counts: Record<string, number>;
  skewRatio: number;
  stdDev: number;
  hottestShard: string;
}

export interface SkewTestResponse {
  activeStrategy: string;
  pattern: string;
  ordersInserted: number;
  activeDistribution: Record<string, number>;
  activeSkewRatio: number;
  activeStdDev: number;
  hotShard: string;
  strategyComparisons: StrategyComparison[];
  durationMs: number;
  summary: string;
}

export interface ReplicationLagTestRequest {
  userId: number;
  region: string;
  amount: number;
  lagMs: number;
}

export interface ImmediateReadResult {
  servedBy: string;
  found: boolean;
  staleReadDetected: boolean;
  latencyMs: number;
}

export interface ReplicationLagTestResponse {
  orderId: string;
  userId: number;
  region: string;
  primaryShard: string;
  lagMs: number;
  readYourWritesEnabled: boolean;
  immediateReadWithoutRyow: ImmediateReadResult;
  immediateReadWithRyow: ImmediateReadResult;
  activeConfigImmediateRead: ImmediateReadResult;
  replicaCaughtUp: boolean;
  catchUpObservedMs: number;
  steps: TraceStep[];
  summary: string;
}

export interface DiagramHighlight {
  mode: "idle" | "write" | "lookup_primary" | "lookup_replica" | "lookup_ryow" | "lookup_stale" | "scatter";
  targetShard?: string;
  label?: string;
  replicationActive?: boolean;
}
