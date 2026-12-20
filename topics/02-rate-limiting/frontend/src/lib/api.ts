import type {
  BoundaryAttackResponse,
  BurstResponse,
  CompareResponse,
  HealthResponse,
  HttpSendResult,
  LuaScriptMetadata,
  MetricsResponse,
  RateLimitConfig,
  RateLimitDecisionResponse,
  RedisKeysResponse,
  SendRequestPayload,
} from "./types";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8082/api/v1"
).replace(/\/+$/, "");

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export const api = {
  baseUrl: API_BASE,

  getHealth: () => requestJson<HealthResponse>("/health"),

  getConfig: () => requestJson<RateLimitConfig>("/config"),

  updateConfig: (config: RateLimitConfig) =>
    requestJson<RateLimitConfig>("/config", {
      method: "PUT",
      body: JSON.stringify(config),
    }),

  async sendRequest(payload: SendRequestPayload): Promise<HttpSendResult> {
    const res = await fetch(`${API_BASE}/requests/send`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const httpHeaders: Record<string, string> = {};
    for (const name of [
      "X-RateLimit-Limit",
      "X-RateLimit-Remaining",
      "X-RateLimit-Reset",
      "Retry-After",
    ]) {
      const val = res.headers.get(name);
      if (val !== null) {
        httpHeaders[name] = val;
      }
    }

    if (res.status !== 200 && res.status !== 429) {
      const text = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
    }

    const body = (await res.json()) as RateLimitDecisionResponse;
    return { httpStatus: res.status, httpHeaders, body };
  },

  runBurst: (count: number, clientId: string) =>
    requestJson<BurstResponse>("/experiments/burst", {
      method: "POST",
      body: JSON.stringify({ count, clientId }),
    }),

  runBoundaryAttack: (limit: number, windowSeconds: number) =>
    requestJson<BoundaryAttackResponse>("/experiments/boundary-attack", {
      method: "POST",
      body: JSON.stringify({ limit, windowSeconds }),
    }),

  runCompare: (burstCount: number, limit: number, windowSeconds: number) =>
    requestJson<CompareResponse>("/experiments/compare", {
      method: "POST",
      body: JSON.stringify({ burstCount, limit, windowSeconds }),
    }),

  getRedisKeys: () => requestJson<RedisKeysResponse>("/redis/keys"),

  getLuaScripts: () => requestJson<LuaScriptMetadata[]>("/redis/scripts"),

  flushRedis: () =>
    requestJson<{ flushed: boolean; deletedKeys: number }>("/redis/flush", {
      method: "POST",
    }),

  getMetrics: () => requestJson<MetricsResponse>("/metrics"),

  resetMetrics: () =>
    requestJson<{ reset: boolean }>("/metrics/reset", { method: "POST" }),
};
