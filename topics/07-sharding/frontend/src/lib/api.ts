import type {
  CreateOrderRequest,
  CreateOrderResponse,
  HealthResponse,
  LabConfig,
  LookupResponse,
  MetricsResponse,
  ReplicationLagTestRequest,
  ReplicationLagTestResponse,
  ScatterGatherResponse,
  ShardsOverviewResponse,
  SkewTestRequest,
  SkewTestResponse,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:8087/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const text = await res.text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { message?: string; error?: string };
          message = parsed.message ?? parsed.error ?? text;
        } catch {
          message = text;
        }
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return undefined as T;
}

export const api = {
  getHealth: () => request<HealthResponse>("/health"),
  getConfig: () => request<LabConfig>("/config"),
  updateConfig: (config: LabConfig) =>
    request<LabConfig>("/config", {
      method: "PUT",
      body: JSON.stringify(config),
    }),
  getOverview: () => request<ShardsOverviewResponse>("/shards/overview"),
  resetShards: () =>
    request<void>("/shards/reset", {
      method: "POST",
    }),
  getMetrics: () => request<MetricsResponse>("/metrics"),
  resetMetrics: () =>
    request<void>("/metrics/reset", {
      method: "POST",
    }),
  createOrder: (payload: CreateOrderRequest) =>
    request<CreateOrderResponse>("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  lookupOrder: (params: { orderId: string; userId?: number | null; region?: string }) => {
    const qs = new URLSearchParams({ orderId: params.orderId });
    if (params.userId !== null && params.userId !== undefined && !Number.isNaN(params.userId)) {
      qs.set("userId", String(params.userId));
    }
    if (params.region) {
      qs.set("region", params.region);
    }
    return request<LookupResponse>(`/orders/lookup?${qs.toString()}`);
  },
  scatterGather: (params: { region?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params.region && params.region !== "ALL") {
      qs.set("region", params.region);
    }
    qs.set("limit", String(params.limit ?? 20));
    return request<ScatterGatherResponse>(`/orders/scatter-gather?${qs.toString()}`);
  },
  runSkewTest: (payload: SkewTestRequest) =>
    request<SkewTestResponse>("/experiments/skew-test", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runReplicationLagTest: (payload: ReplicationLagTestRequest) =>
    request<ReplicationLagTestResponse>("/experiments/replication-lag", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
