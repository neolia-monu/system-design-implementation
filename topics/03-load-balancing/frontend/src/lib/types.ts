export type LoadBalancingAlgorithm =
  | "ROUND_ROBIN"
  | "WEIGHTED_ROUND_ROBIN"
  | "LEAST_CONNECTIONS"
  | "IP_HASH"
  | "SPRING_CLOUD_LB";

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface HealthResponse {
  status: string;
  redis: string;
  healthyNodes: number;
  totalNodes: number;
  timestamp: string;
}

export interface LabConfig {
  algorithm: LoadBalancingAlgorithm;
  activeHealthChecks: boolean;
  healthCheckIntervalMs: number;
  circuitBreakerEnabled: boolean;
  stickySessionsEnabled: boolean;
}

export interface UpdateConfigRequest {
  algorithm?: LoadBalancingAlgorithm;
  activeHealthChecks?: boolean;
  healthCheckIntervalMs?: number;
  circuitBreakerEnabled?: boolean;
  stickySessionsEnabled?: boolean;
}

export interface NodeDto {
  id: string;
  name: string;
  host: string;
  port: number;
  zone: string;
  baseUrl: string;
  weight: number;
  simulatedDown: boolean;
  artificialDelayMs: number;
  errorRatePercent: number;
  containerUp: boolean;
  healthy: boolean;
  circuitState: CircuitState;
  activeConnections: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  lastHealthCheckAt: string | null;
  lastHealthLatencyMs: number | null;
  lastHealthError: string | null;
}

export interface UpdateNodeRequest {
  weight?: number;
  simulatedDown?: boolean;
  artificialDelayMs?: number;
  errorRatePercent?: number;
  resetCircuitBreaker?: boolean;
}

export interface TraceStep {
  stage: string;
  status: string;
  detail: string;
  durationMs: number;
}

export interface ProxyTraceResponse {
  requestId: string;
  selectedNode: string;
  algorithm: LoadBalancingAlgorithm;
  clientIp: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  circuitState: CircuitState;
  retries: number;
  stickyHit: boolean;
  fallbackUsed: boolean;
  errorMessage: string | null;
  upstreamBody: Record<string, unknown>;
  steps: TraceStep[];
  timestamp: string;
}

export interface TrafficBurstResponse {
  algorithm: LoadBalancingAlgorithm;
  clientIpMode: "RANDOM" | "FIXED";
  fixedClientIp: string;
  totalRequests: number;
  succeeded: number;
  failed: number;
  totalRetries: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  elapsedMs: number;
  distribution: Record<string, number>;
  distributionPercent: Record<string, number>;
  timeline: {
    index: number;
    nodeId: string;
    clientIp: string;
    statusCode: number;
    latencyMs: number;
    retries: number;
    stickyHit: boolean;
  }[];
}

export interface FailoverExperimentResponse {
  downNodeId: string;
  requestCount: number;
  restoredAfter: boolean;
  circuitBreakerTripped: boolean;
  circuitStateBefore: CircuitState;
  circuitStateDuring: CircuitState;
  circuitStateAfter: CircuitState;
  beforeDistribution: Record<string, number>;
  duringDistribution: Record<string, number>;
  failedDuring: number;
  failoverRetries: number;
  avgLatencyBeforeMs: number;
  avgLatencyDuringMs: number;
  summary: string;
  events: {
    index: number;
    selectedNode: string;
    statusCode: number;
    latencyMs: number;
    retries: number;
    circuitState: CircuitState;
    fallbackUsed: boolean;
  }[];
}

export interface SkewDemoResponse {
  mode: "WEIGHTED" | "LEAST_CONNECTIONS";
  algorithm: LoadBalancingAlgorithm;
  totalRequests: number;
  distribution: Record<string, number>;
  distributionPercent: Record<string, number>;
  nodeWeights: Record<string, number>;
  nodeDelaysMs: Record<string, number>;
  avgLatencyMs: number;
  p95LatencyMs: number;
  explanation: string;
}

export interface LogEventDto {
  id: string;
  type: string;
  level: string;
  nodeId: string | null;
  message: string;
  latencyMs: number | null;
  statusCode: number | null;
  timestamp: string;
}

export interface MetricsResponse {
  algorithm: LoadBalancingAlgorithm;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  totalRetries: number;
  stickyHits: number;
  errorRatePercent: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  openCircuitCount: number;
  healthyNodeCount: number;
  totalNodeCount: number;
  distribution: Record<string, number>;
  nodes: NodeDto[];
  recentLogs: LogEventDto[];
}
