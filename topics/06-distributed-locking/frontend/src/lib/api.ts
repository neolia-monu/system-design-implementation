import type {
  AcquireLockRequest,
  AcquireLockResponse,
  ContentionExperimentRequest,
  ContentionExperimentResponse,
  GcPauseExperimentRequest,
  GcPauseExperimentResponse,
  HealthResponse,
  LockConfigDto,
  LockStateResponse,
  MetricsResponse,
  NodeHealthStatus,
  NodesResponse,
  QuorumPartitionResponse,
  ReleaseLockRequest,
  ReleaseLockResponse,
  RenewLockRequest,
  RenewLockResponse,
  UpdateConfigRequest,
  WriteResourceRequest,
  WriteResourceResponse,
} from "./types";

const BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8086/api/v1"
).replace(/\/+$/, "");

export function getApiBaseUrl(): string {
  return BASE_URL;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message;
    }
    if (typeof data?.error === "string" && data.error.trim()) {
      return data.error;
    }
    if (typeof data?.reason === "string" && data.reason.trim()) {
      return data.reason;
    }
  } catch {
    // ignore JSON parse errors
  }
  return `HTTP ${res.status} ${res.statusText}`;
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  allowStatuses?: number[]
): Promise<{ data: T; status: number }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok && !(allowStatuses && allowStatuses.includes(res.status))) {
    throw new Error(await parseErrorMessage(res));
  }

  const data = (await res.json()) as T;
  return { data, status: res.status };
}

export const api = {
  async getHealth(): Promise<HealthResponse> {
    return (await requestJson<HealthResponse>("/health")).data;
  },

  async getConfig(): Promise<LockConfigDto> {
    return (await requestJson<LockConfigDto>("/config")).data;
  },

  async updateConfig(req: UpdateConfigRequest): Promise<LockConfigDto> {
    return (
      await requestJson<LockConfigDto>("/config", {
        method: "PUT",
        body: JSON.stringify(req),
      })
    ).data;
  },

  async getNodes(): Promise<NodesResponse> {
    return (await requestJson<NodesResponse>("/nodes")).data;
  },

  async setNodePartitioned(
    index: number,
    partitioned: boolean
  ): Promise<NodeHealthStatus> {
    return (
      await requestJson<NodeHealthStatus>(`/nodes/${index}`, {
        method: "PUT",
        body: JSON.stringify({ partitioned }),
      })
    ).data;
  },

  async acquireLock(
    req: AcquireLockRequest
  ): Promise<{ data: AcquireLockResponse; status: number }> {
    return requestJson<AcquireLockResponse>("/locks/acquire", {
      method: "POST",
      body: JSON.stringify(req),
    });
  },

  async renewLock(
    req: RenewLockRequest
  ): Promise<{ data: RenewLockResponse; status: number }> {
    return requestJson<RenewLockResponse>("/locks/renew", {
      method: "POST",
      body: JSON.stringify(req),
    });
  },

  async releaseLock(
    req: ReleaseLockRequest
  ): Promise<{ data: ReleaseLockResponse; status: number }> {
    return requestJson<ReleaseLockResponse>("/locks/release", {
      method: "POST",
      body: JSON.stringify(req),
    });
  },

  async writeResource(
    req: WriteResourceRequest
  ): Promise<{ data: WriteResourceResponse; status: number }> {
    return requestJson<WriteResourceResponse>(
      "/resources/write",
      {
        method: "POST",
        body: JSON.stringify(req),
      },
      [409]
    );
  },

  async getLockState(): Promise<LockStateResponse> {
    return (await requestJson<LockStateResponse>("/locks/state")).data;
  },

  async getMetrics(): Promise<MetricsResponse> {
    return (await requestJson<MetricsResponse>("/metrics")).data;
  },

  async resetMetrics(): Promise<MetricsResponse> {
    return (
      await requestJson<MetricsResponse>("/metrics/reset", {
        method: "POST",
      })
    ).data;
  },

  async runGcPauseExperiment(
    req: GcPauseExperimentRequest
  ): Promise<GcPauseExperimentResponse> {
    return (
      await requestJson<GcPauseExperimentResponse>(
        "/experiments/gc-pause-split-brain",
        {
          method: "POST",
          body: JSON.stringify(req),
        }
      )
    ).data;
  },

  async runContentionExperiment(
    req: ContentionExperimentRequest
  ): Promise<ContentionExperimentResponse> {
    return (
      await requestJson<ContentionExperimentResponse>(
        "/experiments/contention",
        {
          method: "POST",
          body: JSON.stringify(req),
        }
      )
    ).data;
  },

  async runQuorumPartitionExperiment(
    partitionCount: number
  ): Promise<QuorumPartitionResponse> {
    return (
      await requestJson<QuorumPartitionResponse>(
        "/experiments/quorum-partition",
        {
          method: "POST",
          body: JSON.stringify({ partitionCount }),
        }
      )
    ).data;
  },
};
