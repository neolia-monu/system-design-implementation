"use client";

import {
  Flame,
  Layers,
  Power,
  RefreshCw,
  RotateCcw,
  Trash2,
  WifiOff,
} from "lucide-react";
import type { HealthResponse } from "@/lib/types";
import { API_BASE } from "@/lib/api";

interface HeaderProps {
  health: HealthResponse | null;
  apiOnline: boolean;
  cacheEnabled: boolean;
  busyAction: string | null;
  onToggleCache: () => void;
  onWarmCache: () => void;
  onFlushCache: () => void;
  onResetMetrics: () => void;
  onRetryConnection: () => void;
}

function HealthPill({
  label,
  up,
}: {
  label: string;
  up: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-mono font-medium transition-colors ${
        up
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          up ? "bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.9)]" : "bg-rose-400"
        }`}
      />
      <span>{label}</span>
      <span className="opacity-70">{up ? "UP" : "DOWN"}</span>
    </span>
  );
}

export function Header({
  health,
  apiOnline,
  cacheEnabled,
  busyAction,
  onToggleCache,
  onWarmCache,
  onFlushCache,
  onResetMetrics,
  onRetryConnection,
}: HeaderProps) {
  const pgUp = apiOnline && health?.postgres === "UP";
  const redisUp = apiOnline && health?.redis === "UP";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand + Health */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400 shadow-inner">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-slate-100 leading-tight">
                  System Design Lab{" "}
                  <span className="text-slate-500 font-normal">·</span>{" "}
                  <span className="font-mono text-sky-400">01-Caching</span>
                </h1>
                <p className="text-[11px] text-slate-500 font-mono">
                  Redis + PostgreSQL Telemetry Console
                </p>
              </div>
            </div>

            <div className="hidden h-5 w-px bg-slate-800 lg:block" />

            <div className="flex flex-wrap items-center gap-1.5">
              <HealthPill label="API" up={apiOnline} />
              <HealthPill label="Postgres" up={pgUp} />
              <HealthPill label="Redis" up={redisUp} />
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Prominent Master Cache Enable/Disable Switch */}
            <button
              type="button"
              disabled={!apiOnline || busyAction === "toggle-cache"}
              onClick={onToggleCache}
              className={`group inline-flex items-center gap-2.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                cacheEnabled
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 shadow-[0_0_16px_rgba(16,185,129,0.12)]"
                  : "border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 shadow-[0_0_16px_rgba(245,158,11,0.12)]"
              }`}
              title="Toggle Redis caching globally on the backend"
            >
              <Power className="h-3.5 w-3.5" />
              <span className="tracking-wide uppercase font-mono text-[11px]">
                Cache {cacheEnabled ? "ON" : "OFF"}
              </span>
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  cacheEnabled ? "bg-emerald-500" : "bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                    cacheEnabled ? "translate-x-3.5" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>

            <div className="hidden h-5 w-px bg-slate-800 sm:block" />

            <button
              type="button"
              disabled={!apiOnline || busyAction === "warm"}
              onClick={onWarmCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/20 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Flame
                className={`h-3.5 w-3.5 ${
                  busyAction === "warm" ? "animate-pulse" : ""
                }`}
              />
              <span>Warm Cache</span>
            </button>

            <button
              type="button"
              disabled={!apiOnline || busyAction === "flush"}
              onClick={onFlushCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Flush Cache</span>
            </button>

            <button
              type="button"
              disabled={!apiOnline || busyAction === "reset"}
              onClick={onResetMetrics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Metrics</span>
            </button>
          </div>
        </div>
      </div>

      {/* Offline Banner */}
      {!apiOnline ? (
        <div className="border-t border-amber-500/30 bg-amber-500/10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Backend API unreachable at{" "}
                <code className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] text-amber-100">
                  {API_BASE}
                </code>
                . Live polling will reconnect automatically once Spring Boot,
                Redis, and PostgreSQL are up.
              </span>
            </div>
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-500/30 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Retry now
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
