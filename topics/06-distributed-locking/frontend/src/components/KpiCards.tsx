"use client";

import {
  Activity,
  KeyRound,
  Layers,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import type { HealthResponse, LockConfigDto, MetricsResponse } from "@/lib/types";

interface KpiCardsProps {
  config: LockConfigDto | null;
  health: HealthResponse | null;
  metrics: MetricsResponse | null;
}

export function KpiCards({ config, health, metrics }: KpiCardsProps) {
  const mode = config?.mode ?? "REDLOCK_QUORUM";
  const fencingOn = config?.fencingTokensEnabled ?? true;
  const totalNodes = health?.redisNodesTotal ?? 3;
  const nodesUp = health?.redisNodesUp ?? metrics?.redisNodesAvailable ?? 0;
  const quorumNeeded = mode === "SINGLE_NODE" ? 1 : Math.floor(totalNodes / 2) + 1;
  const quorumHealthy =
    mode === "SINGLE_NODE"
      ? Boolean(health?.nodes?.[0]?.up)
      : nodesUp >= quorumNeeded;

  const staleBlocked = metrics?.staleWritesBlocked ?? 0;
  const staleCorrupted = metrics?.staleWritesCorrupted ?? 0;
  const activeLeases = metrics?.activeLeases ?? 0;
  const currentToken = metrics?.currentFencingToken ?? 0;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. Lock Mode */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Lock Mode</span>
          <Layers className="h-4 w-4 text-sky-400" />
        </div>
        <div className="mt-2 font-mono text-base font-semibold tracking-tight text-slate-100">
          {mode === "REDLOCK_QUORUM" ? "REDLOCK_QUORUM" : "SINGLE_NODE"}
        </div>
        <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
          {mode === "REDLOCK_QUORUM"
            ? `Majority >= ${quorumNeeded}/${totalNodes} nodes`
            : "Only redis-1 (SPOF)"}
        </div>
      </div>

      {/* 2. Quorum Health */}
      <div
        className={`rounded-xl border p-4 shadow-sm transition-colors ${
          quorumHealthy
            ? "border-emerald-500/25 bg-slate-900/70"
            : "border-rose-500/35 bg-rose-950/20"
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Quorum Health</span>
          <Activity
            className={`h-4 w-4 ${quorumHealthy ? "text-emerald-400" : "text-rose-400"}`}
          />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span
            className={`font-mono text-xl font-semibold tabular-nums ${
              quorumHealthy ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {nodesUp}/{totalNodes}
          </span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-medium ${
              quorumHealthy
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-rose-500/15 text-rose-300"
            }`}
          >
            {quorumHealthy ? "HEALTHY" : "LOST"}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
          Need {quorumNeeded} node{quorumNeeded > 1 ? "s" : ""} for acquire
        </div>
      </div>

      {/* 3. Fencing Guard ON/OFF */}
      <div
        className={`rounded-xl border p-4 shadow-sm transition-colors ${
          fencingOn
            ? "border-emerald-500/25 bg-slate-900/70"
            : "border-amber-500/35 bg-amber-950/20"
        }`}
      >
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Fencing Guard</span>
          {fencingOn ? (
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          ) : (
            <ShieldOff className="h-4 w-4 text-amber-400" />
          )}
        </div>
        <div
          className={`mt-2 font-mono text-xl font-semibold ${
            fencingOn ? "text-emerald-300" : "text-amber-300"
          }`}
        >
          {fencingOn ? "ON" : "OFF"}
        </div>
        <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
          {fencingOn
            ? `Token seq #${currentToken} enforced`
            : "Stale writes can overwrite!"}
        </div>
      </div>

      {/* 4. Stale Writes Blocked */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Stale Writes Blocked</span>
          <ShieldAlert
            className={`h-4 w-4 ${staleCorrupted > 0 ? "text-rose-400" : "text-sky-400"}`}
          />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-mono text-xl font-semibold text-slate-100 tabular-nums">
            {staleBlocked}
          </span>
          {staleCorrupted > 0 && (
            <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-rose-300 tabular-nums">
              {staleCorrupted} corrupted
            </span>
          )}
        </div>
        <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
          {metrics?.writeAccepted ?? 0} accepted / {metrics?.writeAttempts ?? 0}{" "}
          writes
        </div>
      </div>

      {/* 5. Active Leases */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Active Leases</span>
          <KeyRound className="h-4 w-4 text-violet-400" />
        </div>
        <div className="mt-2 font-mono text-xl font-semibold text-slate-100 tabular-nums">
          {activeLeases}
        </div>
        <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
          {metrics?.rollbacks ?? 0} rollbacks · {metrics?.acquireFailures ?? 0}{" "}
          denied
        </div>
      </div>
    </section>
  );
}
