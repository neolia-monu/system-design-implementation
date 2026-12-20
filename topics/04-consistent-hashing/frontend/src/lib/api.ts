import type {
  CompareRebalanceRequest,
  CompareRebalanceResponse,
  ConfigUpdateResponse,
  FlushResponse,
  GetKeyResponse,
  HealthResponse,
  HotKeyDemoRequest,
  HotKeyDemoResponse,
  LabConfig,
  MetricsResponse,
  NodeActionResult,
  PutKeyRequest,
  PutKeyResponse,
  RingStateResponse,
  SeedKeysRequest,
  SeedKeysResponse,
  VNodeSweepRequest,
  VNodeSweepResponse,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8084/api/v1";

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const text = await res.text();
  const data = text ? safeJsonParse(text) : undefined;

  if (!res.ok) {
    const msg =
      (data as { message?: string; error?: string } | undefined)?.message ||
      (data as { error?: string } | undefined)?.error ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export const api = {
  health: () => request<HealthResponse>("/health"),

  getConfig: () => request<LabConfig>("/config"),

  updateConfig: (config: LabConfig) =>
    request<ConfigUpdateResponse>("/config", {
      method: "PUT",
      body: JSON.stringify(config),
    }),

  getRingState: () => request<RingStateResponse>("/ring/state"),

  putKey: (body: PutKeyRequest) =>
    request<PutKeyResponse>("/keys", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getKey: async (key: string): Promise<GetKeyResponse> => {
    const res = await fetch(`${API_BASE}/keys/${encodeURIComponent(key)}`, {
      cache: "no-store",
    });
    const text = await res.text();
    const data = text ? (safeJsonParse(text) as GetKeyResponse) : undefined;
    if (res.status === 404 && data && typeof data === "object" && "trace" in data) {
      return data;
    }
    if (!res.ok) {
      const errMsg =
        (data as unknown as { message?: string; error?: string } | undefined)?.message ||
        `GET key failed (${res.status})`;
      throw new ApiError(errMsg, res.status, data);
    }
    return data as GetKeyResponse;
  },

  joinNode: (nodeId: string) =>
    request<NodeActionResult>(`/ring/nodes/${encodeURIComponent(nodeId)}/join`, {
      method: "POST",
    }),

  leaveNode: (nodeId: string) =>
    request<NodeActionResult>(`/ring/nodes/${encodeURIComponent(nodeId)}/leave`, {
      method: "POST",
    }),

  seedKeys: (body: SeedKeysRequest) =>
    request<SeedKeysResponse>("/experiments/seed-keys", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  compareRebalance: (body: CompareRebalanceRequest) =>
    request<CompareRebalanceResponse>("/experiments/compare-rebalance", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  vnodeSweep: (body: VNodeSweepRequest) =>
    request<VNodeSweepResponse>("/experiments/vnode-sweep", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  hotKeyDemo: (body: HotKeyDemoRequest) =>
    request<HotKeyDemoResponse>("/experiments/hot-key", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  flushKeys: () =>
    request<FlushResponse>("/keys/flush", {
      method: "POST",
    }),

  getMetrics: () => request<MetricsResponse>("/metrics"),

  resetMetrics: () =>
    request<MetricsResponse>("/metrics/reset", {
      method: "POST",
    }),
};

export const SHARD_FALLBACK_COLORS: Record<string, string> = {
  "shard-1": "#38bdf8",
  "shard-2": "#10b981",
  "shard-3": "#f59e0b",
  "shard-4": "#a855f7",
};

export function shardColor(id: string, color?: string): string {
  return color || SHARD_FALLBACK_COLORS[id] || "#64748b";
}

export function formatHash(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `0x${(value >>> 0).toString(16).padStart(8, "0")}`;
}
