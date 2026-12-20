"use client";

import { useState } from "react";
import { AlertTriangle, BarChart3, Flame, Play, ShieldCheck } from "lucide-react";
import type {
  BoundaryAttackResponse,
  BurstResponse,
  CompareResponse,
} from "@/lib/types";

interface LabsTabProps {
  busy: boolean;
  backendOnline: boolean;
  burstResult: BurstResponse | null;
  boundaryResult: BoundaryAttackResponse | null;
  compareResult: CompareResponse | null;
  onRunBurst: (count: number, clientId: string) => void;
  onRunBoundary: (limit: number, windowSeconds: number) => void;
  onRunCompare: (burstCount: number, limit: number, windowSeconds: number) => void;
}

export function LabsTab({
  busy,
  backendOnline,
  burstResult,
  boundaryResult,
  compareResult,
  onRunBurst,
  onRunBoundary,
  onRunCompare,
}: LabsTabProps) {
  const [burstCount, setBurstCount] = useState(15);
  const [burstClient, setBurstClient] = useState("stress-client");
  const [bndLimit, setBndLimit] = useState(5);
  const [bndWindow, setBndWindow] = useState(10);
  const [cmpBurst, setCmpBurst] = useState(20);
  const [cmpLimit, setCmpLimit] = useState(8);
  const [cmpWindow, setCmpWindow] = useState(10);

  return (
    <div className="animate-fade-in space-y-5">
      {/* Lab 1: Burst Simulator */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Burst Simulator
              </h3>
              <p className="text-[11px] text-slate-500">
                Fires sequential requests against the currently active algorithm and configuration.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={burstClient}
              onChange={(e) => setBurstClient(e.target.value)}
              className="w-32 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              aria-label="Burst client ID"
            />
            <input
              type="number"
              min={1}
              max={200}
              value={burstCount}
              onChange={(e) => setBurstCount(Math.max(1, Math.min(200, Number(e.target.value) || 15)))}
              className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              aria-label="Burst request count"
            />
            <button
              type="button"
              disabled={busy || !backendOnline}
              onClick={() => onRunBurst(burstCount, burstClient)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Run Burst
            </button>
          </div>
        </div>

        {burstResult ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              <StatPill label="Algorithm" value={burstResult.algorithm.replaceAll("_", " ")} />
              <StatPill label="Allowed" value={String(burstResult.allowed)} tone="emerald" />
              <StatPill label="Rejected" value={String(burstResult.rejected)} tone="rose" />
              <StatPill label="Avg Latency" value={`${burstResult.avgLatencyMs.toFixed(2)} ms`} />
              <StatPill label="p95 Latency" value={`${burstResult.p95LatencyMs.toFixed(2)} ms`} />
            </div>
            <div className="flex flex-wrap gap-1">
              {burstResult.results.map((item) => (
                <span
                  key={item.index}
                  title={`#${item.index} HTTP ${item.statusCode} rem=${item.remaining} (${item.latencyMs}ms)`}
                  className={`h-5 w-5 rounded text-center font-mono text-[9px] leading-5 font-semibold ${
                    item.bypassed
                      ? "bg-amber-500/30 text-amber-200"
                      : item.allowed
                        ? "bg-emerald-500/25 text-emerald-200"
                        : "bg-rose-500/30 text-rose-200"
                  }`}
                >
                  {item.index}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Click Run Burst to visualize throttling under load.</p>
        )}
      </section>

      {/* Lab 2: Fixed-Window 2x Boundary Spike Attack */}
      <section className="rounded-xl border border-amber-900/50 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Fixed-Window 2x Boundary Spike Attack
              </h3>
              <p className="text-[11px] text-slate-500">
                Sends N requests at boundary-100ms and N requests at boundary+100ms across 4 algorithms.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              Limit
              <input
                type="number"
                min={2}
                max={30}
                value={bndLimit}
                onChange={(e) => setBndLimit(Math.max(2, Math.min(30, Number(e.target.value) || 5)))}
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              Window(s)
              <input
                type="number"
                min={2}
                max={60}
                value={bndWindow}
                onChange={(e) => setBndWindow(Math.max(2, Math.min(60, Number(e.target.value) || 10)))}
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </label>
            <button
              type="button"
              disabled={busy || !backendOnline}
              onClick={() => onRunBoundary(bndLimit, bndWindow)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Launch Attack
            </button>
          </div>
        </div>

        {boundaryResult ? (
          <div className="space-y-3">
            <p className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
              {boundaryResult.summary}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {boundaryResult.results.map((r) => {
                const maxAllowed = Math.max(1, r.totalSent);
                const pct = Math.min(100, (r.totalAllowed / maxAllowed) * 100);
                return (
                  <div
                    key={r.algorithm}
                    className={`rounded-lg border p-3 ${
                      r.vulnerable
                        ? "border-rose-500/40 bg-rose-950/20"
                        : "border-emerald-500/30 bg-emerald-950/15"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-100">{r.displayName}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          r.vulnerable
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {r.vulnerable ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        {r.spikeMultiplier.toFixed(2)}x ({r.totalAllowed}/{r.limit})
                      </span>
                    </div>
                    <div className="mb-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${r.vulnerable ? "bg-rose-500" : "bg-emerald-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {r.timeline.map((pt) => (
                        <span
                          key={pt.index}
                          title={`${pt.phase} (${pt.offsetFromBoundaryMs}ms) -> ${pt.allowed ? "ALLOW" : "DENY"}`}
                          className={`h-3.5 w-3.5 rounded-sm ${
                            pt.allowed
                              ? pt.phase === "PRE_BOUNDARY"
                                ? "bg-sky-400"
                                : "bg-amber-400"
                              : "bg-slate-800 ring-1 ring-rose-500/50"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-400">
                      <span>pre={r.preBoundaryAllowed}</span>
                      <span>post={r.postBoundaryAllowed}</span>
                      <span>rejected={r.totalRejected}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Launch the attack to prove why Fixed Window can admit double the quota within 200ms.
          </p>
        )}
      </section>

      {/* Lab 3: 5-Algorithm Side-by-Side Comparison */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-sky-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                5-Algorithm Side-by-Side Comparison
              </h3>
              <p className="text-[11px] text-slate-500">
                Runs the same tight burst against isolated Redis keys for all 5 Lua scripts.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              Burst
              <input
                type="number"
                min={2}
                max={100}
                value={cmpBurst}
                onChange={(e) => setCmpBurst(Math.max(2, Math.min(100, Number(e.target.value) || 20)))}
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              Limit
              <input
                type="number"
                min={1}
                max={50}
                value={cmpLimit}
                onChange={(e) => setCmpLimit(Math.max(1, Math.min(50, Number(e.target.value) || 8)))}
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
              Window(s)
              <input
                type="number"
                min={1}
                max={60}
                value={cmpWindow}
                onChange={(e) => setCmpWindow(Math.max(1, Math.min(60, Number(e.target.value) || 10)))}
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100"
              />
            </label>
            <button
              type="button"
              disabled={busy || !backendOnline}
              onClick={() => onRunCompare(cmpBurst, cmpLimit, cmpWindow)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Compare All 5
            </button>
          </div>
        </div>

        {compareResult ? (
          <div className="space-y-4">
            <svg viewBox="0 0 600 185" className="h-48 w-full" role="img" aria-label="Algorithm comparison bar chart">
              {compareResult.results.map((r, idx) => {
                const colW = 110;
                const x = 35 + idx * colW;
                const barW = 34;
                const maxH = 120;
                const allowH = (r.allowed / compareResult.burstCount) * maxH;
                const rejH = (r.rejected / compareResult.burstCount) * maxH;
                return (
                  <g key={r.algorithm}>
                    <rect x={x} y={145 - allowH} width={barW} height={allowH} rx="3" fill="#10b981" />
                    <text
                      x={x + barW / 2}
                      y={140 - allowH}
                      textAnchor="middle"
                      fill="#6ee7b7"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {r.allowed}
                    </text>
                    <rect
                      x={x + barW + 4}
                      y={145 - rejH}
                      width={barW}
                      height={rejH}
                      rx="3"
                      fill="#f43f5e"
                    />
                    <text
                      x={x + barW + 4 + barW / 2}
                      y={140 - rejH}
                      textAnchor="middle"
                      fill="#fda4af"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {r.rejected}
                    </text>
                    <text
                      x={x + barW + 2}
                      y="162"
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="9"
                      fontFamily="sans-serif"
                    >
                      {r.displayName.replace("Sliding Window ", "SW ")}
                    </text>
                    <text
                      x={x + barW + 2}
                      y="175"
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      avg {r.avgLatencyMs.toFixed(1)}ms
                    </text>
                  </g>
                );
              })}
              <line x1="20" y1="145" x2="585" y2="145" stroke="#334155" strokeWidth="1" />
            </svg>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-3">Algorithm</th>
                    <th className="py-2 pr-3">Redis Type</th>
                    <th className="py-2 pr-3">Complexity</th>
                    <th className="py-2 pr-3">Allowed / Rej</th>
                    <th className="py-2">Outcome Timeline</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[11px]">
                  {compareResult.results.map((r) => (
                    <tr key={r.algorithm} className="border-b border-slate-800/60">
                      <td className="py-2 pr-3 font-sans font-medium text-slate-200">{r.displayName}</td>
                      <td className="py-2 pr-3 text-sky-300">{r.redisDataType}</td>
                      <td className="py-2 pr-3 text-slate-400">
                        {r.timeComplexity} / {r.spaceComplexity}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="text-emerald-400">{r.allowed}</span> /{" "}
                        <span className="text-rose-400">{r.rejected}</span>
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-0.5">
                          {r.outcomeTimeline.map((ok, i) => (
                            <span
                              key={i}
                              className={`h-3 w-2 rounded-[2px] ${ok ? "bg-emerald-400" : "bg-rose-500/80"}`}
                            />
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Run Compare All 5 to benchmark allowance behavior and latency.</p>
        )}
      </section>
    </div>
  );
}

function StatPill({
  label,
  value,
  tone = "slate",
}: {
  label: string;
  value: string;
  tone?: "slate" | "emerald" | "rose";
}) {
  const color =
    tone === "emerald"
      ? "text-emerald-300"
      : tone === "rose"
        ? "text-rose-300"
        : "text-slate-100";
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-0.5 font-mono text-xs font-semibold ${color}`}>{value}</div>
    </div>
  );
}
