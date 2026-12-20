import type {
  ApiTraceResponse,
  BenchmarkExperimentResult,
  CacheConfig,
  CacheMetricsResponse,
  CreateProductInput,
  FlushResponse,
  HealthResponse,
  PenetrationExperimentResult,
  Product,
  RedisKeyInfo,
  StampedeExperimentResult,
  UpdateProductInput,
  WarmResponse,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";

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

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function requestJson<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : `HTTP ${res.status} on ${path}`;
    throw new ApiError(message, res.status, body);
  }
  return body as T;
}

/**
 * Parses ApiTraceResponse<T> even on non-2xx responses (e.g. GET /products/99999 returning 404 WITH { data: null, trace }).
 */
async function requestTrace<T>(
  path: string,
  init?: RequestInit
): Promise<ApiTraceResponse<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const body = await parseJsonSafe(res);
  if (
    body !== null &&
    typeof body === "object" &&
    "trace" in body &&
    (body as { trace?: unknown }).trace !== null &&
    typeof (body as { trace?: unknown }).trace === "object"
  ) {
    return {
      ...(body as ApiTraceResponse<T>),
      httpStatus: res.status,
    };
  }

  if (!res.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : `HTTP ${res.status} on ${path}`;
    throw new ApiError(message, res.status, body);
  }

  throw new ApiError(`Unexpected response shape from ${path}`, res.status, body);
}

export const api = {
  getHealth: () => requestJson<HealthResponse>("/health"),

  getConfig: () => requestJson<CacheConfig>("/cache/config"),
  updateConfig: (config: CacheConfig) =>
    requestJson<CacheConfig>("/cache/config", {
      method: "PUT",
      body: JSON.stringify(config),
    }),

  getProducts: (bypassCache = false) =>
    requestTrace<Product[]>(
      `/products${bypassCache ? "?bypassCache=true" : ""}`
    ),
  getProduct: (id: number, bypassCache = false) =>
    requestTrace<Product>(
      `/products/${id}${bypassCache ? "?bypassCache=true" : ""}`
    ),
  createProduct: (input: CreateProductInput) =>
    requestTrace<Product>("/products", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateProduct: (id: number, input: UpdateProductInput) =>
    requestTrace<Product>(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteProduct: (id: number) =>
    requestTrace<null | { deleted?: boolean; id?: number }>(`/products/${id}`, {
      method: "DELETE",
    }),

  getCacheKeys: () => requestJson<RedisKeyInfo[]>("/cache/keys"),
  updateKeyTtl: (key: string, ttlSeconds: number) =>
    requestJson<unknown>(`/cache/keys/ttl?key=${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ ttlSeconds }),
    }),
  deleteKey: (key: string) =>
    requestJson<unknown>(`/cache/keys?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
    }),
  flushCache: () =>
    requestJson<FlushResponse>("/cache/flush", { method: "POST" }),
  warmCache: () =>
    requestJson<WarmResponse>("/cache/warm", { method: "POST" }),

  getMetrics: () => requestJson<CacheMetricsResponse>("/cache/metrics"),
  resetMetrics: () =>
    requestJson<unknown>("/cache/metrics/reset", { method: "POST" }),

  runStampede: (productId: number, concurrency: number) =>
    requestJson<StampedeExperimentResult>("/experiments/stampede", {
      method: "POST",
      body: JSON.stringify({ productId, concurrency }),
    }),
  runPenetration: (missingId: number, requests: number) =>
    requestJson<PenetrationExperimentResult>("/experiments/penetration", {
      method: "POST",
      body: JSON.stringify({ missingId, requests }),
    }),
  runBenchmark: (productId: number, iterations: number) =>
    requestJson<BenchmarkExperimentResult>("/experiments/benchmark", {
      method: "POST",
      body: JSON.stringify({ productId, iterations }),
    }),
};
