import type {
  FailoverExperimentResponse,
  HealthResponse,
  LabConfig,
  MetricsResponse,
  NodeDto,
  ProxyTraceResponse,
  SkewDemoResponse,
  TrafficBurstResponse,
  UpdateConfigRequest,
  UpdateNodeRequest,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:8083/api/v1";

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
    let message = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { message?: string; error?: string };
      message = data.message || data.error || message;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const api = {
  getHealth: () => request<HealthResponse>("/health"),
  getConfig: () => request<LabConfig>("/config"),
  updateConfig: (body: UpdateConfigRequest) =>
    request<LabConfig>("/config", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  getNodes: () => request<NodeDto[]>("/nodes"),
  updateNode: (id: string, body: UpdateNodeRequest) =>
    request<NodeDto>(`/nodes/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  getMetrics: () => request<MetricsResponse>("/metrics"),
  resetMetrics: () =>
    request<{ status: string }>("/metrics/reset", { method: "POST" }),
  sendProxyRequest: (clientIp: string, path: string) =>
    request<ProxyTraceResponse>("/proxy/request", {
      method: "POST",
      body: JSON.stringify({ clientIp, path }),
    }),
  runTrafficBurst: (payload: {
    count: number;
    concurrency: number;
    clientIpMode: "RANDOM" | "FIXED";
    fixedClientIp?: string;
  }) =>
    request<TrafficBurstResponse>("/experiments/traffic-burst", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runFailover: (payload: {
    downNodeId: string;
    requestCount: number;
    restoreAfter: boolean;
    triggerViaErrorRate: boolean;
  }) =>
    request<FailoverExperimentResponse>("/experiments/failover", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  runSkewDemo: (payload: {
    mode: "WEIGHTED" | "LEAST_CONNECTIONS";
    count: number;
    concurrency: number;
  }) =>
    request<SkewDemoResponse>("/experiments/skew-demo", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
