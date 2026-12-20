"use client";

import { useState } from "react";
import {
  Play,
  Power,
  RefreshCw,
  Send,
  ShieldAlert,
  Sliders,
  Zap,
} from "lucide-react";
import { ALGORITHMS, NODE_COLORS } from "@/lib/constants";
import { formatMs } from "@/lib/format";
import type {
  CircuitState,
  LabConfig,
  LoadBalancingAlgorithm,
  NodeDto,
  ProxyTraceResponse,
  UpdateNodeRequest,
} from "@/lib/types";
import { TopologyDiagram } from "./TopologyDiagram";

interface TopologyControlsTabProps {
  apiOnline: boolean;
  config: LabConfig | null;
  nodes: NodeDto[];
  lastTrace: ProxyTraceResponse | null;
  activeNodeId: string | null;
  busyAction: string | null;
  onSelectAlgorithm: (algo: LoadBalancingAlgorithm) => void;
  onToggleSticky: () => void;
  onUpdateNode: (id: string, patch: UpdateNodeRequest) => void;
  onSendSingle: (clientIp: string, path: string) => void;
  onSendQuickBurst: (count: number, clientIpMode: "RANDOM" | "FIXED", fixedIp: string) => void;
}

function circuitPillStyle(state: CircuitState) {
  if (state === "OPEN") {
    return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  }
  if (state === "HALF_OPEN") {
    return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  }
  return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
}

