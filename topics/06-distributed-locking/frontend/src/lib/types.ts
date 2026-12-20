export type LockMode = "SINGLE_NODE" | "REDLOCK_QUORUM";

export interface NodeHealthStatus {
  index: number;
  name: string;
  host: string;
  port: number;
  reachable: boolean;
  partitioned: boolean;
  up: boolean;
  error: string | null;
}

export interface HealthResponse {
  status: string;
  redisNodesUp: number;
  redisNodesTotal: number;
  postgres: string;
  nodes: NodeHealthStatus[];
  timestamp: string;
}

export interface LockConfigDto {
  mode: LockMode;
  defaultLeaseMs: number;
  fencingTokensEnabled: boolean;
  clockDriftAllowanceMs: number;
}

export interface UpdateConfigRequest {
  mode: LockMode;
  defaultLeaseMs: number;
  fencingTokensEnabled: boolean;
  clockDriftAllowanceMs: number;
}

export interface NodePartitionRequest {
  partitioned: boolean;
}

export interface NodesResponse {
  nodes: NodeHealthStatus[];
  availableCount: number;
  quorumRequired: number;
}

export interface AcquireLockRequest {
  resourceKey: string;
  owner: string;
  leaseMs?: number;
}

export interface NodeOperationResult {
  index: number;
  name: string;
  success: boolean;
  partitioned: boolean;
  action: string;
  latencyMs: number;
  detail: string;
}

export interface AcquireLockResponse {
  acquired: boolean;
  mode: LockMode;
  resourceKey: string;
  owner: string;
  lockValue: string;
  fencingToken: number | null;
  leaseMs: number;
  validityMs: number;
  nodesGranted: number;
  quorumRequired: number;
  rolledBack: boolean;
  elapsedMs: number;
  nodeResults: NodeOperationResult[];
  steps: string[];
}

export interface RenewLockRequest {
  resourceKey: string;
  owner: string;
  lockValue: string;
  leaseMs?: number;
}

export interface RenewLockResponse {
  renewed: boolean;
  mode: LockMode;
  resourceKey: string;
  owner: string;
  lockValue: string;
  leaseMs: number;
  nodesRenewed: number;
  quorumRequired: number;
  elapsedMs: number;
  nodeResults: NodeOperationResult[];
  steps: string[];
}

export interface ReleaseLockRequest {
  resourceKey: string;
  owner: string;
  lockValue: string;
}

export interface ReleaseLockResponse {
  released: boolean;
  mode: LockMode;
  resourceKey: string;
  owner: string;
  lockValue: string;
  nodesReleased: number;
  nodesChecked: number;
  elapsedMs: number;
  nodeResults: NodeOperationResult[];
  steps: string[];
}

export interface WriteResourceRequest {
  resourceKey: string;
  owner: string;
  fencingToken: number;
  value: string;
}

export interface WriteResourceResponse {
  accepted: boolean;
  fencingEnabled: boolean;
  staleToken: boolean;
  resourceKey: string;
  owner: string;
  submittedToken: number;
  previousToken: number;
  currentToken: number;
  currentValue: string | null;
  currentOwner: string | null;
  reason: string;
  steps: string[];
  timestamp: string;
}

export interface RedisLockEntry {
  key: string;
  value: string;
  pttlMs: number;
}

export interface RedisNodeLocks {
  index: number;
  name: string;
  reachable: boolean;
  partitioned: boolean;
  locks: RedisLockEntry[];
  error: string | null;
}

export interface ProtectedResourceDto {
  resourceKey: string;
  value: string;
  lastOwner: string;
  lastFencingToken: number;
  updatedAt: string;
}

export interface WriteHistoryDto {
  id: number;
  resourceKey: string;
  owner: string;
  fencingToken: number;
  attemptedValue: string;
  previousToken: number;
  accepted: boolean;
  fencingEnabled: boolean;
  reason: string;
  createdAt: string;
}

export interface LockStateResponse {
  nodes: RedisNodeLocks[];
  resources: ProtectedResourceDto[];
  writeHistory: WriteHistoryDto[];
  nextFencingToken: number;
  activeLockKeyCount: number;
  timestamp: string;
}

export interface GcPauseExperimentRequest {
  resourceKey?: string;
  leaseMs?: number;
}

export interface TimelineEvent {
  atMs: number;
  actor: string;
  phase: string;
  status: string;
  detail: string;
}

export interface GcPauseExperimentResponse {
  resourceKey: string;
  leaseMs: number;
  pauseDurationMs: number;
  fencingTokensEnabled: boolean;
  dataCorrupted: boolean;
  staleWriteBlocked: boolean;
  workerAToken: number;
  workerBToken: number;
  workerAValue: string;
  workerBValue: string;
  finalDbValue: string | null;
  finalDbOwner: string | null;
  finalDbToken: number;
  verdict: string;
  timeline: TimelineEvent[];
}

export interface ContentionExperimentRequest {
  resourceKey?: string;
  workers?: number;
}

export interface ContentionWorkerResult {
  worker: string;
  acquired: boolean;
  fencingToken: number | null;
  nodesGranted: number;
  elapsedMs: number;
  detail: string;
}

export interface ContentionExperimentResponse {
  resourceKey: string;
  mode: LockMode;
  totalWorkers: number;
  winnersCount: number;
  failedCount: number;
  winner: string | null;
  winnerToken: number | null;
  totalElapsedMs: number;
  results: ContentionWorkerResult[];
}

export interface QuorumPartitionRequest {
  partitionCount: number;
}

export interface QuorumPartitionResponse {
  partitionCount: number;
  nodesAvailable: number;
  quorumRequired: number;
  acquireSucceeded: boolean;
  rolledBack: boolean;
  nodesGranted: number;
  verdict: string;
  nodeResults: NodeOperationResult[];
  steps: string[];
  originalPartitionStateRestored: boolean;
}

export interface EventLogEntry {
  timestamp: string;
  category: string;
  status: string;
  summary: string;
  detail: string;
}

export interface MetricsResponse {
  acquireAttempts: number;
  acquireSuccesses: number;
  acquireFailures: number;
  rollbacks: number;
  renewAttempts: number;
  renewSuccesses: number;
  releaseAttempts: number;
  releaseSuccesses: number;
  writeAttempts: number;
  writeAccepted: number;
  staleWritesBlocked: number;
  staleWritesCorrupted: number;
  currentFencingToken: number;
  activeLeases: number;
  redisNodesUp: number;
  redisNodesAvailable: number;
  recentEvents: EventLogEntry[];
}

export type TraceKind = "ACQUIRE" | "RENEW" | "RELEASE" | "WRITE";

export interface OperationTrace {
  id: string;
  kind: TraceKind;
  actor: string;
  httpStatus: number;
  ok: boolean;
  timestamp: string;
  summary: string;
  elapsedMs?: number;
  nodeResults?: NodeOperationResult[];
  steps: string[];
  fencingToken?: number | null;
  staleToken?: boolean;
  fencingEnabled?: boolean;
  rolledBack?: boolean;
}

export interface WorkerSession {
  owner: "worker-A" | "worker-B";
  lockValue: string | null;
  fencingToken: number | null;
  resourceKey: string | null;
  leaseMs: number | null;
  acquiredAt: number | null;
  writeValue: string;
  manualToken: string;
}
