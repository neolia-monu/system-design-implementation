import type {
  CacheConfig,
  CacheMetricsResponse,
  RedisKeyInfo,
} from "./types";
import { formatMs } from "./format";

export interface TelemetrySnapshot {
  timestamp: string;
  config: CacheConfig;
  metrics: CacheMetricsResponse | null;
  keys: RedisKeyInfo[];
}

export function buildTelemetrySnapshot(
  config: CacheConfig,
  metrics: CacheMetricsResponse | null,
  keys: RedisKeyInfo[]
): TelemetrySnapshot {
  return {
    timestamp: new Date().toISOString(),
    config,
    metrics,
    keys,
  };
}

export function downloadTelemetryJson(snapshot: TelemetrySnapshot): string {
  const stamp = snapshot.timestamp.replace(/[:.]/g, "-");
  const filename = `caching-lab-telemetry-${stamp}.json`;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export function buildMarkdownReport(snapshot: TelemetrySnapshot): string {
  const { timestamp, config, metrics, keys } = snapshot;
  const app = metrics?.app;
  const redis = metrics?.redis;

  const lines: string[] = [
    "# 01-Caching Telemetry Summary",
    "",
    `- **Captured:** ${timestamp}`,
    `- **Cache Enabled:** ${config.cacheEnabled ? "ON" : "OFF (Bypass mode)"}`,
    `- **Strategy:** \`${config.strategy}\``,
    `- **TTL / DB Latency / Write-Behind:** ${config.ttlSeconds}s / ${config.simulatedDbLatencyMs}ms / ${config.writeBehindDelayMs}ms`,
    `- **Eviction / Max Memory:** \`${config.evictionPolicy}\` / ${config.maxMemoryMb} MB`,
    `- **Guards:** Stampede Lock ${config.stampedeProtection ? "ON" : "OFF"} · Null Caching ${config.nullCachingEnabled ? "ON" : "OFF"}`,
    "",
    "## Metrics",
    "",
  ];

  if (app) {
    lines.push(
      `| Metric | Value |`,
      `| :--- | ---: |`,
      `| Hit Ratio | ${app.hitRatioPercent.toFixed(1)}% |`,
      `| Hits / Misses / Null Hits / Bypasses | ${app.hits} / ${app.misses} / ${app.nullHits} / ${app.bypasses} |`,
      `| Avg Hit / Miss Latency | ${formatMs(app.avgHitLatencyMs)} / ${formatMs(app.avgMissLatencyMs)} |`,
      `| DB Queries Executed / Saved | ${app.totalDbQueries} / ${app.dbQueriesSaved} |`,
      `| Writes / Pending Write-Behind | ${app.writes} / ${app.pendingWriteBehindCount} |`,
      `| Total Redis Ops | ${app.totalRedisOps} |`
    );
  } else {
    lines.push("_No application metrics available yet._");
  }

  lines.push("", "## Redis Snapshot", "");
  if (redis) {
    lines.push(
      `- **Status:** ${redis.connected ? "Connected" : "Disconnected"}`,
      `- **Keys Loaded:** ${keys.length} (Redis total: ${redis.totalKeys})`,
      `- **Used Memory:** ${redis.usedMemoryHuman} (\`${redis.maxMemoryPolicy}\`)`,
      `- **Keyspace Hits / Misses:** ${redis.keyspaceHits} / ${redis.keyspaceMisses}`,
      `- **Evicted / Expired:** ${redis.evictedKeys} / ${redis.expiredKeys}`
    );
  } else {
    lines.push(`- **Keys Loaded:** ${keys.length}`);
  }

  if (keys.length > 0) {
    lines.push("", "### Active Keys (Top 10)", "");
    keys.slice(0, 10).forEach((k) => {
      lines.push(
        `- \`${k.key}\` (${k.type}, TTL ${k.ttlSeconds}s, ${k.sizeBytes} B${k.isNullSentinel ? ", NULL sentinel" : ""})`
      );
    });
    if (keys.length > 10) {
      lines.push(`- _...and ${keys.length - 10} more key(s)_`);
    }
  }

  return lines.join("\n");
}
