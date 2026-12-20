"use client";

import {
  AlertTriangle,
  Gauge,
  GitBranch,
  Server,
  ShieldAlert,
} from "lucide-react";
import { formatMs, formatPercent } from "@/lib/format";
import type { LabConfig, MetricsResponse } from "@/lib/types";

interface KpiStripProps {
  config: LabConfig | null;
  metrics: MetricsResponse | null;
}

export function KpiStrip({ config, metrics }: KpiStripProps) {
  const algo = config?.algorithm ?? metrics?.algorithm ?? "ROUND_ROBIN";
  const healthyNodes = metrics?.healthyNodeCount ?? 0;
  const totalNodes = metrics?.totalNodeCount ?? 3;
  const totalReq = metrics?.totalRequests ?? 0;
  const okReq = metrics?.successfulRequests ?? 0;
  const retries = metrics?.totalRetries ?? 0;
  const avgLat = metrics?.avgLatencyMs ?? 0;
  const p95Lat = metrics?.p95LatencyMs ?? 0;
  const errRate = metrics?.errorRatePercent ?? 0;
  const openCircuits = metrics?.openCircuitCount ?? 0;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Active Algorithm</span>
          <GitBranch className="h-3.5 w-3.5 text-sky-400" />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="truncate font-mono text-sm font-bold text-sky-300">
            {algo}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-slate-500">
          Sticky: {config?.stickySessionsEnabled ? "Redis ON" : "OFF"} · CB:{" "}
          {config?.circuitBreakerEnabled ? "ON" : "OFF"}
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Healthy Upstreams</span>
          <Server
            className={`h-3.5 w-3.5 ${
              healthyNodes === totalNodes
                ? "text-emerald-400"
                : healthyNodes > 0
                ? "text-amber-400"
                : "text-rose-400"
            }`}
          />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-xl font-bold tabular-nums text-slate-100">
            {healthyNodes} / {totalNodes}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              healthyNodes === totalNodes
                ? "bg-emerald-500/15 text-emerald-300"
                : healthyNodes > 0
                ? "bg-amber-500/15 text-amber-300"
                : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {healthyNodes === totalNodes
              ? "FULL POOL"
              : healthyNodes > 0
              ? "DEGRADED"
              : "OUTAGE"}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-slate-500">
          Nginx ports 9001 · 9002 · 9003
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Proxied Requests</span>
          <Gauge className="h-3.5 w-3.5 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold tabular-nums text-slate-100">
            {totalReq.toLocaleString()}
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            <span className="text-emerald-400">{okReq} OK</span>
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
          Retries: {retries} · Sticky hits: {metrics?.stickyHits ?? 0}
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Latency (Avg / P95)</span>
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-xl font-bold tabular-nums text-emerald-300">
            {totalReq > 0 ? formatMs(avgLat) : "—"}
          </span>
          <span className="font-mono text-xs text-slate-500">/</span>
          <span className="font-mono text-sm font-semibold tabular-nums text-amber-300">
            {totalReq > 0 ? formatMs(p95Lat) : "—"}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
          Error rate:{" "}
          <span className={errRate > 0 ? "text-rose-400" : "text-emerald-400"}>
            {formatPercent(errRate)}
          </span>
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5 transition-colors hover:border-slate-700/80">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
          <span>Open Circuits</span>
          <ShieldAlert
            className={`h-3.5 w-3.5 ${
              openCircuits > 0 ? "text-rose-400" : "text-emerald-400"
            }`}
          />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span
            className={`font-mono text-xl font-bold tabular-nums ${
              openCircuits > 0 ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {openCircuits}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              openCircuits > 0
                ? "bg-rose-500/15 text-rose-300"
                : "bg-emerald-500/15 text-emerald-300"
            }`}
          >
            {openCircuits > 0 ? "TRIPPED" : "ALL CLOSED"}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[11px] text-slate-500">
          Resilience4j window: 6 calls / 50%
        </p>
      </div>
    </section>
  );
}
