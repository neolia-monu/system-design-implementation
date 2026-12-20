"use client";

import { useState } from "react";
import { Flame, Scale, ShieldAlert, Zap } from "lucide-react";
import { NODE_COLORS } from "@/lib/constants";
import { formatMs } from "@/lib/format";
import type {
  FailoverExperimentResponse,
  NodeDto,
  SkewDemoResponse,
  TrafficBurstResponse,
} from "@/lib/types";

interface ChaosLabsTabProps {
  apiOnline: boolean;
  nodes: NodeDto[];
  busyAction: string | null;
  burstResult: TrafficBurstResponse | null;
  failoverResult: FailoverExperimentResponse | null;
  skewResult: SkewDemoResponse | null;
  onRunBurst: (payload: {
    count: number;
    concurrency: number;
    clientIpMode: "RANDOM" | "FIXED";
    fixedClientIp: string;
  }) => void;
  onRunFailover: (payload: {
    downNodeId: string;
    requestCount: number;
    restoreAfter: boolean;
    triggerViaErrorRate: boolean;
  }) => void;
  onRunSkewDemo: (payload: {
    mode: "WEIGHTED" | "LEAST_CONNECTIONS";
    count: number;
    concurrency: number;
  }) => void;
}

function MiniDistBars({
  distribution,
  total,
}: {
  distribution: Record<string, number>;
  total: number;
}) {
  const entries = Object.entries(distribution);
  return (
    <div className="space-y-2">
      {entries.map(([nodeId, count]) => {
        const pct = total > 0 ? (count * 100) / total : 0;
        const palette = NODE_COLORS[nodeId] ?? NODE_COLORS["node-1"];
        return (
          <div key={nodeId} className="space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className={palette.text}>{nodeId}</span>
              <span className="text-slate-300 tabular-nums">
                {count} ({pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${palette.bar}`}
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ChaosLabsTab({
  apiOnline,
  nodes,
  busyAction,
  burstResult,
  failoverResult,
  skewResult,
  onRunBurst,
  onRunFailover,
  onRunSkewDemo,
}: ChaosLabsTabProps) {
  const [burstCount, setBurstCount] = useState(30);
  const [concurrency, setConcurrency] = useState(6);
  const [clientIpMode, setClientIpMode] = useState<"RANDOM" | "FIXED">("RANDOM");
  const [fixedIp, setFixedIp] = useState("203.0.113.42");

  const [downNodeId, setDownNodeId] = useState("node-2");
  const [failoverReqs, setFailoverReqs] = useState(12);
  const [restoreAfter, setRestoreAfter] = useState(true);
  const [triggerViaErrorRate, setTriggerViaErrorRate] = useState(true);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      {/* Lab 1: Traffic Burst & IP Hash Stickiness */}
      <section className="flex flex-col rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            1. Traffic Burst Lab
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Fire concurrent bursts with RANDOM vs FIXED client IPs to demonstrate even spreading vs IP Hash / Redis sticky affinity.
        </p>

        <div className="mt-4 space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] text-slate-400">
                Requests
              </span>
              <input
                type="number"
                min={1}
                max={200}
                value={burstCount}
                onChange={(e) => setBurstCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] text-slate-400">
                Concurrency
              </span>
              <input
                type="number"
                min={1}
                max={25}
                value={concurrency}
                onChange={(e) => setConcurrency(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setClientIpMode("RANDOM")}
              className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                clientIpMode === "RANDOM"
                  ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              RANDOM IPs
            </button>
            <button
              type="button"
              onClick={() => setClientIpMode("FIXED")}
              className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                clientIpMode === "FIXED"
                  ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              FIXED IP (Sticky)
            </button>
          </div>

          {clientIpMode === "FIXED" ? (
            <input
              type="text"
              value={fixedIp}
              onChange={(e) => setFixedIp(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            />
          ) : null}

          <button
            type="button"
            disabled={!apiOnline || busyAction === "lab-burst"}
            onClick={() =>
              onRunBurst({
                count: burstCount,
                concurrency,
                clientIpMode,
                fixedClientIp: fixedIp,
              })
            }
            className="w-full rounded-lg border border-sky-500/50 bg-sky-500/20 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 cursor-pointer disabled:opacity-50"
          >
            {busyAction === "lab-burst" ? "Running Burst..." : "Run Traffic Burst"}
          </button>
        </div>

        {burstResult ? (
          <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="text-sky-300">{burstResult.algorithm}</span>
              <span className="text-slate-400">
                {burstResult.succeeded} OK / {burstResult.failed} err · avg{" "}
                {formatMs(burstResult.avgLatencyMs)} · p95{" "}
                {formatMs(burstResult.p95LatencyMs)}
              </span>
            </div>
            <MiniDistBars
              distribution={burstResult.distribution}
              total={burstResult.totalRequests}
            />
          </div>
        ) : null}
      </section>

      {/* Lab 2: Failover & Circuit Breaker Trip */}
      <section className="flex flex-col rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            2. Failover &amp; Circuit Breaker Lab
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Either inject 100% errors to trip Resilience4j from CLOSED → OPEN, or mark a node DOWN to observe zero-drop failover routing.
        </p>

        <div className="mt-4 space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] text-slate-400">
                Target Node
              </span>
              <select
                value={downNodeId}
                onChange={(e) => setDownNodeId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
              >
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.id} (:{n.port})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] text-slate-400">
                Burst Size
              </span>
              <input
                type="number"
                min={4}
                max={60}
                value={failoverReqs}
                onChange={(e) => setFailoverReqs(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={triggerViaErrorRate}
              onChange={(e) => setTriggerViaErrorRate(e.target.checked)}
              className="accent-rose-500"
            />
            Inject 100% errors (trips Resilience4j CB OPEN)
          </label>

          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={restoreAfter}
              onChange={(e) => setRestoreAfter(e.target.checked)}
              className="accent-emerald-500"
            />
            Restore node settings after experiment
          </label>

          <button
            type="button"
            disabled={!apiOnline || busyAction === "lab-failover"}
            onClick={() =>
              onRunFailover({
                downNodeId,
                requestCount: failoverReqs,
                restoreAfter,
                triggerViaErrorRate,
              })
            }
            className="w-full rounded-lg border border-rose-500/50 bg-rose-500/20 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 cursor-pointer disabled:opacity-50"
          >
            {busyAction === "lab-failover"
              ? "Simulating Failover..."
              : "Run Failover Experiment"}
          </button>
        </div>

        {failoverResult ? (
          <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                Before: {failoverResult.circuitStateBefore}
              </span>
              <span className="text-slate-500">→</span>
              <span
                className={`rounded px-1.5 py-0.5 font-bold ${
                  failoverResult.circuitStateDuring === "OPEN"
                    ? "bg-rose-500/20 text-rose-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                During: {failoverResult.circuitStateDuring}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-amber-300">
                {failoverResult.failoverRetries} retries
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-300">
              {failoverResult.summary}
            </p>
            <div className="text-[10px] font-mono uppercase text-slate-500">
              During Failure Distribution
            </div>
            <MiniDistBars
              distribution={failoverResult.duringDistribution}
              total={failoverResult.requestCount}
            />
          </div>
        ) : null}
      </section>

      {/* Lab 3: Weighted & Least-Connections Skew Demo */}
      <section className="flex flex-col rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            3. Weighted &amp; LC Skew Demo
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          One-click proofs of Nginx Smooth WRR (weights 1:2:5) and Least Connections slow-node avoidance (180ms delay on node-1).
        </p>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            disabled={!apiOnline || busyAction === "lab-skew-wrr"}
            onClick={() =>
              onRunSkewDemo({ mode: "WEIGHTED", count: 24, concurrency: 4 })
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/15 py-2.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 cursor-pointer disabled:opacity-50"
          >
            <Scale className="h-3.5 w-3.5" />
            {busyAction === "lab-skew-wrr"
              ? "Running Weighted Skew..."
              : "Run Weighted Skew (1 : 2 : 5)"}
          </button>

          <button
            type="button"
            disabled={!apiOnline || busyAction === "lab-skew-lc"}
            onClick={() =>
              onRunSkewDemo({
                mode: "LEAST_CONNECTIONS",
                count: 24,
                concurrency: 8,
              })
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
          >
            <Flame className="h-3.5 w-3.5" />
            {busyAction === "lab-skew-lc"
              ? "Running LC Slow-Node Demo..."
              : "Run LC Slow-Node Demo (180ms node-1)"}
          </button>
        </div>

        {skewResult ? (
          <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="text-violet-300 font-semibold">
                {skewResult.algorithm}
              </span>
              <span className="text-slate-400">
                avg {formatMs(skewResult.avgLatencyMs)} · p95{" "}
                {formatMs(skewResult.p95LatencyMs)}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-300">
              {skewResult.explanation}
            </p>
            <MiniDistBars
              distribution={skewResult.distribution}
              total={skewResult.totalRequests}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
