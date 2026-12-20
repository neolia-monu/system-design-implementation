"use client";

import { useState } from "react";
import { BarChart3, Clock, Database, Terminal } from "lucide-react";
import { NODE_ACCENT, formatCurrency, formatMs, formatTime } from "@/lib/constants";
import type { ShardStats, ShardsOverviewResponse } from "@/lib/types";

interface DistributionTabProps {
  overview: ShardsOverviewResponse | null;
}

export function DistributionTab({ overview }: DistributionTabProps) {
  const [selectedNode, setSelectedNode] = useState<string>("shard-0");

  const allNodes: ShardStats[] = [
    ...(overview?.shards ?? []),
    ...(overview?.replica ? [overview.replica] : []),
  ];

  const maxRows = Math.max(1, ...allNodes.map((n) => n.rowCount));
  const activeStats = allNodes.find((n) => n.shardId === selectedNode) ?? allNodes[0] ?? null;
  const lagItems = overview?.replicaLagItems ?? [];
  const logs = overview?.recentQueries ?? [];

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Bar Chart + Pending Lag Queue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <BarChart3 className="h-4 w-4 text-sky-400" />
                Shard Row Distribution
              </h2>
              <p className="text-[11px] text-slate-400">
                Live row counts across 3 primaries + async replica-0
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                  overview?.skewed
                    ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                Skew: {(overview?.skewRatio ?? 1).toFixed(2)}× {overview?.skewed ? "(HOT)" : "(OK)"}
              </span>
              <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                σ={(overview?.stdDev ?? 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {allNodes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                Waiting for shard overview telemetry…
              </div>
            ) : (
              allNodes.map((node) => {
                const accent = NODE_ACCENT[node.shardId] ?? NODE_ACCENT["shard-0"];
                const pctWidth = node.rowCount === 0 ? 0 : Math.max(4, (node.rowCount / maxRows) * 100);
                const isReplica = node.shardId === "replica-0";
                return (
                  <button
                    key={node.shardId}
                    type="button"
                    onClick={() => setSelectedNode(node.shardId)}
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      selectedNode === node.shardId
                        ? "border-slate-600 bg-slate-950/90"
                        : "border-slate-800/80 bg-slate-950/40 hover:border-slate-700"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono font-semibold ${accent.text}`}>
                          {node.shardId}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          :{node.port}
                        </span>
                        {isReplica && (
                          <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-300">
                            Async Replica
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-200 tabular-nums">
                        {node.rowCount.toLocaleString()} rows{" "}
                        <span className="text-slate-400">({node.sharePercent.toFixed(1)}%)</span>
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                        style={{ width: `${pctWidth}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Pending Replication Lag Queue */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Clock className="h-4 w-4 text-amber-400" />
              Pending Replication Queue
            </h2>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
              {lagItems.length} in-flight
            </span>
          </div>

          {lagItems.length === 0 ? (
            <div className="flex h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 text-center">
              <p className="text-xs font-medium text-emerald-400">replica-0 is caught up</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Create orders with lag &gt; 500ms to watch queued upserts drain here.
              </p>
            </div>
          ) : (
            <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
              {lagItems.map((item) => (
                <div
                  key={`${item.orderId}-${item.enqueuedAt}`}
                  className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-amber-500/5 px-2.5 py-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-semibold text-slate-200">{item.orderId}</div>
                    <div className="text-[10px] text-slate-400">
                      u={item.userId} · {item.sourceShard} → replica-0
                    </div>
                  </div>
                  <span className="rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
                    {item.remainingMs}ms left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sample Rows across 4 DBs */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Database className="h-4 w-4 text-emerald-400" />
            Sample Rows by Database Container
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {allNodes.map((n) => {
              const active = activeStats?.shardId === n.shardId;
              const accent = NODE_ACCENT[n.shardId] ?? NODE_ACCENT["shard-0"];
              return (
                <button
                  key={n.shardId}
                  type="button"
                  onClick={() => setSelectedNode(n.shardId)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition tabular-nums ${
                    active
                      ? `${accent.border} ${accent.bg} ${accent.text}`
                      : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  {n.shardId} ({n.rowCount})
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/90 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-2">Order ID</th>
                <th className="px-3 py-2">User ID</th>
                <th className="px-3 py-2">Region</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Source Shard</th>
                <th className="px-3 py-2">Ver</th>
                <th className="px-3 py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-slate-900/40 font-mono text-[11px]">
              {!activeStats || activeStats.sampleRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center font-sans text-xs text-slate-500">
                    No rows stored on {activeStats?.shardId ?? selectedNode} yet.
                  </td>
                </tr>
              ) : (
                activeStats.sampleRows.map((row) => (
                  <tr key={row.orderId} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-slate-100">{row.orderId}</td>
                    <td className="px-3 py-2 text-slate-300 tabular-nums">{row.userId}</td>
                    <td className="px-3 py-2 text-sky-300">{row.region}</td>
                    <td className="px-3 py-2 text-emerald-300 tabular-nums">
                      {formatCurrency(row.amount)}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-violet-300">{row.shardSource}</td>
                    <td className="px-3 py-2 text-slate-400 tabular-nums">v{row.version}</td>
                    <td className="px-3 py-2 text-slate-400 tabular-nums">
                      {formatTime(row.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SQL & Replication Log Console */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Terminal className="h-4 w-4 text-cyan-400" />
            SQL &amp; Replication Console
          </h2>
          <span className="text-[11px] text-slate-500 tabular-nums">
            Showing latest {logs.length} events
          </span>
        </div>

        <div className="max-h-[340px] space-y-1.5 overflow-y-auto rounded-lg border border-slate-800 bg-[#05080f] p-2.5 font-mono text-[11px]">
          {logs.length === 0 ? (
            <div className="py-8 text-center font-sans text-xs text-slate-500">
              No SQL or replication events logged yet. Run writes, lookups, or labs to populate.
            </div>
          ) : (
            logs.map((entry) => {
              const out = entry.outcome.toUpperCase();
              const outColor = out.includes("STALE")
                ? "text-rose-400"
                : out.includes("FAN_OUT")
                  ? "text-cyan-400"
                  : out.includes("MISS")
                    ? "text-amber-400"
                    : "text-emerald-400";
              return (
                <div
                  key={entry.id}
                  className="rounded border border-slate-800/80 bg-slate-900/60 px-2.5 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500 tabular-nums">{formatTime(entry.timestamp)}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                      {entry.operation}
                    </span>
                    <span className="text-violet-300">[{entry.targetNode}]</span>
                    <span className={`font-semibold ${outColor}`}>{entry.outcome}</span>
                    <span className="ml-auto text-slate-400 tabular-nums">
                      {formatMs(entry.durationMs)}
                    </span>
                  </div>
                  <div className="mt-1 break-all text-slate-200">{entry.sql}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">{entry.detail}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
