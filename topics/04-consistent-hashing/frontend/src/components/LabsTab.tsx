"use client";

import { useState } from "react";
import { BarChart3, Flame, Play, TrendingDown } from "lucide-react";
import type {
  CompareRebalanceResponse,
  HotKeyDemoResponse,
  RebalanceScenario,
  VNodeSweepResponse,
} from "@/lib/types";
import { shardColor } from "@/lib/api";

interface LabsTabProps {
  defaultVnodes: number;
  defaultSaltBuckets: number;
  busyAction: string | null;
  compareResult: CompareRebalanceResponse | null;
  sweepResult: VNodeSweepResponse | null;
  hotKeyResult: HotKeyDemoResponse | null;
  onCompareRebalance: (keyCount: number, vnodes: number) => Promise<void>;
  onVnodeSweep: (keyCount: number) => Promise<void>;
  onHotKeyDemo: (key: string, requests: number, saltBuckets: number) => Promise<void>;
}

function ScenarioCard({ scenario }: { scenario: RebalanceScenario }) {
  const maxPct = Math.max(scenario.consistentMovePercent, scenario.moduloMovePercent, 100);
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-slate-100">{scenario.label}</div>
          <div className="font-mono text-[10px] text-slate-400">{scenario.transition}</div>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
          -{scenario.savingsPercentPoints.toFixed(1)} pp saved
        </span>
      </div>

      <div className="mt-4 space-y-2.5 font-mono text-[11px]">
        <div>
          <div className="mb-1 flex justify-between text-sky-300">
            <span>Consistent Hash</span>
            <span className="tabular-nums">
              {scenario.consistentMoved} / {scenario.totalKeys} (
              {scenario.consistentMovePercent.toFixed(1)}%)
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded bg-slate-900">
            <div
              className="h-full rounded bg-sky-500 transition-all duration-300"
              style={{ width: `${(scenario.consistentMovePercent / maxPct) * 100}%` }}
            />
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            Theory ≈ {scenario.theoreticalConsistentPercent.toFixed(1)}%
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-rose-300">
            <span>Modulo Hash</span>
            <span className="tabular-nums">
              {scenario.moduloMoved} / {scenario.totalKeys} (
              {scenario.moduloMovePercent.toFixed(1)}%)
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded bg-slate-900">
            <div
              className="h-full rounded bg-rose-500 transition-all duration-300"
              style={{ width: `${(scenario.moduloMovePercent / maxPct) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function VNodeSweepChart({ data }: { data: VNodeSweepResponse }) {
  const W = 640;
  const H = 220;
  const PAD = { top: 20, right: 24, bottom: 36, left: 48 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const maxCv = Math.max(10, ...data.points.map((p) => p.coefficientOfVariationPercent));
  const maxStd = Math.max(1, ...data.points.map((p) => p.stdDev));

  const xAt = (idx: number) =>
    data.points.length <= 1 ? PAD.left : PAD.left + (idx / (data.points.length - 1)) * plotW;
  const yCv = (cv: number) => PAD.top + plotH - (cv / (maxCv * 1.1)) * plotH;
  const yStd = (std: number) => PAD.top + plotH - (std / (maxStd * 1.1)) * plotH;

  const cvPath = data.points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yCv(p.coefficientOfVariationPercent).toFixed(1)}`)
    .join(" ");
  const stdPath = data.points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yStd(p.stdDev).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[420px]">
        {/* Horizontal grid */}
        {yTicks.map((t) => {
          const y = PAD.top + plotH - t * plotH;
          const label = ((maxStd * 1.1) * t).toFixed(0);
          return (
            <g key={t}>
              <line
                x1={PAD.left}
                y1={y}
                x2={W - PAD.right}
                y2={y}
                stroke="#1e293b"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fill="#64748b"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Area under StdDev */}
        <path
          d={`${stdPath} L ${xAt(data.points.length - 1).toFixed(1)} ${PAD.top + plotH} L ${PAD.left} ${PAD.top + plotH} Z`}
          fill="#38bdf8"
          fillOpacity={0.1}
        />

        {/* StdDev line */}
        <path
          d={stdPath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {/* CV% dashed line */}
        <path
          d={cvPath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={1.8}
          strokeDasharray="5 4"
          strokeLinejoin="round"
        />

        {/* Data points & X labels */}
        {data.points.map((p, i) => {
          const x = xAt(i);
          const y = yStd(p.stdDev);
          return (
            <g key={p.vnodesPerNode}>
              <circle
                cx={x}
                cy={y}
                r={4}
                fill="#38bdf8"
                stroke="#090d16"
                strokeWidth={1.5}
              />
              <text
                x={x}
                y={y - 10}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                {p.stdDev.toFixed(0)}
              </text>
              <text
                x={x}
                y={H - 12}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {p.vnodesPerNode}
              </text>
            </g>
          );
        })}

        <text
          x={W / 2}
          y={H - 0}
          textAnchor="middle"
          fill="#64748b"
          fontSize="10"
        >
          Virtual Nodes per Physical Shard
        </text>
      </svg>
    </div>
  );
}

export function LabsTab({
  defaultVnodes,
  defaultSaltBuckets,
  busyAction,
  compareResult,
  sweepResult,
  hotKeyResult,
  onCompareRebalance,
  onVnodeSweep,
  onHotKeyDemo,
}: LabsTabProps) {
  const [compareKeys, setCompareKeys] = useState(1000);
  const [compareVnodes, setCompareVnodes] = useState(defaultVnodes);
  const [sweepKeys, setSweepKeys] = useState(2000);
  const [hotKey, setHotKey] = useState("celebrity:viral_post");
  const [hotRequests, setHotRequests] = useState(200);
  const [hotBuckets, setHotBuckets] = useState(defaultSaltBuckets);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Lab 1: Consistent vs Modulo Rebalance */}
      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <BarChart3 className="h-4 w-4 text-sky-400" />
              <span>Lab 1 · Consistent Hashing vs Modulo Rebalance</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Measures exact key movement when adding or removing the 4th shard across identical keys
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] text-slate-400">Keys</label>
              <input
                type="number"
                min={10}
                max={5000}
                value={compareKeys}
                onChange={(e) =>
                  setCompareKeys(Math.max(10, Math.min(5000, Number(e.target.value) || 100)))
                }
                className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">VNodes</label>
              <input
                type="number"
                min={1}
                max={200}
                value={compareVnodes}
                onChange={(e) =>
                  setCompareVnodes(Math.max(1, Math.min(200, Number(e.target.value) || 50)))
                }
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              disabled={busyAction !== null}
              onClick={() => void onCompareRebalance(compareKeys, compareVnodes)}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyAction === "compare" ? "Running…" : "Run Comparison"}
            </button>
          </div>
        </div>

        {compareResult ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ScenarioCard scenario={compareResult.addFourthNode} />
              <ScenarioCard scenario={compareResult.removeFourthNode} />
            </div>
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300">
              {compareResult.summary}
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
            Click <span className="font-semibold text-slate-300">Run Comparison</span> to
            simulate 3→4 and 4→3 transitions under Consistent Hashing vs Modulo Hashing.
          </div>
        )}
      </section>

      {/* Lab 2: VNode Sweep */}
      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <TrendingDown className="h-4 w-4 text-emerald-400" />
              <span>Lab 2 · Virtual Node Count vs Key Skew (StdDev Curve)</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Sweeps vnodes/node from 1 to 200 showing standard deviation (solid cyan) and CV% (dashed amber)
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] text-slate-400">Keys (50–10000)</label>
              <input
                type="number"
                min={50}
                max={10000}
                value={sweepKeys}
                onChange={(e) =>
                  setSweepKeys(Math.max(50, Math.min(10000, Number(e.target.value) || 1000)))
                }
                className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              disabled={busyAction !== null}
              onClick={() => void onVnodeSweep(sweepKeys)}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyAction === "sweep" ? "Sweeping…" : "Run VNode Sweep"}
            </button>
          </div>
        </div>

        {sweepResult ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {sweepResult.keyCount.toLocaleString()} keys across{" "}
                  {sweepResult.activeShardCount} active shards
                </span>
                <div className="flex items-center gap-3 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-sky-300">
                    <span className="h-0.5 w-3 bg-sky-400" /> StdDev
                  </span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <span className="h-0.5 w-3 border-t border-dashed border-amber-400" /> CV%
                  </span>
                </div>
              </div>
              <VNodeSweepChart data={sweepResult} />
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-800 bg-slate-900 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">VNodes/Node</th>
                    <th className="px-3 py-2">Total VNodes</th>
                    <th className="px-3 py-2">StdDev</th>
                    <th className="px-3 py-2">CV %</th>
                    <th className="px-3 py-2">Min / Max</th>
                    <th className="px-3 py-2">Skew Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 tabular-nums">
                  {sweepResult.points.map((pt) => (
                    <tr key={pt.vnodesPerNode} className="hover:bg-slate-900/50">
                      <td className="px-3 py-1.5 font-semibold text-sky-300">
                        {pt.vnodesPerNode}
                      </td>
                      <td className="px-3 py-1.5 text-slate-300">{pt.totalVirtualNodes}</td>
                      <td className="px-3 py-1.5 text-slate-200">{pt.stdDev.toFixed(1)}</td>
                      <td className="px-3 py-1.5 text-amber-300">
                        {pt.coefficientOfVariationPercent.toFixed(1)}%
                      </td>
                      <td className="px-3 py-1.5 text-slate-400">
                        {pt.minKeys} / {pt.maxKeys}
                      </td>
                      <td className="px-3 py-1.5 text-purple-300">
                        {pt.skewRatio.toFixed(2)}×
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300">
              {sweepResult.summary}
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
            Click <span className="font-semibold text-slate-300">Run VNode Sweep</span> to
            plot how balance improves from 1 to 200 virtual nodes per shard.
          </div>
        )}
      </section>

      {/* Lab 3: Hot-Key Salting */}
      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Flame className="h-4 w-4 text-amber-400" />
              <span>Lab 3 · Hot-Key Salting Demo</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Compares hammering a single viral key directly (100% on one shard) vs salting across buckets
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] text-slate-400">Hot Key</label>
              <input
                value={hotKey}
                onChange={(e) => setHotKey(e.target.value)}
                className="w-40 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Requests</label>
              <input
                type="number"
                min={10}
                max={1000}
                value={hotRequests}
                onChange={(e) =>
                  setHotRequests(Math.max(10, Math.min(1000, Number(e.target.value) || 100)))
                }
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Buckets</label>
              <input
                type="number"
                min={2}
                max={8}
                value={hotBuckets}
                onChange={(e) =>
                  setHotBuckets(Math.max(2, Math.min(8, Number(e.target.value) || 4)))
                }
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              disabled={busyAction !== null}
              onClick={() =>
                void onHotKeyDemo(hotKey.trim() || "celebrity:viral_post", hotRequests, hotBuckets)
              }
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyAction === "hotkey" ? "Simulating…" : "Run Hot-Key Demo"}
            </button>
          </div>
        </div>

        {hotKeyResult ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {(
              [
                {
                  title: "Unsalted (All Traffic → 1 Shard)",
                  dist: hotKeyResult.unsaltedDistribution,
                  peak: hotKeyResult.unsaltedPeakPercent,
                  accent: "text-rose-300",
                },
                {
                  title: `Salted (${hotKeyResult.saltBuckets} Buckets · ${hotKeyResult.reductionFactor.toFixed(2)}× peak reduction)`,
                  dist: hotKeyResult.saltedDistribution,
                  peak: hotKeyResult.saltedPeakPercent,
                  accent: "text-emerald-300",
                },
              ] as const
            ).map((panel) => (
              <div
                key={panel.title}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-100">{panel.title}</span>
                  <span className={`font-mono font-semibold ${panel.accent}`}>
                    peak {panel.peak.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {Object.entries(panel.dist).map(([shardId, count]) => {
                    const pct =
                      hotKeyResult.totalRequests > 0
                        ? (count / hotKeyResult.totalRequests) * 100
                        : 0;
                    const c = shardColor(shardId);
                    return (
                      <div key={shardId} className="grid grid-cols-12 items-center gap-2 font-mono text-[11px]">
                        <span className="col-span-3" style={{ color: c }}>
                          {shardId}
                        </span>
                        <div className="col-span-6 h-3 overflow-hidden rounded bg-slate-900">
                          <div
                            className="h-full rounded transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: c }}
                          />
                        </div>
                        <span className="col-span-3 text-right text-slate-300 tabular-nums">
                          {count} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
            Click <span className="font-semibold text-slate-300">Run Hot-Key Demo</span> to
            see how salting breaks a single hot shard bottleneck.
          </div>
        )}
      </section>
    </div>
  );
}
