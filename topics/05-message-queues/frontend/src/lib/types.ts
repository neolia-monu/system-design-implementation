export type RoutingMode = "COMPETING_CONSUMERS" | "PUB_SUB_FANOUT";

export type MessageStatus =
  | "QUEUED"
  | "PROCESSING"
  | "PROCESSED"
  | "RETRYING"
  | "DEAD_LETTERED"
  | "DEDUPLICATED"
  | "REPLAYED";

export interface LabConfig {
  routingMode: RoutingMode;
  consumersPaused: boolean;
  maxRetries: number;
  retryBackoffMs: number;
  consumerProcessingMs: number;
  failureRatePercent: number;
  idempotencyEnabled: boolean;
}

export interface ConfigUpdateRequest {
  routingMode?: RoutingMode;
  consumersPaused?: boolean;
  maxRetries?: number;
  retryBackoffMs?: number;
  consumerProcessingMs?: number;
  failureRatePercent?: number;
  idempotencyEnabled?: boolean;
}

export interface PublishRequest {
  orderId?: string;
  payload?: string;
  idempotencyKey?: string;
  poison?: boolean;
}

export interface PublishDuplicateRequest {
  messageId: string;
}

export interface BurstRequest {
  count: number;
  poisonCount: number;
}

export interface DlqReplayRequest {
  clearPoison?: boolean;
}

export interface HealthResponse {
  status: string;
  rabbitmq: string;
  postgres: string;
  timestamp: string;
}

export interface MessageRecordDto {
  id: string;
  orderId: string;
  idempotencyKey: string;
  routingMode: RoutingMode;
  exchangeName: string;
  routingKey: string;
  queueName: string;
  consumerName: string | null;
  payload: string;
  poison: boolean;
  status: MessageStatus;
  attemptCount: number;
  maxRetries: number;
  lastError: string | null;
  processingMs: number | null;
  replayed: boolean;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
}

export interface FanoutDeliveryDto {
  id: string;
  messageId: string;
  orderId: string;
  queueName: string;
  consumerName: string;
  payload: string;
  createdAt: string;
}

export interface DlqMessageDto {
  messageId: string;
  orderId: string;
  idempotencyKey: string;
  payload: string;
  poison: boolean;
  attemptCount: number;
  maxRetries: number;
  lastError: string | null;
  reason: string;
  publishedAt: string;
  rawJson: string;
}

export interface QueueDepthDto {
  queueName: string;
  messageCount: number;
  consumerCount: number;
  role: string;
}

export interface QueueStatsResponse {
  ordersQueueDepth: number;
  auditQueueDepth: number;
  analyticsQueueDepth: number;
  dlqDepth: number;
  queues: QueueDepthDto[];
  consumersPaused: boolean;
  brokerReachable: boolean;
  timestamp: string;
}

export interface DlqReplayResponse {
  replayedCount: number;
  clearPoison: boolean;
  orderIds: string[];
}

export interface DlqPurgeResponse {
  purgedCount: number;
  timestamp: string;
}

export interface BurstResponse {
  totalPublished: number;
  poisonCount: number;
  routingMode: RoutingMode;
  consumersPaused: boolean;
  messageIds: string[];
}

export interface MetricsResponse {
  published: number;
  processed: number;
  retried: number;
  deadLettered: number;
  deduplicated: number;
  replayed: number;
  duplicateProcessed: number;
  fanoutAuditProcessed: number;
  fanoutAnalyticsProcessed: number;
  avgProcessingMs: number;
  consumerBreakdown: Record<string, number>;
  totalIdempotencyKeys: number;
  timestamp: string;
}

export interface EventLogEntry {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  tag: string;
  message: string;
}
