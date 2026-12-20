"use client";

import { useState } from "react";
import { Clock, Flame, Layers, Play, ShieldCheck, ShieldOff } from "lucide-react";
import {
  NODE_ACCENT,
  PRIMARY_SHARDS,
  REGIONS,
  SKEW_PATTERNS,
  STRATEGY_META,
  formatMs,
} from "@/lib/constants";
import type {
  LabConfig,
  LookupResponse,
  ReplicationLagTestResponse,
  ScatterGatherResponse,
  ShardingStrategy,
  SkewPattern,
  SkewTestResponse,
} from "@/lib/types";
import { TracePanel } from "./TracePanel";

interface ExperimentsTabProps {
  config: LabConfig;
  onRunSkewTest: (payload: { count: number; pattern: SkewPattern }) => Promise<SkewTestResponse | null>;
  onRunLagTest: (payload: {
    userId: number;
    region: string;
    amount: number;
    lagMs: number;
  }) => Promise<ReplicationLagTestResponse | null>;
  onCreateOrder: (payload: {
    orderId: string;
    userId: number;
    region: string;
    amount: number;
    status: string;
  }) => Promise<{ order: { orderId: string; userId: number; region: string } } | null>;
  onLookupOrder: (params: {
    orderId: string;
    userId: number;
    region: string;
  }) => Promise<LookupResponse | null>;
  onScatterGather: (params: { region: string; limit: number }) => Promise<ScatterGatherResponse | null>;
}

interface CompareResult {
  targeted: LookupResponse;
  scatter: ScatterGatherResponse;
}