export function TopologyControlsTab({
  apiOnline,
  config,
  nodes,
  lastTrace,
  activeNodeId,
  busyAction,
  onSelectAlgorithm,
  onToggleSticky,
  onUpdateNode,
  onSendSingle,
  onSendQuickBurst,
}: TopologyControlsTabProps) {
  const [clientIp, setClientIp] = useState("203.0.113.42");
  const [path, setPath] = useState("/api/work");
  const [burstMode, setBurstMode] = useState<"RANDOM" | "FIXED">("RANDOM");

  const activeAlgo = config?.algorithm ?? "ROUND_ROBIN";

  return (
    <div className="space-y-4">
      <TopologyDiagram
        nodes={nodes}
        algorithm={activeAlgo}
        activeNodeId={activeNodeId}
        lastClientIp={lastTrace?.clientIp ?? clientIp}
        lastLatencyMs={lastTrace?.latencyMs ?? null}
        stickySessionsEnabled={config?.stickySessionsEnabled ?? false}
        circuitBreakerEnabled={config?.circuitBreakerEnabled ?? true}
      />

      {/* Algorithm Selector (5 cards) */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Load Balancing Strategy
            </h2>
          </div>

          <button
            type="button"
            disabled={!apiOnline || busyAction === "toggle-sticky"}
            onClick={onToggleSticky}
            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              config?.stickySessionsEnabled
                ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                : "border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Redis Sticky Sessions:</span>
            <span>{config?.stickySessionsEnabled ? "ON" : "OFF"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-5">
          {ALGORITHMS.map((algo) => {
            const selected = activeAlgo === algo.id;
            return (
              <button
                key={algo.id}
                type="button"
                disabled={!apiOnline}
                onClick={() => onSelectAlgorithm(algo.id)}
                className={`group flex flex-col rounded-xl border p-3 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  selected
                    ? "border-sky-500/70 bg-sky-500/10 shadow-[0_0_20px_rgba(56,189,248,0.12)]"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-bold ${
                      selected ? "text-sky-300" : "text-slate-200"
                    }`}
                  >
                    {algo.label}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                      selected
                        ? "bg-sky-500/20 text-sky-200"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {algo.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                  {algo.description}
                </p>
                <p className="mt-auto pt-2 font-mono text-[10px] text-slate-500">
                  Best: {algo.bestFor}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Per-node Control Cards */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {nodes.map((node) => {
          const palette = NODE_COLORS[node.id] ?? NODE_COLORS["node-1"];
          return (
            <div
              key={node.id}
              className={`rounded-xl border p-4 transition-colors ${
                node.healthy
                  ? "border-slate-800/90 bg-slate-900/70"
                  : "border-rose-500/40 bg-rose-950/20"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                        node.healthy ? palette.bar : "bg-rose-500"
                      }`}
                    />
                    <h3 className="font-mono text-sm font-bold text-slate-100">
                      {node.id}
                    </h3>
                    <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      :{node.port} · {node.zone}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-semibold ${circuitPillStyle(
                        node.circuitState
                      )}`}
                    >
                      CB: {node.circuitState}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 ${
                        node.containerUp
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                      }`}
                    >
                      Container {node.containerUp ? "UP" : "DOWN"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {node.circuitState !== "CLOSED" ? (
                    <button
                      type="button"
                      disabled={!apiOnline}
                      onClick={() =>
                        onUpdateNode(node.id, { resetCircuitBreaker: true })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                      title="Reset Resilience4j circuit breaker to CLOSED"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reset CB
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={!apiOnline}
                    onClick={() =>
                      onUpdateNode(node.id, {
                        simulatedDown: !node.simulatedDown,
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      node.simulatedDown
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {node.simulatedDown ? "Bring UP" : "Sim DOWN"}
                  </button>
                </div>
              </div>

              {/* Node sliders */}
              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">Weight (WRR)</span>
                    <span className="font-semibold text-sky-300 tabular-nums">
                      {node.weight}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={node.weight}
                    disabled={!apiOnline}
                    onChange={(e) =>
                      onUpdateNode(node.id, { weight: Number(e.target.value) })
                    }
                    className="telemetry-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">Artificial Delay</span>
                    <span className="font-semibold text-amber-300 tabular-nums">
                      {node.artificialDelayMs} ms
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={25}
                    value={node.artificialDelayMs}
                    disabled={!apiOnline}
                    onChange={(e) =>
                      onUpdateNode(node.id, {
                        artificialDelayMs: Number(e.target.value),
                      })
                    }
                    className="telemetry-slider w-full"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">Error Rate Injection</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        node.errorRatePercent > 0
                          ? "text-rose-400"
                          : "text-slate-300"
                      }`}
                    >
                      {node.errorRatePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={10}
                    value={node.errorRatePercent}
                    disabled={!apiOnline}
                    onChange={(e) =>
                      onUpdateNode(node.id, {
                        errorRatePercent: Number(e.target.value),
                      })
                    }
                    className="telemetry-slider w-full"
                  />
                </div>
              </div>

              {/* Compact telemetry footer */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 p-2 font-mono text-[10px]">
                <div>
                  <div className="text-slate-500">Requests</div>
                  <div className="mt-0.5 text-slate-200 font-semibold tabular-nums">
                    {node.totalRequests}
                    {node.failedRequests > 0 ? (
                      <span className="ml-1 text-rose-400">
                        ({node.failedRequests} err)
                      </span>
                    ) : null}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Active Conn</div>
                  <div className="mt-0.5 text-sky-300 font-semibold tabular-nums">
                    {node.activeConnections}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Avg / P95</div>
                  <div className="mt-0.5 text-emerald-300 font-semibold tabular-nums">
                    {formatMs(node.avgLatencyMs)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Send Request / Burst + Live Proxy Trace Viewer */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Controls */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Traffic Dispatch
            </h2>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-400">
                Client IP Address (used by IP Hash & Redis Sticky)
              </label>
              <input
                type="text"
                value={clientIp}
                onChange={(e) => setClientIp(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                placeholder="203.0.113.42"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] text-slate-400">
                Target Path (proxied to Nginx container)
              </label>
              <input
                type="text"
                value={path}
                onChange={(e) => setPath(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                placeholder="/api/work"
              />
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400">Burst IP Mode:</span>
              <button
                type="button"
                onClick={() => setBurstMode("RANDOM")}
                className={`rounded-md border px-2 py-0.5 cursor-pointer ${
                  burstMode === "RANDOM"
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                    : "border-slate-700 bg-slate-800/60 text-slate-400"
                }`}
              >
                RANDOM
              </button>
              <button
                type="button"
                onClick={() => setBurstMode("FIXED")}
                className={`rounded-md border px-2 py-0.5 cursor-pointer ${
                  burstMode === "FIXED"
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                    : "border-slate-700 bg-slate-800/60 text-slate-400"
                }`}
              >
                FIXED
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={!apiOnline || busyAction === "send-one"}
                onClick={() => onSendSingle(clientIp, path)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/30 cursor-pointer disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Send 1 Request
              </button>
              <button
                type="button"
                disabled={!apiOnline || busyAction === "send-burst"}
                onClick={() => onSendQuickBurst(12, burstMode, clientIp)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                Send Burst (12)
              </button>
            </div>
          </div>
        </div>

        {/* Live Proxy Trace */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Live Proxy Trace Viewer
              </h2>
            </div>
            {lastTrace ? (
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span
                  className={`rounded px-1.5 py-0.5 font-semibold ${
                    lastTrace.statusCode < 400
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  HTTP {lastTrace.statusCode}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">
                  {lastTrace.selectedNode}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                  {lastTrace.latencyMs}ms
                </span>
                {lastTrace.retries > 0 ? (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
                    {lastTrace.retries} retr{lastTrace.retries === 1 ? "y" : "ies"}
                  </span>
                ) : null}
                {lastTrace.stickyHit ? (
                  <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-cyan-300">
                    STICKY HIT
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {!lastTrace ? (
            <p className="mt-6 rounded-lg border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center font-mono text-xs text-slate-500">
              Click &ldquo;Send 1 Request&rdquo; to inspect the full routing, circuit-breaker, and Nginx upstream trace.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="space-y-1.5">
                {lastTrace.steps.map((step, idx) => (
                  <div
                    key={`${step.stage}-${idx}`}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-slate-950/80 px-3 py-1.5 font-mono text-[11px]"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-0.5 rounded px-1.5 py-0.2 text-[9px] font-bold ${
                          step.status === "OK" || step.status === "HIT"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : step.status === "OPEN" || step.status === "EVICT"
                            ? "bg-amber-500/20 text-amber-300"
                            : step.status === "MISS"
                            ? "bg-slate-800 text-slate-400"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {step.stage}
                      </span>
                      <span className="text-slate-300">{step.detail}</span>
                    </div>
                    <span className="shrink-0 text-slate-500 tabular-nums">
                      {step.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#050810] p-2.5">
                <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Upstream Nginx Response Body
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] text-emerald-300">
                  {JSON.stringify(lastTrace.upstreamBody, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
