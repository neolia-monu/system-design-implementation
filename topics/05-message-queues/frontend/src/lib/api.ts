import type {
  BurstRequest,
  BurstResponse,
  ConfigUpdateRequest,
  DlqMessageDto,
  DlqPurgeResponse,
  DlqReplayRequest,
  DlqReplayResponse,
  HealthResponse,
  LabConfig,
  MessageRecordDto,
  MetricsResponse,
  PublishDuplicateRequest,
  PublishRequest,
  QueueStatsResponse,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:8085/api/v1";

export const RABBITMQ_UI_URL = "http://localhost:15672";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.message) detail = body.message;
      else if (body?.error) detail = body.error;
    } catch {
      // Keep HTTP status fallback.
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const mqApi = {
  getHealth: () => request<HealthResponse>("/health"),

  getConfig: () => request<LabConfig>("/config"),

  updateConfig: (body: ConfigUpdateRequest) =>
    request<LabConfig>("/config", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  publishMessage: (body: PublishRequest) =>
    request<MessageRecordDto>("/messages/publish", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  publishDuplicate: (body: PublishDuplicateRequest) =>
    request<MessageRecordDto>("/messages/publish-duplicate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  sendBurst: (body: BurstRequest) =>
    request<BurstResponse>("/experiments/burst", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getMessages: (limit = 50) =>
    request<MessageRecordDto[]>(`/messages?limit=${limit}`),

  getDlq: () => request<DlqMessageDto[]>("/dlq"),

  replayDlq: (body: DlqReplayRequest = { clearPoison: true }) =>
    request<DlqReplayResponse>("/dlq/replay", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  purgeDlq: () =>
    request<DlqPurgeResponse>("/dlq/purge", {
      method: "POST",
    }),

  getQueueStats: () => request<QueueStatsResponse>("/queues/stats"),

  getMetrics: () => request<MetricsResponse>("/metrics"),

  resetMetrics: () =>
    request<MetricsResponse>("/metrics/reset", {
      method: "POST",
    }),
};
