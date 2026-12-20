"use client";

import type { CacheConfig, TraceInfo } from "@/lib/types";
import { getStatusStyle } from "@/lib/constants";
import { formatMs } from "@/lib/format";

interface ArchitectureDiagramProps {
  config: CacheConfig;
  lastTrace: TraceInfo | null;
}

export function ArchitectureDiagram({
  config,
  lastTrace,
}: ArchitectureDiagramProps) {
  const status = lastTrace?.cacheStatus ?? null;
  const statusStyle = status ? getStatusStyle(status) : null;
  const cacheOn = config.cacheEnabled;

  // Determine which edges are active from the latest trace (or strategy defaults)
  const hitRedis =
    status === "HIT" ||
    status === "NULL_HIT" ||
    status === "STAMPEDE_COALESCED";
  const bypassed = status === "BYPASSED" || !cacheOn;
  const writeThrough =
    status === "WRITE_THROUGH" || (!status && config.strategy === "WRITE_THROUGH");
  const writeBehind =
    status === "WRITE_BEHIND" || (!status && config.strategy === "WRITE_BEHIND");
  const writeAround =
    status === "WRITE_AROUND" || (!status && config.strategy === "WRITE_AROUND");
  const readMiss = status === "MISS";
  const invalidated = status === "INVALIDATED";

  const appToRedisActive = !bypassed && (hitRedis || readMiss || writeThrough || writeBehind || invalidated || !status);
  const appToDbActive =
    bypassed || readMiss || writeThrough || writeAround || (lastTrace?.dbQueried ?? false);
  const redisToDbAsync = writeBehind;

  const clientColor = statusStyle?.hex ?? "#38bdf8";
  const appToRedisColor = hitRedis
    ? statusStyle?.hex ?? "#10b981"
    : invalidated
      ? "#fb923c"
      : writeBehind
        ? "#22d3ee"
        : writeThrough
          ? "#38bdf8"
          : readMiss
            ? "#f59e0b"
            : bypassed
              ? "#475569"
              : "#38bdf8";

  const appToDbColor = bypassed
    ? "#f43f5e"
    : readMiss
      ? "#f59e0b"
      : writeThrough
        ? "#38bdf8"
        : writeAround
          ? "#818cf8"
          : hitRedis
            ? "#334155"
            : "#64748b";

  const caption = (() => {
    if (!lastTrace) {
      return `Ready · Strategy: ${config.strategy} (${cacheOn ? "Cache ON" : "Cache OFF"})`;
    }
    switch (lastTrace.cacheStatus) {
      case "HIT":
        return `Served directly from Redis in ${formatMs(lastTrace.redisLatencyMs)} · PostgreSQL skipped`;
      case "NULL_HIT":
        return `Null sentinel hit in Redis · Blocked penetration query to PostgreSQL`;
      case "STAMPEDE_COALESCED":
        return `Coalesced behind mutex lock · Reused fresh Redis value`;
      case "MISS":
        return `Redis miss → Queried PostgreSQL (${formatMs(lastTrace.dbLatencyMs)}) → Populated cache`;
      case "BYPASSED":
        return `Cache bypassed → Direct PostgreSQL query (${formatMs(lastTrace.dbLatencyMs)})`;
      case "WRITE_THROUGH":
        return `Synchronous dual write to PostgreSQL + Redis`;
      case "WRITE_BEHIND":
        return `Wrote to Redis immediately → Queued async flush to PostgreSQL (${config.writeBehindDelayMs}ms)`;
      case "WRITE_AROUND":
        return `Wrote straight to PostgreSQL → Invalidated stale cache key`;
      case "INVALIDATED":
        return `Deleted from PostgreSQL & invalidated Redis key`;
      default:
        return `${lastTrace.operation} · ${lastTrace.cacheStatus}`;
    }
  })();

  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-950/70 p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Live Request Flow
          </span>
          <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
            {config.strategy}
          </span>
        </div>
        {lastTrace && statusStyle ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
            {statusStyle.label} · {formatMs(lastTrace.totalLatencyMs)}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-slate-500">
            Trigger a request to animate trace
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 680 185"
        className="w-full h-auto select-none"
        role="img"
        aria-label="Caching architecture flow diagram from Client through Spring Boot to Redis and PostgreSQL"
      >
        <defs>
          <marker
            id="arrow-sky"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={clientColor} />
          </marker>
          <marker
            id="arrow-redis"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={appToRedisColor} />
          </marker>
          <marker
            id="arrow-db"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill={appToDbColor} />
          </marker>
          <marker
            id="arrow-async"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
          </marker>
          <filter id="glow-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle grid dots background */}
        <pattern
          id="diag-grid"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="0.8" fill="#1e293b" />
        </pattern>
        <rect x="0" y="0" width="680" height="185" rx="8" fill="url(#diag-grid)" />

        {/* EDGE 1: Client -> Spring Boot */}
        <line
          x1="126"
          y1="92"
          x2="218"
          y2="92"
          stroke={clientColor}
          strokeWidth={lastTrace ? 2.5 : 1.75}
          strokeDasharray={lastTrace ? "6 4" : undefined}
          className={lastTrace ? "animate-flow-dash" : undefined}
          markerEnd="url(#arrow-sky)"
          filter={lastTrace ? "url(#glow-soft)" : undefined}
        />
        <text
          x="172"
          y="80"
          textAnchor="middle"
          className="fill-slate-400 font-mono text-[9px]"
        >
          {lastTrace ? lastTrace.operation : "HTTP / REST"}
        </text>

        {/* EDGE 2: Spring Boot -> Redis (upper branch) */}
        <path
          d="M 358 76 C 405 76, 415 44, 474 44"
          fill="none"
          stroke={appToRedisColor}
          strokeWidth={appToRedisActive ? 2.5 : 1.4}
          strokeDasharray={appToRedisActive ? "6 4" : "3 4"}
          opacity={bypassed ? 0.3 : 1}
          className={appToRedisActive && !bypassed ? "animate-flow-dash" : undefined}
          markerEnd="url(#arrow-redis)"
        />
        <text
          x="418"
          y="36"
          textAnchor="middle"
          className="font-mono text-[9px]"
          fill={bypassed ? "#64748b" : appToRedisColor}
        >
          {bypassed
            ? "skipped"
            : hitRedis
              ? `GET ${formatMs(lastTrace?.redisLatencyMs)}`
              : invalidated
                ? "DEL key"
                : writeBehind
                  ? "SET (fast)"
                  : writeThrough
                    ? "SET (sync)"
                    : readMiss
                      ? "MISS → SET"
                      : "GET / SET"}
        </text>

        {/* EDGE 3: Spring Boot -> PostgreSQL (lower branch) */}
        <path
          d="M 358 108 C 405 108, 415 142, 474 142"
          fill="none"
          stroke={appToDbColor}
          strokeWidth={appToDbActive ? 2.5 : 1.4}
          strokeDasharray={appToDbActive ? "6 4" : "3 4"}
          opacity={hitRedis && !appToDbActive ? 0.25 : 1}
          className={appToDbActive ? "animate-flow-dash" : undefined}
          markerEnd="url(#arrow-db)"
        />
        <text
          x="416"
          y="156"
          textAnchor="middle"
          className="font-mono text-[9px]"
          fill={hitRedis && !appToDbActive ? "#475569" : appToDbColor}
        >
          {bypassed
            ? `BYPASS ${lastTrace ? formatMs(lastTrace.dbLatencyMs) : ""}`
            : readMiss
              ? `SELECT ${formatMs(lastTrace?.dbLatencyMs)}`
              : writeThrough
                ? "UPDATE (sync)"
                : writeAround
                  ? "UPDATE only"
                  : hitRedis
                    ? "avoided ✓"
                    : "SQL"}
        </text>

        {/* EDGE 4: Async Write-Behind Redis -> PostgreSQL */}
        {redisToDbAsync ? (
          <g>
            <line
              x1="565"
              y1="72"
              x2="565"
              y2="112"
              stroke="#22d3ee"
              strokeWidth="2.2"
              strokeDasharray="4 4"
              className="animate-flow-dash-slow"
              markerEnd="url(#arrow-async)"
            />
            <rect
              x="573"
              y="81"
              width="95"
              height="20"
              rx="4"
              fill="#082f49"
              stroke="#0891b2"
              strokeWidth="1"
            />
            <text
              x="620"
              y="94"
              textAnchor="middle"
              className="fill-cyan-300 font-mono text-[8.5px]"
            >
              async {config.writeBehindDelayMs}ms
            </text>
          </g>
        ) : null}

        {/* NODE 1: Client */}
        <g transform="translate(18, 62)">
          <rect
            width="108"
            height="60"
            rx="10"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1.5"
          />
          <text
            x="54"
            y="26"
            textAnchor="middle"
            className="fill-slate-100 text-[11px] font-semibold"
          >
            Client
          </text>
          <text
            x="54"
            y="43"
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[9px]"
          >
            Browser / UI
          </text>
        </g>

        {/* NODE 2: Spring Boot API */}
        <g transform="translate(220, 56)">
          <rect
            width="138"
            height="72"
            rx="10"
            fill="#0f172a"
            stroke={statusStyle?.hex ?? "#38bdf8"}
            strokeWidth="1.75"
          />
          <text
            x="69"
            y="28"
            textAnchor="middle"
            className="fill-slate-100 text-[11.5px] font-semibold"
          >
            Spring Boot API
          </text>
          <text
            x="69"
            y="44"
            textAnchor="middle"
            className="fill-sky-400 font-mono text-[9px]"
          >
            {config.strategy}
          </text>
          <text
            x="69"
            y="59"
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[8.5px]"
          >
            {config.stampedeProtection ? "Mutex ON" : "Mutex OFF"} ·{" "}
            {config.nullCachingEnabled ? "NullGuard ON" : "NullGuard OFF"}
          </text>
        </g>

        {/* NODE 3: Redis Cache */}
        <g transform="translate(476, 16)" opacity={bypassed ? 0.45 : 1}>
          <rect
            width="150"
            height="56"
            rx="10"
            fill="#0f172a"
            stroke={
              hitRedis
                ? statusStyle?.hex ?? "#10b981"
                : writeBehind
                  ? "#22d3ee"
                  : writeThrough
                    ? "#38bdf8"
                    : invalidated
                      ? "#fb923c"
                      : bypassed
                        ? "#475569"
                        : "#334155"
            }
            strokeWidth={hitRedis || writeBehind ? "2" : "1.5"}
          />
          <circle
            cx="18"
            cy="21"
            r="4"
            fill={bypassed ? "#64748b" : "#10b981"}
          />
          <text
            x="30"
            y="25"
            className="fill-slate-100 text-[11px] font-semibold"
          >
            Redis Cache
          </text>
          <text
            x="18"
            y="42"
            className="fill-slate-400 font-mono text-[8.5px]"
          >
            {config.evictionPolicy} · TTL {config.ttlSeconds}s
          </text>
        </g>

        {/* NODE 4: PostgreSQL */}
        <g transform="translate(476, 114)">
          <rect
            width="150"
            height="56"
            rx="10"
            fill="#0f172a"
            stroke={
              bypassed
                ? "#f43f5e"
                : readMiss
                  ? "#f59e0b"
                  : writeThrough
                    ? "#38bdf8"
                    : writeAround
                      ? "#818cf8"
                      : "#334155"
            }
            strokeWidth={appToDbActive ? "2" : "1.5"}
          />
          <circle
            cx="18"
            cy="21"
            r="4"
            fill={appToDbActive ? appToDbColor : "#38bdf8"}
          />
          <text
            x="30"
            y="25"
            className="fill-slate-100 text-[11px] font-semibold"
          >
            PostgreSQL
          </text>
          <text
            x="18"
            y="42"
            className="fill-slate-400 font-mono text-[8.5px]"
          >
            sim latency: +{config.simulatedDbLatencyMs}ms
          </text>
        </g>
      </svg>

      <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px] font-mono text-slate-400">
        <span className="truncate">{caption}</span>
        {lastTrace?.cacheKey ? (
          <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 border border-slate-800">
            key: {lastTrace.cacheKey}
          </span>
        ) : null}
      </div>
    </div>
  );
}
