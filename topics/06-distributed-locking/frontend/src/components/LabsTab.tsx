"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Users,
  WifiOff,
  XCircle,
} from "lucide-react";
import type {
  ContentionExperimentResponse,
  GcPauseExperimentResponse,
  LockConfigDto,
  QuorumPartitionResponse,
} from "@/lib/types";

interface LabsTabProps {
  config: LockConfigDto | null;
  resourceKey: string;
  backendOnline: boolean;
  onRunGcPause: (
    resourceKey: string,
    leaseMs: number
  ) => Promise<GcPauseExperimentResponse | null>;
  onRunContention: (
    resourceKey: string,
    workers: number
  ) => Promise<ContentionExperimentResponse | null>;
  onRunQuorumPartition: (
    partitionCount: number
  ) => Promise<QuorumPartitionResponse | null>;
}

export function LabsTab({
  config,
  resourceKey,
  backendOnline,
  onRunGcPause,
  onRunContention,
  onRunQuorumPartition,
}: LabsTabProps) {
  const [gcLeaseMs, setGcLeaseMs] = useState(500);
  const [gcRunning, setGcRunning] = useState(false);
  const [gcResult, setGcResult] = useState<GcPauseExperimentResponse | null>(
    null
  );

  const [workers, setWorkers] = useState(8);
  const [raceRunning, setRaceRunning] = useState(false);
  const [raceResult, setRaceResult] =
    useState<ContentionExperimentResponse | null>(null);

  const [partRunning, setPartRunning] = useState<number | null>(null);
  const [partResults, setPartResults] = useState<
    Record<number, QuorumPartitionResponse>
  >({});

  const fencingOn = config?.fencingTokensEnabled ?? true;

  const handleRunGc = async () => {
    setGcRunning(true);
    try {
      const res = await onRunGcPause(resourceKey, gcLeaseMs);
      if (res) setGcResult(res);
    } finally {
      setGcRunning(false);
    }
  };

  const handleRunRace = async () => {
    setRaceRunning(true);
    try {
      const res = await onRunContention(resourceKey, workers);
      if (res) setRaceResult(res);
    } finally {
      setRaceRunning(false);
    }
  };

  const handleRunPartition = async (count: number) => {
    setPartRunning(count);
    try {
      const res = await onRunQuorumPartition(count);
      if (res) {
        setPartResults((prev) => ({ ...prev, [count]: res }));
      }
    } finally {
      setPartRunning(null);
    }
  };

  const handleCompare1vs2 = async () => {
    setPartRunning(-1);
    try {
      const r1 = await onRunQuorumPartition(1);
      if (r1) setPartResults((prev) => ({ ...prev, 1: r1 }));
      const r2 = await onRunQuorumPartition(2);
      if (r2) setPartResults((prev) => ({ ...prev, 2: r2 }));
    } finally {
      setPartRunning(null);
    }
  };

  const maxTimelineMs = gcResult
    ? Math.max(...gcResult.timeline.map((e) => e.atMs), 1)
    : 1;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Lab 1: Kleppmann GC-Pause Split-Brain Simulator */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FlaskConical className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                1. Kleppmann GC-Pause Split-Brain Simulator
              </h3>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  fencingOn
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                Fencing {fencingOn ? "ON" : "OFF"}
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-xs text-slate-400">
              Worker A acquires the lock with token <code>N</code>, freezes in a
              stop-the-world GC pause past TTL expiry, Worker B legitimately
              acquires token <code>N+1</code> and commits, then zombie Worker A
              wakes up and attempts a stale write.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#090d16] px-2.5 py-1.5">
              <span className="text-[11px] text-slate-400">Lease:</span>
              <select
                value={gcLeaseMs}
                onChange={(e) => setGcLeaseMs(Number(e.target.value))}
                className="bg-transparent font-mono text-xs text-sky-300 outline-none"
              >
                <option value={300} className="bg-slate-900">
                  300ms
                </option>
                <option value={500} className="bg-slate-900">
                  500ms
                </option>
                <option value={800} className="bg-slate-900">
                  800ms
                </option>
                <option value={1200} className="bg-slate-900">
                  1200ms
                </option>
              </select>
            </div>
            <button
              type="button"
              disabled={!backendOnline || gcRunning}
              onClick={handleRunGc}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {gcRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run GC-Pause Simulation
            </button>
          </div>
        </div>

        {gcResult && (
          <div className="mt-4 space-y-3">
            {/* Verdict banner */}
            <div
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${
                gcResult.staleWriteBlocked
                  ? "border-emerald-500/35 bg-emerald-950/25 text-emerald-200"
                  : "border-rose-500/40 bg-rose-950/30 text-rose-200"
              }`}
            >
              {gcResult.staleWriteBlocked ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <div className="font-semibold">{gcResult.verdict}</div>
                <div className="mt-1 font-mono text-[11px] opacity-85">
                  Final DB state: owner=<strong>{gcResult.finalDbOwner}</strong>{" "}
                  · token=<strong>#{gcResult.finalDbToken}</strong> · value=
                  <code>{gcResult.finalDbValue}</code>
                </div>
              </div>
            </div>

            {/* Visual Timeline */}
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold uppercase tracking-wider">
                  Execution Timeline
                </span>
                <span className="font-mono tabular-nums">
                  lease={gcResult.leaseMs}ms · pause={gcResult.pauseDurationMs}ms
                </span>
              </div>
              <div className="space-y-2.5">
                {gcResult.timeline.map((ev, idx) => {
                  const pct = Math.max(
                    4,
                    Math.min(100, (ev.atMs / maxTimelineMs) * 100)
                  );
                  const dotColor =
                    ev.status === "OK"
                      ? "bg-emerald-400"
                      : ev.status === "WARN"
                        ? "bg-amber-400"
                        : ev.status === "BLOCKED"
                          ? "bg-sky-400"
                          : "bg-rose-500";
                  const barColor =
                    ev.status === "OK"
                      ? "bg-emerald-500/30"
                      : ev.status === "WARN"
                        ? "bg-amber-500/35"
                        : ev.status === "BLOCKED"
                          ? "bg-sky-500/35"
                          : "bg-rose-500/40";
                  const isWorkerA = ev.actor === "worker-A";

                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12"
                    >
                      <div className="flex items-center gap-2 font-mono text-[11px] sm:col-span-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isWorkerA
                              ? "bg-sky-500/15 text-sky-300"
                              : "bg-violet-500/15 text-violet-300"
                          }`}
                        >
                          {ev.actor}
                        </span>
                        <span className="text-slate-300">{ev.phase}</span>
                      </div>
                      <div className="sm:col-span-3">
                        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                          <span
                            className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ${dotColor}`}
                            style={{ left: `calc(${pct}% - 5px)` }}
                          />
                        </div>
                        <div className="mt-0.5 font-mono text-[9.5px] text-slate-500 tabular-nums">
                          t = +{ev.atMs}ms
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-300 sm:col-span-6">
                        <span className="mr-1.5 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9.5px] font-semibold text-slate-200">
                          {ev.status}
                        </span>
                        {ev.detail}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lab 2: Contention Race Simulator */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Users className="h-4 w-4 text-violet-400" />
              2. Contention Race Simulator
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Launches <code>N</code> concurrent virtual-thread workers hitting
              the same lock simultaneously using a synchronized start latch.
              Exactly <strong>1</strong> worker should win.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                Workers: <strong className="text-slate-100">{workers}</strong>
              </span>
              <input
                type="range"
                min={2}
                max={24}
                step={2}
                value={workers}
                onChange={(e) => setWorkers(Number(e.target.value))}
                className="telemetry-slider w-28"
              />
            </div>
            <button
              type="button"
              disabled={!backendOnline || raceRunning}
              onClick={handleRunRace}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {raceRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run Race ({workers})
            </button>
          </div>
        </div>

        {raceResult && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 font-mono text-xs tabular-nums">
              <span
                className={
                  raceResult.winnersCount === 1
                    ? "text-emerald-300"
                    : "text-rose-300"
                }
              >
                Winners: <strong>{raceResult.winnersCount}</strong>
              </span>
              <span className="text-slate-400">
                Rejected: <strong className="text-slate-200">{raceResult.failedCount}</strong>
              </span>
              <span className="text-sky-300">
                Champion: <strong>{raceResult.winner ?? "none"}</strong>
                {raceResult.winnerToken !== null
                  ? ` (tok #${raceResult.winnerToken})`
                  : ""}
              </span>
              <span className="text-slate-400">
                Mode: <strong className="text-slate-200">{raceResult.mode}</strong>
              </span>
              <span className="ml-auto text-slate-400">
                Total: {raceResult.totalElapsedMs}ms
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {raceResult.results.map((r) => (
                <div
                  key={r.worker}
                  className={`rounded-lg border px-2.5 py-2 font-mono text-[11px] ${
                    r.acquired
                      ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-200"
                      : "border-slate-800 bg-[#090d16] text-slate-400"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>{r.worker}</span>
                    <span className="tabular-nums">{r.elapsedMs}ms</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px]">
                    <span>
                      {r.acquired ? `WON (#${r.fencingToken})` : "LOST"}
                    </span>
                    <span className="tabular-nums">{r.nodesGranted} grants</span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] opacity-75">
                    {r.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Lab 3: Quorum Partition Tolerance Test (1 vs 2 nodes partitioned) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <WifiOff className="h-4 w-4 text-amber-400" />
              3. Quorum Partition Test (1 vs 2 Nodes Partitioned)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Temporarily partitions <code>k</code> Redis nodes, probes a
              quorum acquire, rolls back/releases cleanly, and restores your
              previous partition state automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!backendOnline || partRunning !== null}
              onClick={() => handleRunPartition(1)}
              className="cursor-pointer rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-45"
            >
              {partRunning === 1 ? "Testing..." : "Test 1 Down"}
            </button>
            <button
              type="button"
              disabled={!backendOnline || partRunning !== null}
              onClick={() => handleRunPartition(2)}
              className="cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-45"
            >
              {partRunning === 2 ? "Testing..." : "Test 2 Down"}
            </button>
            <button
              type="button"
              disabled={!backendOnline || partRunning !== null}
              onClick={handleCompare1vs2}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-45"
            >
              {partRunning === -1 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Compare 1 vs 2 Down
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2].map((count) => {
            const res = partResults[count];
            return (
              <div
                key={count}
                className={`rounded-lg border p-3 ${
                  !res
                    ? "border-dashed border-slate-800 bg-[#090d16]"
                    : res.acquireSucceeded
                      ? "border-emerald-500/35 bg-emerald-950/15"
                      : "border-rose-500/35 bg-rose-950/15"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-slate-200">
                    {count} Node{count > 1 ? "s" : ""} Partitioned ({3 - count}/3
                    available)
                  </span>
                  {res && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        res.acquireSucceeded
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {res.acquireSucceeded ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> ACQUIRED
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" /> FAILED SAFELY
                        </>
                      )}
                    </span>
                  )}
                </div>

                {!res ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Not run yet. Click{" "}
                    <strong>Compare 1 vs 2 Down</strong> to verify quorum
                    majority behavior.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    <p className="text-xs text-slate-300">{res.verdict}</p>
                    <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                      {res.nodeResults.map((nr, idx) => {
                        const isRollback = nr.action === "ROLLBACK";
                        return (
                          <div
                            key={`${nr.action}-${nr.index}-${idx}`}
                            title={nr.detail}
                            className={`rounded border px-2 py-1 ${
                              isRollback
                                ? nr.success
                                  ? "border-dashed border-amber-500/40 bg-slate-900/80 text-slate-200"
                                  : "border-dashed border-rose-500/45 bg-rose-950/30 text-rose-200"
                                : nr.success
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                                  : nr.partitioned
                                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                                    : "border-rose-500/30 bg-rose-500/10 text-rose-200"
                            }`}
                          >
                            <div className="font-semibold">{nr.name}</div>
                            {isRollback ? (
                              <span
                                className={`mt-0.5 inline-flex items-center gap-1 rounded border px-1.5 py-px text-[9px] font-semibold tracking-wide ${
                                  nr.success
                                    ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                                    : "border-rose-400/40 bg-rose-500/20 text-rose-300"
                                }`}
                              >
                                <RotateCcw className="h-2.5 w-2.5 shrink-0" />
                                {nr.success ? "ROLLED BACK" : "ROLLBACK FAIL"}
                              </span>
                            ) : (
                              <div className="truncate opacity-80">
                                {nr.partitioned
                                  ? "PARTITIONED"
                                  : nr.success
                                    ? "GRANTED"
                                    : "DENIED"}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
