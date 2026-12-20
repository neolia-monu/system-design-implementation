"use client";

import { ArrowRight, Database, ScrollText, Terminal } from "lucide-react";
import type { MetricsResponse, RingStateResponse } from "@/lib/types";
import { formatHash, shardColor } from "@/lib/api";

interface KeyspaceTabProps {
  ring: RingStateResponse;
  metrics: MetricsResponse | null;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function KeyspaceTab({ ring, metrics }: KeyspaceTabProps) {
  const maxKeys = Math.max(1, ...ring.shards.map((s) => s.keyCount));
  const recentMigrations = metrics?.recentMigrations ?? [];
  const recentCommands = metrics?.recentCommands ?? [];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Per-Shard Redis Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ring.shards.map((shard) => {
          const color = shardColor(shard.id, shard.color);
          const hits = metrics?.hitsByShard?.[shard.id] ?? 0;
          const puts = metrics?.putsByShard?.[shard.id] ?? 0;
          return (
            <div
              key={shard.id}
              className="flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: `${color}55`,
                      backgroundColor: `${color}18`,
                      color,
                    }}
                  >
                    <Database className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="font-mono text-xs font-semibold text-slate-100">
                      {shard.id}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {shard.host}:{shard.port}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    !shard.up
                      ? "bg-rose-500/15 text-rose-300"
                      : shard.active
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {!shard.up ? "DOWN" : shard.active ? "ACTIVE" : "INACTIVE"}
                </span>
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
                  {shard.keyCount.toLocaleString()}
                </span>
                <span className="font-mono text-xs font-medium tabular-nums" style={{ color }}>
                  {shard.keySharePercent.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>{shard.virtualNodeCount} vnodes</span>
                <span>
                  {puts} puts · {hits} hits
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(shard.keyCount > 0 ? 3 : 0, (shard.keyCount / maxKeys) * 100)}%`,
                    backgroundColor: shard.active ? color : "#475569",
                  }}
                />
              </div>

              <div className="mt-3 flex-1">
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                  Sample Keys
                </div>
                {shard.sampleKeys.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {shard.sampleKeys.slice(0, 8).map((k) => (
                      <span
                        key={k}
                        className="rounded border border-slate-800 bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {k}
                      </span>
                    ))}
                    {shard.sampleKeys.length > 8 && (
                      <span className="px-1 py-0.5 font-mono text-[10px] text-slate-500">
                        +{shard.sampleKeys.length - 8} more
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] italic text-slate-600">Empty keyspace</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Distribution Bar Chart */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Live Key Distribution Across Shards
            </h3>
            <p className="text-xs text-slate-400">
              Ideal mean: {ring.meanKeysPerShard.toFixed(1)} keys/active shard · StdDev{" "}
              {ring.stdDev.toFixed(1)} · Skew {ring.skewRatio.toFixed(2)}×
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400">
            CV {ring.coefficientOfVariationPercent.toFixed(1)}%
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {ring.shards.map((shard) => {
            const color = shardColor(shard.id, shard.color);
            const widthPct = maxKeys > 0 ? (shard.keyCount / maxKeys) * 100 : 0;
            const idealPct =
              maxKeys > 0 && shard.active
                ? Math.min(100, (ring.meanKeysPerShard / maxKeys) * 100)
                : 0;
            return (
              <div key={shard.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-3 flex items-center gap-2 font-mono sm:col-span-2">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: shard.active ? color : "#475569" }}
                  />
                  <span className="text-slate-200">{shard.id}</span>
                </div>
                <div className="relative col-span-6 h-6 overflow-hidden rounded-lg bg-slate-950/90 sm:col-span-8">
                  <div
                    className="h-full rounded-lg transition-all duration-300"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: shard.active ? `${color}cc` : "#334155",
                    }}
                  />
                  {idealPct > 0 && (
                    <div
                      title={`Ideal mean: ${ring.meanKeysPerShard.toFixed(1)}`}
                      className="absolute inset-y-0 w-0.5 bg-white/60"
                      style={{ left: `${idealPct}%` }}
                    />
                  )}
                </div>
                <div className="col-span-3 text-right font-mono text-[11px] text-slate-300 tabular-nums sm:col-span-2">
                  {shard.keyCount} ({shard.keySharePercent.toFixed(1)}%)
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Migrations & Command Console */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recent Migrations */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ScrollText className="h-4 w-4 text-cyan-400" />
              <span>Migration Events</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {recentMigrations.length} recent
            </span>
          </div>

          <div className="max-h-80 overflow-auto rounded-xl border border-slate-800 bg-slate-950/70">
            {recentMigrations.length > 0 ? (
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Key</th>
                    <th className="px-3 py-2">Move</th>
                    <th className="px-3 py-2">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {recentMigrations.map((ev, i) => (
                    <tr key={`${ev.key}-${ev.timestamp}-${i}`} className="hover:bg-slate-900/60">
                      <td className="px-3 py-2 text-slate-500 tabular-nums">
                        {formatTime(ev.timestamp)}
                      </td>
                      <td className="max-w-[140px] truncate px-3 py-2 text-slate-200">
                        {ev.key}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span style={{ color: shardColor(ev.fromNode) }}>{ev.fromNode}</span>
                        <ArrowRight className="mx-1 inline h-3 w-3 text-slate-500" />
                        <span style={{ color: shardColor(ev.toNode) }}>{ev.toNode}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-500">{formatHash(ev.hashValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                No key migrations yet. Seed keys, then Join or Leave a shard on Tab 1.
              </div>
            )}
          </div>
        </div>

        {/* Command Log Console */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Terminal className="h-4 w-4 text-emerald-400" />
              <span>Command Log Console</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {recentCommands.length} entries
            </span>
          </div>

          <div className="max-h-80 space-y-1.5 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px]">
            {recentCommands.length > 0 ? (
              recentCommands.map((cmd, i) => (
                <div
                  key={`${cmd.timestamp}-${i}`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-slate-900 pb-1.5 last:border-b-0"
                >
                  <span className="text-slate-600 tabular-nums">
                    {formatTime(cmd.timestamp)}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                    {cmd.type}
                  </span>
                  {cmd.key && <span className="text-slate-200">{cmd.key}</span>}
                  {cmd.targetShard && (
                    <span style={{ color: shardColor(cmd.targetShard) }}>
                      → {cmd.targetShard}
                    </span>
                  )}
                  <span className="ml-auto text-[10px] text-slate-500 tabular-nums">
                    {cmd.latencyMs.toFixed(2)}ms
                  </span>
                  {cmd.detail && (
                    <div className="w-full text-[10px] text-slate-400">{cmd.detail}</div>
                  )}
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-xs text-slate-500">
                No commands logged yet. Run PUT, GET, Seed, or Flush operations.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
