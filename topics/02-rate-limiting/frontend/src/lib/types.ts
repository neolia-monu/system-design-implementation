export type Algorithm =
  | "TOKEN_BUCKET"
  | "LEAKY_BUCKET"
  | "FIXED_WINDOW"
  | "SLIDING_WINDOW_LOG"
  | "SLIDING_WINDOW_COUNTER";

export type KeyStrategy = "CLIENT_ID" | "API_KEY" | "IP_ADDRESS";

export interface HealthResponse {
  status: string;
  service: string;
  redis: string;
  limiterEnabled: boolean;
  algorithm: Algorithm;
  failOpen: boolean;
  timestamp: string;
}

export interface RateLimitConfig {
  enabled: boolean;
  algorithm: Algorithm;
  capacity: number;
  windowSeconds: number;
  refillRatePerSecond: number;
  keyStrategy: KeyStrategy;
  failOpen: boolean;
}

export interface SendRequestPayload {
  clientId?: string;
  apiKey?: string;
  ipAddress?: string;
  cost?: number;
}

export interface TraceStep {
  stage: string;
  detail: string;
  status: string;
  durationMs: number;
}

export interface RateLimitDecisionResponse {
  allowed: boolean;
  algorithm: Algorithm;
  rateLimitKey: string;
  remaining: number;
  limit: number;
  retryAfterMs: number;
  resetEpochSeconds: number;
  bucketState: Record<string, unknown>;
  latencyMs: number;
  bypassed: boolean;
  cost: number;
  statusCode: number;
  headers: Record<string, string>;
  steps: TraceStep[];
  timestamp: string;
}

export interface BurstItem {
  index: number;
  allowed: boolean;
  bypassed: boolean;
  statusCode: number;
  remaining: number;
  retryAfterMs: number;
  latencyMs: number;
}

export interface BurstResponse {
  algorithm: Algorithm;
  rateLimitKey: string;
  total: number;
  allowed: number;
  rejected: number;
  bypassed: number;
  rejectionRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  results: BurstItem[];
}

export interface BoundaryPoint {
  index: number;
  phase: string;
  offsetFromBoundaryMs: number;
  allowed: boolean;
  remaining: number;
}

export interface BoundaryAlgorithmResult {
  algorithm: Algorithm;
  displayName: string;
  limit: number;
  totalSent: number;
  preBoundaryAllowed: number;
  postBoundaryAllowed: number;
  totalAllowed: number;
  totalRejected: number;
  spikeMultiplier: number;
  vulnerable: boolean;
  timeline: BoundaryPoint[];
}

export interface BoundaryAttackResponse {
  limit: number;
  windowSeconds: number;
  boundaryEpochMs: number;
  totalRequestsSent: number;
  summary: string;
  results: BoundaryAlgorithmResult[];
}

export interface CompareAlgorithmResult {
  algorithm: Algorithm;
  displayName: string;
  redisDataType: string;
  timeComplexity: string;
  spaceComplexity: string;
  boundarySafe: boolean;
  burstHandling: string;
  allowed: number;
  rejected: number;
  allowanceRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  outcomeTimeline: boolean[];
}

export interface CompareResponse {
  burstCount: number;
  limit: number;
  windowSeconds: number;
  refillRatePerSecond: number;
  results: CompareAlgorithmResult[];
}

export interface RedisKeyInfo {
  key: string;
  type: string;
  ttlSeconds: number;
  size: number;
  valuePreview: string;
}

export interface RedisKeysResponse {
  keyCount: number;
  usedMemoryHuman: string;
  usedMemoryBytes: number;
  keys: RedisKeyInfo[];
}

export interface LuaScriptMetadata {
  algorithm: Algorithm;
  displayName: string;
  fileName: string;
  redisDataType: string;
  timeComplexity: string;
  spaceComplexity: string;
  sha1: string;
  keyPattern: string;
  description: string;
  pros: string;
  cons: string;
  boundarySafe: boolean;
  burstHandling: string;
  source: string;
}

export interface AlgorithmStat {
  allowed: number;
  rejected: number;
  bypassed: number;
  avgLatencyMs: number;
}

export interface LatencyPoint {
  seq: number;
  timestamp: string;
  algorithm: Algorithm;
  latencyMs: number;
  allowed: boolean;
  bypassed: boolean;
}

export interface CommandLogEntry {
  seq: number;
  timestamp: string;
  command: string;
  key: string;
  result: string;
  durationMs: number;
}

export interface TimelineBucket {
  label: string;
  allowed: number;
  rejected: number;
  bypassed: number;
}

export interface MetricsResponse {
  totalRequests: number;
  allowed: number;
  rejected: number;
  bypassed: number;
  rejectionRate: number;
  avgLatencyMs: number;
  perAlgorithmStats: Record<Algorithm, AlgorithmStat>;
  latencySeries: LatencyPoint[];
  commandLog: CommandLogEntry[];
  timeline: TimelineBucket[];
}

export interface HttpSendResult {
  httpStatus: number;
  httpHeaders: Record<string, string>;
  body: RateLimitDecisionResponse;
}

export type LabTab = "playground" | "inspector" | "labs" | "learn";
