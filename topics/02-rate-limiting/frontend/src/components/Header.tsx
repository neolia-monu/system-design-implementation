"use client";

import { Activity, Database, Power, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import type { HealthResponse, RateLimitConfig } from "@/lib/types";
import { ALGORITHMS } from "@/lib/constants";

interface HeaderProps {
  health: HealthResponse | null;
  backendOnline: boolean;
  config: RateLimitConfig;
  busy: boolean;
  onToggleEnabled: () => void;
  onFlushRedis: () => void;
  onResetMetrics: () => void;
}

export function Header({
  health,
  backendOnline,
  config,
  busy,
  onToggleEnabled,
  onFlushRedis,
  onResetMetrics,
}: HeaderProps) {
  const redisUp = backendOnline && health?.redis === "UP";
  const activeAlgo = ALGORITHMS.find((a) => a.id === config.algorithm);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                02 · Distributed Rate Limiting Lab
              </h1>
              <span className="hidden rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                {activeAlgo?.shortName ?? "TB"} · {config.capacity}/{config.windowSeconds}s
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Spring Boot 4.2 · Redis 7.4 Atomic Lua · Ports 3002 / 8082 / 6382
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px]">
            <Activity className={`h-3.5 w-3.5 ${backendOnline ? "text-emerald-400" : "text-rose-400"}`} />
            <span className="text-slate-400">API</span>
            <span className={`font-mono font-medium ${backendOnline ? "text-emerald-300" : "text-rose-300"}`}>
              {backendOnline ? "UP" : "DOWN"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px]">
            <Database className={`h-3.5 w-3.5 ${redisUp ? "text-emerald-400" : "text-amber-400"}`} />
            <span className="text-slate-400">Redis</span>
            <span className={`font-mono font-medium ${redisUp ? "text-emerald-300" : "text-amber-300"}`}>
              {redisUp ? "UP" : "DOWN"}
            </span>
          </div>

          <button
            type="button"
            disabled={busy || !backendOnline}
            onClick={onToggleEnabled}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
              config.enabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
            }`}
            title="Toggle global rate limiter enforcement"
          >
            <Power className="h-3.5 w-3.5" />
            <span>Limiter {config.enabled ? "ON" : "OFF"}</span>
          </button>

          <button
            type="button"
            disabled={busy || !backendOnline}
            onClick={onFlushRedis}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Flush Redis</span>
          </button>

          <button
            type="button"
            disabled={busy || !backendOnline}
            onClick={onResetMetrics}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-sky-500/40 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Metrics</span>
          </button>
        </div>
      </div>
    </header>
  );
}
