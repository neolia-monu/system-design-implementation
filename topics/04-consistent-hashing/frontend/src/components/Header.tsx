"use client";

import { RefreshCw, RotateCcw, Trash2, Compass } from "lucide-react";
import type { HealthResponse } from "@/lib/types";
import { shardColor } from "@/lib/api";

interface HeaderProps {
  health: HealthResponse | null;
  loading: boolean;
  busyAction: string | null;
  onRefresh: () => void;
  onFlush: () => void;
  onResetMetrics: () => void;
}

export function Header({
  health,
  loading,
  busyAction,
  onRefresh,
  onFlush,
  onResetMetrics,
}: HeaderProps) {
  const shardEntries = health ? Object.values(health.shards) : [];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                Consistent Hashing Lab
              </h1>
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-300">
                04 · Redis × 4
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Virtual nodes, clockwise routing, key migration &amp; hot-key salting
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {shardEntries.length > 0 ? (
              shardEntries.map((shard) => {
                const color = shardColor(shard.id);
                return (
                  <div
                    key={shard.id}
                    title={`${shard.label} (${shard.host}:${shard.port}) · ${shard.up ? `${shard.latencyMs.toFixed(1)}ms` : shard.error ?? "DOWN"} · ${shard.activeOnRing ? "ON RING" : "INACTIVE"}`}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      shard.up
                        ? shard.activeOnRing
                          ? "border-slate-700/80 bg-slate-900/90 text-slate-200"
                          : "border-slate-800 bg-slate-900/50 text-slate-400"
                        : "border-rose-500/40 bg-rose-950/40 text-rose-300"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${shard.up ? "" : "animate-pulse"}`}
                      style={{
                        backgroundColor: shard.up ? (shard.activeOnRing ? color : "#64748b") : "#f43f5e",
                      }}
                    />
                    <span className="font-mono">{shard.id}</span>
                    <span className="hidden text-[10px] text-slate-500 sm:inline">
                      :{shard.port}
                    </span>
                    <span
                      className={`rounded px-1 text-[9px] font-semibold uppercase ${
                        !shard.up
                          ? "bg-rose-500/20 text-rose-300"
                          : shard.activeOnRing
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-700/60 text-slate-400"
                      }`}
                    >
                      {!shard.up ? "DOWN" : shard.activeOnRing ? "IN" : "OUT"}
                    </span>
                  </div>
                );
              })
            ) : (
              <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-[11px] text-slate-400">
                {loading ? "Connecting to shards…" : "API offline"}
              </span>
            )}
          </div>

          <div className="mx-1 hidden h-5 w-px bg-slate-800 lg:block" />

          <div className="flex items-center gap-1.5">
            <button
              onClick={onRefresh}
              disabled={busyAction !== null}
              title="Refresh telemetry"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-slate-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === "refresh" ? "animate-spin" : ""}`} />
              <span className="hidden md:inline">Refresh</span>
            </button>
            <button
              onClick={onFlush}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:border-rose-400/50 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Flush Keys</span>
            </button>
            <button
              onClick={onResetMetrics}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300 transition hover:border-amber-400/50 hover:bg-amber-500/20 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
