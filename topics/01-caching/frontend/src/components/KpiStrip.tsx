"use client";

import {
  Clock,
  Cpu,
  Database,
  Gauge,
  ShieldCheck,
  Zap,
} from "lucide-react";
import type { CacheConfig, CacheMetricsResponse } from "@/lib/types";
import { formatBytes, formatMs } from "@/lib/format";

interface KpiStripProps {
  config: CacheConfig | null;
  metrics: CacheMetricsResponse | null;
  keyCount: number;
}

export function KpiStrip({ config, metrics, keyCount }: KpiStripProps) {
  const app = metrics?.app;
  const redis = metrics?.redis;

  const cacheEnabled = config?.cacheEnabled ?? false;
  const strategy = config?.strategy ?? "CACHE_ASIDE";

  const hitRatio = app?.hitRatioPercent ?? 0;
  const hits = app?.hits ?? 0;
  const misses = app?.misses ?? 0;
  const nullHits = app?.nullHits ?? 0;
  const bypasses = app?.bypasses ?? 0;

  const avgHit = app?.avgHitLatencyMs ?? 0;
  const avgMiss = app?.avgMissLatencyMs ?? 0;
  const speedup =
    avgHit > 0 && avgMiss > 0 ? (avgMiss / avgHit).toFixed(1) : null;

  const usedBytes = redis?.usedMemoryBytes ?? 0;
  const maxBytes = redis?.maxMemoryBytes ?? 0;
  const memPct = maxBytes > 0 ? Math.min(100, (usedBytes / maxBytes) * 100) : 0;
  const pendingWb = app?.pendingWriteBehindCount ?? 0;
  const saved = app?.dbQueriesSaved ?? 0;
  const totalDb = app?.totalDbQueries ?? 0;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. Cache Status */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Cache Status</span>
          <ShieldCheck
            className={`h-3.5 w-3.5 ${
              cacheEnabled ? "text-emerald-400" : "text-amber-400"
            }`}
          />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span
            className={`text-xl font-bold font-mono tracking-tight ${
              cacheEnabled ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {cacheEnabled ? "ON" : "OFF"}
          </span>
          <span className="truncate rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
            {strategy}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] font-mono text-slate-500">
          TTL {config?.ttlSeconds ?? "—"}s · DB +{config?.simulatedDbLatencyMs ?? "—"}ms
        </p>
      </div>

      {/* 2. Hit Ratio */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Hit Ratio</span>
          <Gauge className="h-3.5 w-3.5 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-xl font-bold font-mono tabular-nums text-slate-100">
            {hitRatio.toFixed(1)}%
          </span>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            <span className="text-emerald-400">{hits}H</span>
            {" / "}
            <span className="text-amber-400">{misses}M</span>
            {nullHits > 0 ? (
              <>
                {" / "}
                <span className="text-violet-400">{nullHits}N</span>
              </>
            ) : null}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, hitRatio))}%` }}
          />
        </div>
      </div>

      {/* 3. Avg Latency */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Avg Latency</span>
          <Zap className="h-3.5 w-3.5 text-sky-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl font-bold font-mono tabular-nums text-emerald-400">
            {formatMs(hits > 0 ? avgHit : null)}
          </span>
          <span className="text-xs font-mono text-slate-500">vs</span>
          <span className="text-sm font-semibold font-mono tabular-nums text-amber-400">
            {formatMs(misses > 0 ? avgMiss : null)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>HIT vs MISS</span>
          {speedup ? (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.2 font-semibold text-emerald-300">
              {speedup}x faster
            </span>
          ) : (
            <span>No samples yet</span>
          )}
        </div>
      </div>

      {/* 4. Redis Memory & Eviction Policy */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Redis Memory</span>
          <Cpu className="h-3.5 w-3.5 text-violet-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-lg font-bold font-mono tabular-nums text-slate-100">
            {redis?.usedMemoryHuman || formatBytes(usedBytes)}
          </span>
          <span className="truncate font-mono text-[10px] text-slate-400">
            {redis?.maxMemoryPolicy || config?.evictionPolicy || "—"}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <span className="tabular-nums">
            {redis?.totalKeys ?? keyCount} keys
            {maxBytes > 0 ? ` · ${memPct.toFixed(1)}%` : ""}
          </span>
          {pendingWb > 0 ? (
            <span className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-cyan-300 animate-pulse">
              <Clock className="h-2.5 w-2.5" />
              {pendingWb} queued
            </span>
          ) : null}
        </div>
      </div>

      {/* 5. DB Queries Saved */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>DB Queries Saved</span>
          <Database className="h-3.5 w-3.5 text-cyan-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-xl font-bold font-mono tabular-nums text-sky-300">
            {saved.toLocaleString()}
          </span>
          <span className="text-[11px] font-mono text-slate-500">
            avoided
          </span>
        </div>
        <p className="mt-1.5 text-[11px] font-mono text-slate-500 tabular-nums">
          {totalDb} DB queries · {bypasses} bypasses
        </p>
      </div>
    </section>
  );
}
