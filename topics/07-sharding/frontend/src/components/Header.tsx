"use client";

import { Database, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { NODE_PORTS, PRIMARY_SHARDS, REPLICA_ID } from "@/lib/constants";
import type { HealthResponse } from "@/lib/types";

interface HeaderProps {
  health: HealthResponse | null;
  busyAction: string | null;
  onRefresh: () => void;
  onResetShards: () => void;
  onResetMetrics: () => void;
}

export function Header({
  health,
  busyAction,
  onRefresh,
  onResetShards,
  onResetMetrics,
}: HeaderProps) {
  const nodes = [
    ...PRIMARY_SHARDS.map((id) => ({
      id,
      status: health?.shards?.[id] ?? "UNKNOWN",
      role: "Primary",
    })),
    {
      id: REPLICA_ID,
      status: health?.replica ?? "UNKNOWN",
      role: "Replica",
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                07 · Sharding &amp; Replication Lab
              </h1>
              <span className="hidden rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300 sm:inline-block">
                PostgreSQL 16 × 4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Hash / Range / Geo routing · Scatter-Gather · Async lag &amp; RYOW
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {nodes.map((node) => {
              const up = node.status === "UP";
              const down = node.status === "DOWN";
              return (
                <div
                  key={node.id}
                  title={`${node.role} container · port ${NODE_PORTS[node.id]} · ${node.status}`}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tabular-nums ${
                    up
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : down
                        ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                        : "border-slate-700 bg-slate-800/70 text-slate-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      up ? "bg-emerald-400" : down ? "bg-rose-400" : "bg-slate-500"
                    }`}
                  />
                  <span className="font-mono">{node.id}</span>
                  <span className="hidden text-[10px] text-slate-400 sm:inline">
                    :{NODE_PORTS[node.id]}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="ml-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
              title="Refresh telemetry"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === "refresh" ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onResetShards}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset Shards
            </button>
            <button
              type="button"
              onClick={onResetMetrics}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Metrics
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
