"use client";

import { BarChart3, Clock, Terminal } from "lucide-react";
import { NODE_COLORS } from "@/lib/constants";
import { formatMs, formatTime } from "@/lib/format";
import type { MetricsResponse } from "@/lib/types";

interface DistributionConsoleTabProps {
  metrics: MetricsResponse | null;
}

export function DistributionConsoleTab({ metrics }: DistributionConsoleTabProps) {
  const nodes = metrics?.nodes ?? [];
  const totalReq = metrics?.totalRequests ?? 0;
  const maxReq = Math.max(1, ...nodes.map((n) => n.totalRequests));
  const maxLat = Math.max(
    10,
    ...nodes.map((n) => Math.max(n.avgLatencyMs, n.p95LatencyMs))
  );
  const logs = metrics?.recentLogs ?? [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* SVG Request Distribution Bar Chart */}
        <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Per-Node Request Distribution
              </h2>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              Total: {totalReq}
            </span>
          </div>

          <svg
            viewBox="0 0 480 220"
            className="h-auto w-full"
            role="img"
            aria-label="Request distribution per upstream node"
          >
            <line x1="50" y1="180" x2="460" y2="180" stroke="#334155" strokeWidth="1" />
            <line x1="50" y1="30" x2="50" y2="180" stroke="#334155" strokeWidth="1" />
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = 180 - frac * 140;
              return (
                <g key={frac}>
                  <line
                    x1="50"
                    y1={y}
                    x2="460"
                    y2={y}
                    stroke="#1e293b"
                    strokeDasharray="3 4"
                  />
                  <text
                    x="42"
                    y={y + 4}
                    textAnchor="end"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {Math.round(maxReq * frac)}
                  </text>
                </g>
              );
            })}

            {nodes.map((node, idx) => {
              const palette = NODE_COLORS[node.id] ?? NODE_COLORS["node-1"];
              const barW = 76;
              const gap = 46;
              const x = 90 + idx * (barW + gap);
              const height = (node.totalRequests / maxReq) * 140;
              const y = 180 - height;
              const pct =
                totalReq > 0
                  ? ((node.totalRequests * 100) / totalReq).toFixed(1)
                  : "0.0";

              return (
                <g key={node.id}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={Math.max(0, height)}
                    rx="6"
                    fill={palette.stroke}
                    fillOpacity="0.82"
                  />
                  <text
                    x={x + barW / 2}
                    y={Math.max(20, y - 6)}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {node.totalRequests} ({pct}%)
                  </text>
                  <text
                    x={x + barW / 2}
                    y="198"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {node.id}
                  </text>
                  <text
                    x={x + barW / 2}
                    y="212"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    w={node.weight} · :{node.port}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        {/* SVG Latency Comparison Chart */}
        <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Latency Comparison (Avg vs P95)
              </h2>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="flex items-center gap-1 text-sky-300">
                <span className="inline-block h-2 w-2 rounded-sm bg-sky-400" />
                Avg
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="inline-block h-2 w-2 rounded-sm bg-amber-400" />
                P95
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 480 220"
            className="h-auto w-full"
            role="img"
            aria-label="Average and P95 latency per upstream node"
          >
            <line x1="56" y1="180" x2="460" y2="180" stroke="#334155" strokeWidth="1" />
            <line x1="56" y1="30" x2="56" y2="180" stroke="#334155" strokeWidth="1" />
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = 180 - frac * 140;
              return (
                <g key={frac}>
                  <line
                    x1="56"
                    y1={y}
                    x2="460"
                    y2={y}
                    stroke="#1e293b"
                    strokeDasharray="3 4"
                  />
                  <text
                    x="48"
                    y={y + 4}
                    textAnchor="end"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {Math.round(maxLat * frac)}ms
                  </text>
                </g>
              );
            })}

            {nodes.map((node, idx) => {
              const groupX = 94 + idx * 124;
              const avgH = (node.avgLatencyMs / maxLat) * 140;
              const p95H = (node.p95LatencyMs / maxLat) * 140;

              return (
                <g key={node.id}>
                  <rect
                    x={groupX}
                    y={180 - avgH}
                    width="34"
                    height={Math.max(0, avgH)}
                    rx="4"
                    fill="#38bdf8"
                    fillOpacity="0.85"
                  />
                  <text
                    x={groupX + 17}
                    y={Math.max(20, 180 - avgH - 5)}
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {Math.round(node.avgLatencyMs)}
                  </text>

                  <rect
                    x={groupX + 40}
                    y={180 - p95H}
                    width="34"
                    height={Math.max(0, p95H)}
                    rx="4"
                    fill="#f59e0b"
                    fillOpacity="0.85"
                  />
                  <text
                    x={groupX + 57}
                    y={Math.max(20, 180 - p95H - 5)}
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {Math.round(node.p95LatencyMs)}
                  </text>

                  <text
                    x={groupX + 37}
                    y="198"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="11"
                    fontFamily="monospace"
                  >
                    {node.id}
                  </text>
                  <text
                    x={groupX + 37}
                    y="212"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    err {node.failedRequests} · cb {node.circuitState}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Per-Node Table */}
      <section className="overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-900/70">
        <table className="w-full min-w-[700px] border-collapse text-left font-mono text-xs">
          <thead className="border-b border-slate-800 bg-slate-950/60 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Node</th>
              <th className="px-4 py-2.5">Health</th>
              <th className="px-4 py-2.5">Circuit</th>
              <th className="px-4 py-2.5">Weight</th>
              <th className="px-4 py-2.5">Total / Err</th>
              <th className="px-4 py-2.5">Avg / P95</th>
              <th className="px-4 py-2.5">Last Probe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {nodes.map((n) => (
              <tr key={n.id} className="hover:bg-slate-800/30">
                <td className="px-4 py-2.5 font-semibold text-slate-100">
                  {n.id}{" "}
                  <span className="text-slate-500 font-normal">:{n.port}</span>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      n.healthy
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {n.healthy ? "HEALTHY" : n.simulatedDown ? "SIM DOWN" : "DOWN"}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      n.circuitState === "OPEN"
                        ? "bg-rose-500/15 text-rose-300"
                        : n.circuitState === "HALF_OPEN"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {n.circuitState}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-sky-300">{n.weight}</td>
                <td className="px-4 py-2.5 tabular-nums">
                  {n.totalRequests}{" "}
                  <span className={n.failedRequests > 0 ? "text-rose-400" : "text-slate-500"}>
                    / {n.failedRequests}
                  </span>
                </td>
                <td className="px-4 py-2.5 tabular-nums">
                  {formatMs(n.avgLatencyMs)} / {formatMs(n.p95LatencyMs)}
                </td>
                <td className="px-4 py-2.5 text-slate-400 tabular-nums">
                  {formatTime(n.lastHealthCheckAt)}{" "}
                  {n.lastHealthLatencyMs !== null ? `(${n.lastHealthLatencyMs}ms)` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Live Proxy & Health-Check Console Log */}
      <section className="rounded-xl border border-slate-800/80 bg-[#060a12] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Live Proxy &amp; Health-Check Console
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            {logs.length} recent events
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-800/80 bg-black/50 p-2 font-mono text-[11px] space-y-1">
          {logs.length === 0 ? (
            <div className="py-8 text-center text-slate-500">
              No proxy or health-check events logged yet.
            </div>
          ) : (
            logs.map((ev) => {
              const levelCls =
                ev.level === "ERROR"
                  ? "text-rose-400"
                  : ev.level === "WARN"
                  ? "text-amber-300"
                  : "text-emerald-400";
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-baseline gap-2 rounded px-2 py-1 hover:bg-slate-900/70"
                >
                  <span className="text-slate-500 tabular-nums">
                    {formatTime(ev.timestamp)}
                  </span>
                  <span className={`w-12 font-semibold ${levelCls}`}>
                    {ev.level}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.2 text-[10px] text-sky-300">
                    {ev.type}
                  </span>
                  {ev.nodeId ? (
                    <span className="text-violet-300">{ev.nodeId}</span>
                  ) : null}
                  <span className="flex-1 text-slate-300">{ev.message}</span>
                  {ev.statusCode !== null ? (
                    <span
                      className={`tabular-nums ${
                        ev.statusCode < 400 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {ev.statusCode}
                    </span>
                  ) : null}
                  {ev.latencyMs !== null && ev.latencyMs > 0 ? (
                    <span className="text-slate-400 tabular-nums">
                      {ev.latencyMs}ms
                    </span>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
