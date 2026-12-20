"use client";

import {
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCcw,
  Send,
  ShieldCheck,
  ShieldOff,
  Sliders,
  Unlock,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import type {
  LockConfigDto,
  LockMode,
  LockStateResponse,
  NodeHealthStatus,
  OperationTrace,
  WorkerSession,
} from "@/lib/types";
import { QuorumDiagram } from "./QuorumDiagram";

interface PlaygroundTabProps {
  config: LockConfigDto | null;
  nodes: NodeHealthStatus[];
  lockState: LockStateResponse | null;
  resourceKey: string;
  onResourceKeyChange: (key: string) => void;
  workerA: WorkerSession;
  workerB: WorkerSession;
  onWorkerChange: (
    owner: "worker-A" | "worker-B",
    patch: Partial<WorkerSession>
  ) => void;
  busyAction: string | null;
  backendOnline: boolean;
  onUpdateConfig: (patch: Partial<LockConfigDto>) => Promise<void>;
  onTogglePartition: (index: number, partitioned: boolean) => Promise<void>;
  onAcquire: (owner: "worker-A" | "worker-B") => Promise<void>;
  onRenew: (owner: "worker-A" | "worker-B") => Promise<void>;
  onRelease: (owner: "worker-A" | "worker-B") => Promise<void>;
  onWrite: (owner: "worker-A" | "worker-B") => Promise<void>;
  traces: OperationTrace[];
}

export function PlaygroundTab({
  config,
  nodes,
  lockState,
  resourceKey,
  onResourceKeyChange,
  workerA,
  workerB,
  onWorkerChange,
  busyAction,
  backendOnline,
  onUpdateConfig,
  onTogglePartition,
  onAcquire,
  onRenew,
  onRelease,
  onWrite,
  traces,
}: PlaygroundTabProps) {
  const mode: LockMode = config?.mode ?? "REDLOCK_QUORUM";
  const leaseMs = config?.defaultLeaseMs ?? 5000;
  const fencingOn = config?.fencingTokensEnabled ?? true;
  const clockDriftMs = config?.clockDriftAllowanceMs ?? 250;
  const lastTrace = traces[0] ?? null;

  const renderWorkerCard = (
    session: WorkerSession,
    accent: "sky" | "violet"
  ) => {
    const label = session.owner === "worker-A" ? "Worker A" : "Worker B";
    const isBusy = busyAction?.startsWith(session.owner) ?? false;
    const accentBadge =
      accent === "sky"
        ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
        : "border-violet-500/30 bg-violet-500/10 text-violet-300";

    const parsedToken = session.manualToken.trim()
      ? Number(session.manualToken)
      : session.fencingToken ?? 0;

    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${accentBadge}`}
            >
              {label}
            </span>
            {session.lockValue ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                <Lock className="h-3 w-3" /> HOLDING
              </span>
            ) : (
              <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                IDLE
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            Token:{" "}
            <strong className="text-slate-100">
              {session.fencingToken !== null ? `#${session.fencingToken}` : "—"}
            </strong>
          </span>
        </div>

        <div className="mt-3 rounded-lg border border-slate-800/80 bg-[#090d16] px-3 py-2 font-mono text-[11px] text-slate-400">
          <div className="flex justify-between gap-2">
            <span>lockValue:</span>
            <span className="truncate text-slate-200">
              {session.lockValue ?? "none"}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-2">
            <span>key / lease:</span>
            <span className="text-slate-300 tabular-nums">
              {session.resourceKey ?? resourceKey}{" "}
              {session.leaseMs ? `(${session.leaseMs}ms)` : ""}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={!backendOnline || isBusy}
            onClick={() => onAcquire(session.owner)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-2 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Lock className="h-3.5 w-3.5" /> Acquire
          </button>
          <button
            type="button"
            disabled={!backendOnline || isBusy || !session.lockValue}
            onClick={() => onRenew(session.owner)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-2 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCcw className="h-3.5 w-3.5" /> Renew
          </button>
          <button
            type="button"
            disabled={!backendOnline || isBusy || !session.lockValue}
            onClick={() => onRelease(session.owner)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Unlock className="h-3.5 w-3.5" /> Release
          </button>
        </div>

        {/* Protected Resource Write */}
        <div className="mt-3 border-t border-slate-800/80 pt-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <KeyRound className="h-3 w-3 text-sky-400" />
              PostgreSQL Write (Fencing Test)
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              submitting tok={Number.isFinite(parsedToken) ? parsedToken : 0}
            </span>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={session.writeValue}
              onChange={(e) =>
                onWorkerChange(session.owner, { writeValue: e.target.value })
              }
              placeholder="Value to write"
              className="col-span-6 rounded-lg border border-slate-700/80 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500/60"
            />
            <input
              type="number"
              min={0}
              value={session.manualToken}
              onChange={(e) =>
                onWorkerChange(session.owner, { manualToken: e.target.value })
              }
              placeholder={
                session.fencingToken !== null
                  ? `tok ${session.fencingToken}`
                  : "token"
              }
              title="Override fencing token to test stale write rejection"
              className="col-span-3 rounded-lg border border-slate-700/80 bg-[#090d16] px-2 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500/60 tabular-nums"
            />
            <button
              type="button"
              disabled={!backendOnline || isBusy}
              onClick={() => onWrite(session.owner)}
              className="col-span-3 inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3 w-3" /> Write
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Live SVG Topology */}
      <QuorumDiagram
        config={config}
        nodes={nodes}
        lockState={lockState}
        workerA={workerA}
        workerB={workerB}
        lastTrace={lastTrace}
        resourceKey={resourceKey}
      />

      {/* Config + Network Partitions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Lock Controls */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Sliders className="h-3.5 w-3.5 text-sky-400" />
              Lock &amp; Fencing Configuration
            </h3>
            <span className="font-mono text-[10px] text-slate-500">
              Applied immediately via PUT /config
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Mode Toggle */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-slate-400">
                Lock Mode
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#090d16] p-1">
                {(["REDLOCK_QUORUM", "SINGLE_NODE"] as LockMode[]).map((m) => {
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!backendOnline}
                      onClick={() => onUpdateConfig({ mode: m })}
                      className={`cursor-pointer rounded-md px-2 py-1.5 font-mono text-[11px] font-medium transition ${
                        active
                          ? m === "REDLOCK_QUORUM"
                            ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                            : "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {m === "REDLOCK_QUORUM" ? "REDLOCK" : "SINGLE"}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fencing Tokens Toggle */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-slate-400">
                PostgreSQL Fencing Tokens
              </label>
              <button
                type="button"
                disabled={!backendOnline}
                onClick={() =>
                  onUpdateConfig({ fencingTokensEnabled: !fencingOn })
                }
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  fencingOn
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20"
                    : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/20"
                }`}
              >
                <span className="flex items-center gap-2">
                  {fencingOn ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <ShieldOff className="h-4 w-4 text-amber-400" />
                  )}
                  {fencingOn ? "ENABLED (Safe)" : "DISABLED (Unsafe)"}
                </span>
                <span className="font-mono text-[10px] opacity-80">
                  {fencingOn ? "ON" : "OFF"}
                </span>
              </button>
            </div>

            {/* Lease TTL Slider */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <label className="font-medium text-slate-400">
                  Default Lease TTL
                </label>
                <span className="font-mono font-semibold text-sky-300 tabular-nums">
                  {leaseMs} ms
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={20000}
                step={250}
                value={leaseMs}
                disabled={!backendOnline}
                onChange={(e) =>
                  onUpdateConfig({ defaultLeaseMs: Number(e.target.value) })
                }
                className="telemetry-slider w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
                <span>500ms</span>
                <span>10s</span>
                <span>20s</span>
              </div>
            </div>

            {/* Resource Key Input */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <label className="font-medium text-slate-400">
                  Target Resource Key
                </label>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  drift={clockDriftMs}ms
                </span>
              </div>
              <input
                type="text"
                value={resourceKey}
                onChange={(e) => onResourceKeyChange(e.target.value)}
                placeholder="inventory:item-42"
                className="w-full rounded-lg border border-slate-700/80 bg-[#090d16] px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500/60"
              />
            </div>
          </div>
        </div>

        {/* Network Partition Toggles */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              Network Partition Fault Injection
            </h3>
            <span className="font-mono text-[10px] text-slate-500">
              PUT /nodes/{"{1..3}"}
            </span>
          </div>

          <div className="space-y-2">
            {[1, 2, 3].map((idx) => {
              const node = nodes.find((n) => n.index === idx);
              const isPart = node?.partitioned ?? false;
              const name = node?.name ?? `redis-${idx}`;
              const port = node?.port ?? 6390 + idx;
              const isBusy = busyAction === `partition-${idx}`;

              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 transition-colors ${
                    isPart
                      ? "border-amber-500/40 bg-amber-950/20"
                      : "border-slate-800 bg-[#090d16]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isPart ? (
                      <WifiOff className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Wifi className="h-4 w-4 text-emerald-400" />
                    )}
                    <div>
                      <div className="font-mono text-xs font-semibold text-slate-100">
                        {name}
                        <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                          :{port}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isPart
                          ? "Simulated netsplit — commands fail"
                          : node?.reachable
                            ? "Reachable · healthy link"
                            : "Waiting for backend / Redis"}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!backendOnline || isBusy}
                    onClick={() => onTogglePartition(idx, !isPart)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      isPart
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                    }`}
                  >
                    {isPart ? "Heal Node" : "Partition"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Worker A & Worker B Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderWorkerCard(workerA, "sky")}
        {renderWorkerCard(workerB, "violet")}
      </div>

      {/* Live Response Traces */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live Response Traces
          </h3>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            {traces.length} recent operation{traces.length === 1 ? "" : "s"}
          </span>
        </div>

        {traces.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 bg-[#090d16] px-4 py-8 text-center text-xs text-slate-500">
            Click <strong className="text-slate-300">Acquire</strong>,{" "}
            <strong className="text-slate-300">Renew</strong>,{" "}
            <strong className="text-slate-300">Release</strong>, or{" "}
            <strong className="text-slate-300">Write</strong> on Worker A or
            Worker B to inspect per-node quorum votes and fencing decisions.
          </div>
        ) : (
          <div className="space-y-3">
            {traces.slice(0, 6).map((trace) => (
              <div
                key={trace.id}
                className={`rounded-lg border p-3 ${
                  trace.ok
                    ? "border-emerald-500/25 bg-emerald-950/10"
                    : "border-rose-500/30 bg-rose-950/15"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {trace.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400" />
                    )}
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                      {trace.kind}
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-100">
                      {trace.actor}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                        trace.httpStatus >= 400
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      HTTP {trace.httpStatus}
                    </span>
                    {trace.rolledBack && (
                      <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                        ROLLED BACK
                      </span>
                    )}
                    {trace.staleToken && (
                      <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                        STALE TOKEN
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
                    {trace.elapsedMs !== undefined && (
                      <span>{trace.elapsedMs}ms</span>
                    )}
                    <span>
                      {new Date(trace.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 text-xs text-slate-200">{trace.summary}</p>

                {trace.nodeResults && trace.nodeResults.length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {trace.nodeResults.map((nr) => (
                      <div
                        key={nr.index}
                        className={`rounded border px-2 py-1 font-mono text-[10px] ${
                          nr.success
                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-200"
                            : nr.partitioned
                              ? "border-amber-500/25 bg-amber-500/10 text-amber-200"
                              : "border-rose-500/25 bg-rose-500/10 text-rose-200"
                        }`}
                      >
                        <div className="flex justify-between font-semibold">
                          <span>{nr.name}</span>
                          <span className="tabular-nums">{nr.latencyMs}ms</span>
                        </div>
                        <div className="truncate opacity-85">{nr.detail}</div>
                      </div>
                    ))}
                  </div>
                )}

                {trace.steps.length > 0 && (
                  <ul className="mt-2 space-y-0.5 rounded bg-[#090d16]/80 px-2.5 py-1.5 font-mono text-[10px] text-slate-400">
                    {trace.steps.map((step, i) => (
                      <li key={i}>› {step}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
