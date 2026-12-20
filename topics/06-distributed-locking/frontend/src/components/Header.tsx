"use client";

import {
  Database,
  Lock,
  RefreshCw,
  RotateCcw,
  Server,
  WifiOff,
} from "lucide-react";
import type { HealthResponse } from "@/lib/types";

interface HeaderProps {
  health: HealthResponse | null;
  backendOnline: boolean;
  resetting: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onResetMetrics: () => void;
}

export function Header({
  health,
  backendOnline,
  resetting,
  refreshing,
  onRefresh,
  onResetMetrics,
}: HeaderProps) {
  const nodes = health?.nodes ?? [
    {
      index: 1,
      name: "redis-1",
      host: "localhost",
      port: 6391,
      reachable: false,
      partitioned: false,
      up: false,
      error: null,
    },
    {
      index: 2,
      name: "redis-2",
      host: "localhost",
      port: 6392,
      reachable: false,
      partitioned: false,
      up: false,
      error: null,
    },
    {
      index: 3,
      name: "redis-3",
      host: "localhost",
      port: 6393,
      reachable: false,
      partitioned: false,
      up: false,
      error: null,
    },
  ];
  const pgUp = health?.postgres === "UP";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/20 to-emerald-500/20 text-sky-300 shadow-inner">
            <Lock className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                06 · Distributed Locking
              </h1>
              <span className="hidden rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-300 sm:inline-block">
                REDLOCK &amp; FENCING LAB
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              3-Node Redis Quorum (N=3, Q=2) · PostgreSQL Fencing Token Gate
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Redis Node Health Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {nodes.map((node) => {
              const isPartitioned = node.partitioned;
              const isUp = backendOnline && node.up;
              const pillClass = !backendOnline
                ? "border-slate-700/80 bg-slate-900 text-slate-400"
                : isPartitioned
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : isUp
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-300";

              return (
                <div
                  key={node.index}
                  title={
                    isPartitioned
                      ? `${node.name} simulated network partition`
                      : node.error ?? `${node.host}:${node.port}`
                  }
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${pillClass}`}
                >
                  {isPartitioned ? (
                    <WifiOff className="h-3 w-3 text-amber-400" />
                  ) : (
                    <Server className="h-3 w-3" />
                  )}
                  <span>{node.name}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      !backendOnline
                        ? "bg-slate-500"
                        : isPartitioned
                          ? "bg-amber-400"
                          : isUp
                            ? "bg-emerald-400"
                            : "bg-rose-400"
                    }`}
                  />
                </div>
              );
            })}

            {/* Postgres Pill */}
            <div
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                !backendOnline
                  ? "border-slate-700/80 bg-slate-900 text-slate-400"
                  : pgUp
                    ? "border-sky-500/35 bg-sky-500/10 text-sky-300"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-300"
              }`}
            >
              <Database className="h-3 w-3" />
              <span>postgres</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  !backendOnline
                    ? "bg-slate-500"
                    : pgUp
                      ? "bg-sky-400"
                      : "bg-rose-400"
                }`}
              />
            </div>
          </div>

          <div className="mx-1 hidden h-5 w-px bg-slate-800 sm:block" />

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-sky-400" : ""}`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={onResetMetrics}
            disabled={resetting || !backendOnline}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`}
            />
            Reset Metrics
          </button>
        </div>
      </div>
    </header>
  );
}
