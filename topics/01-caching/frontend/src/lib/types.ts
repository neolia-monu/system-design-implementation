export type ServiceStatus = "UP" | "DOWN";

export interface HealthResponse {
  status: string;
  postgres: ServiceStatus;
  redis: ServiceStatus;
  timestamp: string;
}

export type CacheStrategy =
  | "CACHE_ASIDE"
  | "READ_THROUGH"
  | "WRITE_THROUGH"
  | "WRITE_BEHIND"
  | "WRITE_AROUND";

export type EvictionPolicy =
  | "allkeys-lru"
  | "allkeys-lfu"
  | "volatile-lru"
  | "volatile-ttl"
  | "allkeys-random"
  | "noeviction";

export interface CacheConfig {
  cacheEnabled: boolean;
  strategy: CacheStrategy;
  ttlSeconds: number;
  simulatedDbLatencyMs: number;
  evictionPolicy: EvictionPolicy;
  maxMemoryMb: number;
  stampedeProtection: boolean;
  nullCachingEnabled: boolean;
  writeBehindDelayMs: number;
}

export type CacheStatus =
  | "HIT"
  | "MISS"
  | "BYPASSED"
  | "NULL_HIT"
  | "WRITE_THROUGH"
  | "WRITE_BEHIND"
  | "WRITE_AROUND"
  | "INVALIDATED"
  | "STAMPEDE_COALESCED";

export interface TraceInfo {
  requestId: string;
  operation: string;
  cacheKey: string | null;
  cacheStatus: CacheStatus;
  strategy: CacheStrategy | string;
  totalLatencyMs: number;
  dbLatencyMs: number;
  redisLatencyMs: number;
  dbQueried: boolean;
  ttlRemainingSeconds: number | null;
  timestamp: string;
  steps: string[];
}

export interface ApiTraceResponse<T> {
  data: T | null;
  trace: TraceInfo;
  httpStatus?: number;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  updatedAt: string;
}

export interface CreateProductInput {
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
}

export interface UpdateProductInput {
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
}

export interface RedisKeyInfo {
  key: string;
  type: string;
  ttlSeconds: number;
  sizeBytes: number;
  valuePreview: string;
  isNullSentinel: boolean;
}

export interface FlushResponse {
  flushedKeys: number;
}

export interface WarmResponse {
  warmedKeys: number;
  latencyMs: number;
}

export interface AppMetrics {
  hits: number;
  misses: number;
  nullHits: number;
  bypasses: number;
  hitRatioPercent: number;
  writes: number;
  evictions: number;
  avgHitLatencyMs: number;
  avgMissLatencyMs: number;
  totalDbQueries: number;
  totalRedisOps: number;
  pendingWriteBehindCount: number;
  dbQueriesSaved: number;
}

export interface RedisMetrics {
  connected: boolean;
  usedMemoryHuman: string;
  usedMemoryBytes: number;
  maxMemoryBytes: number;
  maxMemoryPolicy: string;
  connectedClients: number;
  totalKeys: number;
  keyspaceHits: number;
  keyspaceMisses: number;
  evictedKeys: number;
  expiredKeys: number;
  uptimeSeconds: number;
}

export interface LatencyPoint {
  seq: number;
  timestamp: string;
  operation: string;
  cacheStatus: CacheStatus | string;
  latencyMs: number;
}

export interface CommandLogEntry {
  id: string | number;
  timestamp: string;
  source: "REDIS" | "POSTGRES" | "SYSTEM" | string;
  command: string;
  result: string;
  latencyMs: number;
}

export interface CacheMetricsResponse {
  app: AppMetrics;
  redis: RedisMetrics;
  latencySeries: LatencyPoint[];
  commandLog: CommandLogEntry[];
}

export interface StampedeExperimentResult {
  productId: number;
  concurrency: number;
  stampedeProtectionEnabled: boolean;
  dbQueriesExecuted: number;
  cacheHits: number;
  coalescedRequests: number;
  avgLatencyMs: number;
  maxLatencyMs: number;
  explanation: string;
}

export interface PenetrationExperimentResult {
  missingId: number;
  totalRequests: number;
  nullCachingEnabled: boolean;
  dbQueriesExecuted: number;
  nullCacheHits: number;
  avgLatencyMs: number;
  explanation: string;
}

export interface BenchmarkExperimentResult {
  productId: number;
  iterations: number;
  dbAvgMs: number;
  cacheAvgMs: number;
  speedupFactor: number;
  dbLatenciesMs: number[];
  cacheLatenciesMs: number[];
}