export function ExperimentsTab({
  config,
  onRunSkewTest,
  onRunLagTest,
  onCreateOrder,
  onLookupOrder,
  onScatterGather,
}: ExperimentsTabProps) {
  const [skewPattern, setSkewPattern] = useState<SkewPattern>("HOT_USER_RANGE");
  const [skewCount, setSkewCount] = useState("60");
  const [skewResult, setSkewResult] = useState<SkewTestResponse | null>(null);
  const [runningSkew, setRunningSkew] = useState(false);

  const [lagUserId, setLagUserId] = useState("9001");
  const [lagRegion, setLagRegion] = useState("EU");
  const [lagAmount, setLagAmount] = useState("75.50");
  const [lagMs, setLagMs] = useState("600");
  const [lagResult, setLagResult] = useState<ReplicationLagTestResponse | null>(null);
  const [runningLag, setRunningLag] = useState(false);

  const [cmpRegion, setCmpRegion] = useState("US");
  const [cmpLimit, setCmpLimit] = useState("20");
  const [cmpResult, setCmpResult] = useState<CompareResult | null>(null);
  const [runningCmp, setRunningCmp] = useState(false);

  async function handleSkew() {
    setRunningSkew(true);
    const count = Math.max(3, Math.min(300, Number.parseInt(skewCount, 10) || 60));
    const res = await onRunSkewTest({ count, pattern: skewPattern });
    if (res) setSkewResult(res);
    setRunningSkew(false);
  }

  async function handleLag() {
    setRunningLag(true);
    const res = await onRunLagTest({
      userId: Number.parseInt(lagUserId, 10) || 9001,
      region: lagRegion,
      amount: Number.parseFloat(lagAmount) || 75.5,
      lagMs: Math.max(50, Math.min(5000, Number.parseInt(lagMs, 10) || 600)),
    });
    if (res) setLagResult(res);
    setRunningLag(false);
  }

  async function handleCompare() {
    setRunningCmp(true);
    const orderId = `CMP-${Math.floor(Date.now() % 1_000_000)}`;
    const userId = 4242;
    const created = await onCreateOrder({
      orderId,
      userId,
      region: cmpRegion,
      amount: 99.0,
      status: "PAID",
    });
    if (created) {
      const targeted = await onLookupOrder({
        orderId: created.order.orderId,
        userId: created.order.userId,
        region: created.order.region,
      });
      const scatter = await onScatterGather({
        region: cmpRegion,
        limit: Math.max(1, Math.min(200, Number.parseInt(cmpLimit, 10) || 20)),
      });
      if (targeted && scatter) {
        setCmpResult({ targeted, scatter });
      }
    }
    setRunningCmp(false);
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Lab 1: Hot-Shard Skew */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Flame className="h-4 w-4 text-rose-400" />
              Lab 1 · Hot-Shard Skew Simulator
            </h2>
            <p className="text-[11px] text-slate-400">
              Inserts a real batch using active strategy ({config.strategy}) and compares theoretical balance across all 3 strategies.
            </p>
          </div>
          <button
            type="button"
            disabled={runningSkew}
            onClick={handleSkew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {runningSkew ? "Running batch…" : "Run Skew Test"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {SKEW_PATTERNS.map((p) => {
            const active = skewPattern === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSkewPattern(p.id)}
                className={`rounded-lg border p-2.5 text-left transition ${
                  active
                    ? "border-rose-500/50 bg-rose-500/10"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-semibold text-slate-100">{p.label}</div>
                <div className="mt-1 text-[10px] leading-relaxed text-slate-400">{p.description}</div>
              </button>
            );
          })}
          <label className="flex flex-col justify-center rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-[11px] text-slate-400">
            Batch Size (3–300 orders)
            <input
              type="number"
              min={3}
              max={300}
              value={skewCount}
              onChange={(e) => setSkewCount(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-rose-500 focus:outline-none"
            />
          </label>
        </div>

        {skewResult && (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200">
              {skewResult.summary}
              <span className="ml-2 font-mono text-[11px] text-slate-400">
                ({formatMs(skewResult.durationMs)})
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {skewResult.strategyComparisons.map((cmp) => {
                const isActive = cmp.strategy === skewResult.activeStrategy;
                const total = Math.max(1, Object.values(cmp.counts).reduce((a, b) => a + b, 0));
                const skewed = cmp.skewRatio >= 2;
                return (
                  <div
                    key={cmp.strategy}
                    className={`rounded-lg border p-3 ${
                      isActive ? "border-sky-500/50 bg-sky-500/5" : "border-slate-800 bg-slate-950/60"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {STRATEGY_META[cmp.strategy as ShardingStrategy]?.label ?? cmp.strategy}
                        {isActive && (
                          <span className="ml-1.5 rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] text-sky-300">
                            ACTIVE
                          </span>
                        )}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          skewed ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {cmp.skewRatio.toFixed(2)}×
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {PRIMARY_SHARDS.map((shardId) => {
                        const c = cmp.counts[shardId] ?? 0;
                        const pct = (c / total) * 100;
                        return (
                          <div key={shardId} className="space-y-0.5">
                            <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                              <span>{shardId}</span>
                              <span>
                                {c} ({pct.toFixed(0)}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full ${NODE_ACCENT[shardId].bar}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      hot: {cmp.hottestShard} · σ={cmp.stdDev.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Lab 2: Replication Lag & RYOW */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Clock className="h-4 w-4 text-amber-400" />
              Lab 2 · Stale-Read Replication Lag (RYOW OFF vs ON)
            </h2>
            <p className="text-[11px] text-slate-400">
              Commits a write to primary, immediately reads with RYOW OFF and ON, then polls replica-0 until caught up.
            </p>
          </div>
          <button
            type="button"
            disabled={runningLag}
            onClick={handleLag}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {runningLag ? "Waiting for replica…" : "Run Lag Experiment"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="text-[11px] text-slate-400">
            User ID
            <input
              type="number"
              value={lagUserId}
              onChange={(e) => setLagUserId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="text-[11px] text-slate-400">
            Region
            <select
              value={lagRegion}
              onChange={(e) => setLagRegion(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] text-slate-400">
            Amount ($)
            <input
              type="number"
              step="0.01"
              value={lagAmount}
              onChange={(e) => setLagAmount(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="text-[11px] text-slate-400">
            Injected Lag (50–5000ms)
            <input
              type="number"
              min={50}
              max={5000}
              step={50}
              value={lagMs}
              onChange={(e) => setLagMs(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
        </div>

        {lagResult && (
          <div className="mt-4 space-y-3 border-t border-slate-800 pt-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200">
              {lagResult.summary}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div
                className={`rounded-lg border p-3 ${
                  lagResult.immediateReadWithoutRyow.staleReadDetected
                    ? "border-rose-500/40 bg-rose-500/10"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <ShieldOff className="h-4 w-4" />
                  RYOW OFF (replica-0)
                </div>
                <div className="mt-2 font-mono text-sm font-bold text-slate-100">
                  {lagResult.immediateReadWithoutRyow.staleReadDetected
                    ? "STALE MISS"
                    : lagResult.immediateReadWithoutRyow.found
                      ? "FOUND"
                      : "MISS"}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                  servedBy: {lagResult.immediateReadWithoutRyow.servedBy} ·{" "}
                  {formatMs(lagResult.immediateReadWithoutRyow.latencyMs)}
                </div>
              </div>

              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  RYOW ON (pinned primary)
                </div>
                <div className="mt-2 font-mono text-sm font-bold text-slate-100">
                  {lagResult.immediateReadWithRyow.found ? "FRESH HIT" : "MISS"}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                  servedBy: {lagResult.immediateReadWithRyow.servedBy} ·{" "}
                  {formatMs(lagResult.immediateReadWithRyow.latencyMs)}
                </div>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <div className="text-xs font-semibold text-amber-300">Replica Catch-Up</div>
                <div className="mt-2 font-mono text-sm font-bold text-slate-100 tabular-nums">
                  {lagResult.replicaCaughtUp ? `Synced in ${lagResult.catchUpObservedMs}ms` : "Still Lagging"}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  order: {lagResult.orderId} · primary: {lagResult.primaryShard}
                </div>
              </div>
            </div>
            <TracePanel title="Replication Lag Trace" steps={lagResult.steps} />
          </div>
        )}
      </div>

      {/* Lab 3: Targeted vs Scatter-Gather */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers className="h-4 w-4 text-cyan-400" />
              Lab 3 · Targeted Lookup vs Scatter-Gather Benchmark
            </h2>
            <p className="text-[11px] text-slate-400">
              Writes one order, runs a single-shard lookup by key, then runs a parallel 3-shard scatter-gather filtering by region.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cmpRegion}
              onChange={(e) => setCmpRegion(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-100"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={200}
              value={cmpLimit}
              onChange={(e) => setCmpLimit(e.target.value)}
              className="w-20 rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-100"
              aria-label="Scatter limit"
            />
            <button
              type="button"
              disabled={runningCmp}
              onClick={handleCompare}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {runningCmp ? "Benchmarking…" : "Run Comparison"}
            </button>
          </div>
        </div>

        {cmpResult && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 md:grid-cols-2">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <div className="text-xs font-semibold text-emerald-300">Targeted Lookup (1 Node)</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
                {formatMs(cmpResult.targeted.latencyMs)}
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-400">
                servedBy={cmpResult.targeted.servedBy} · expected={cmpResult.targeted.expectedPrimaryShard} ·{" "}
                {cmpResult.targeted.staleReadDetected ? "STALE" : cmpResult.targeted.order ? "HIT" : "MISS"}
              </p>
            </div>
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3">
              <div className="text-xs font-semibold text-cyan-300">
                Scatter-Gather ({cmpResult.scatter.shardsQueried} Shards Parallel)
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
                {formatMs(cmpResult.scatter.latencyMs)}
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                scanned={cmpResult.scatter.totalRowsScanned} · returned={cmpResult.scatter.rowsReturned} · tail={formatMs(cmpResult.scatter.slowestShardLatencyMs)}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
