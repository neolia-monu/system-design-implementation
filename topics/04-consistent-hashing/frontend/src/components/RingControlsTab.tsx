"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Flame,
  LogIn,
  LogOut,
  PlusCircle,
  Search,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";
import { HashRingSvg } from "./HashRingSvg";
import type {
  HashMode,
  LabConfig,
  NodeActionResult,
  RingLookupTrace,
  RingStateResponse,
} from "@/lib/types";
import { formatHash, shardColor } from "@/lib/api";

interface RingControlsTabProps {
  ring: RingStateResponse;
  lastTrace: RingLookupTrace | null;
  lastNodeAction: NodeActionResult | null;
  busyAction: string | null;
  onUpdateConfig: (next: LabConfig) => Promise<void>;
  onJoinNode: (nodeId: string) => Promise<void>;
  onLeaveNode: (nodeId: string) => Promise<void>;
  onPutKey: (key: string, value: string) => Promise<void>;
  onGetKey: (key: string) => Promise<void>;
  onSeedKeys: (count: number, prefix: string) => Promise<void>;
}

export function RingControlsTab({
  ring,
  lastTrace,
  lastNodeAction,
  busyAction,
  onUpdateConfig,
  onJoinNode,
  onLeaveNode,
  onPutKey,
  onGetKey,
  onSeedKeys,
}: RingControlsTabProps) {
  const [vnodesDraft, setVnodesDraft] = useState(ring.config.virtualNodesPerNode);
  const [keyInput, setKeyInput] = useState("user:42");
  const [valueInput, setValueInput] = useState('{"tier":"pro","region":"us-east"}');
  const [seedCount, setSeedCount] = useState(200);
  const [seedPrefix, setSeedPrefix] = useState("item:");

  useEffect(() => {
    setVnodesDraft(ring.config.virtualNodesPerNode);
  }, [ring.config.virtualNodesPerNode]);

  const activeTrace = lastTrace ?? ring.lastLookupTrace;

  const setMode = (hashMode: HashMode) => {
    if (ring.config.hashMode === hashMode) return;
    void onUpdateConfig({ ...ring.config, hashMode });
  };

  const toggleSalting = () => {
    void onUpdateConfig({
      ...ring.config,
      hotKeySaltingEnabled: !ring.config.hotKeySaltingEnabled,
    });
  };

  const setSaltBuckets = (saltBuckets: number) => {
    void onUpdateConfig({ ...ring.config, saltBuckets });
  };

  const applyVnodes = () => {
    if (vnodesDraft === ring.config.virtualNodesPerNode) return;
    void onUpdateConfig({ ...ring.config, virtualNodesPerNode: vnodesDraft });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-fade-in">
      {/* Left: Circular Hash Ring + Last Node Action */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Circular Hash Ring (0°–360°)
              </h2>
              <p className="text-xs text-slate-400">
                Hover virtual nodes or sample keys to inspect exact ring coordinates
              </p>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                ring.config.hashMode === "CONSISTENT_HASH"
                  ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {ring.config.hashMode === "CONSISTENT_HASH"
                ? "TreeMap Clockwise Walk"
                : "hash(k) % N"}
            </span>
          </div>

          <HashRingSvg ring={ring} trace={activeTrace} />

          {/* Last Join / Leave migration banner */}
          {lastNodeAction && (
            <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-950/25 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-cyan-300">
                  <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                    {lastNodeAction.action}
                  </span>
                  <span className="font-mono">{lastNodeAction.nodeId}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {lastNodeAction.durationMs.toFixed(1)} ms
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Actual Moved</div>
                  <div className="font-semibold text-emerald-300">
                    {lastNodeAction.keysMoved} ({lastNodeAction.movementPercent.toFixed(1)}%)
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Theory 1/(N+1)</div>
                  <div className="font-semibold text-sky-300">
                    {lastNodeAction.theoreticalMovePercent.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Modulo Would Move</div>
                  <div className="font-semibold text-rose-300">
                    {lastNodeAction.moduloWouldMovePercent.toFixed(1)}%
                  </div>
                </div>
              </div>
              {lastNodeAction.note && (
                <p className="mt-2 text-[11px] text-slate-300">{lastNodeAction.note}</p>
              )}
            </div>
          )}
        </div>

        {/* Live Lookup Trace Card */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Live Lookup Micro-Trace
            </h3>
            {activeTrace && (
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span
                  className={`rounded px-2 py-0.5 font-semibold ${
                    activeTrace.found
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {activeTrace.found ? "FOUND" : "MISS"}
                </span>
                <span className="text-slate-400 tabular-nums">
                  {activeTrace.latencyMs.toFixed(2)} ms
                </span>
              </div>
            )}
          </div>

          {activeTrace ? (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500">Effective Key</div>
                  <div className="mt-0.5 truncate font-mono text-slate-100">
                    {activeTrace.effectiveKey}
                  </div>
                  {activeTrace.salted && (
                    <div className="text-[10px] text-amber-400">
                      bucket #{activeTrace.saltBucket}
                    </div>
                  )}
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500">Key Hash / Angle</div>
                  <div className="mt-0.5 font-mono text-sky-300 tabular-nums">
                    {activeTrace.angleDegrees.toFixed(1)}°
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-500">
                    {formatHash(activeTrace.hashValue)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500">Target Shard</div>
                  <div
                    className="mt-0.5 font-mono font-semibold"
                    style={{ color: shardColor(activeTrace.targetNode) }}
                  >
                    {activeTrace.targetNode}
                  </div>
                  <div className="truncate font-mono text-[10px] text-slate-500">
                    {activeTrace.virtualNodeLabel ?? "modulo slot"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500">CW Walk</div>
                  <div className="mt-0.5 font-mono text-slate-100 tabular-nums">
                    {activeTrace.clockwiseWalk.toFixed(1)}°
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {activeTrace.wrappedAround ? "Wrapped past 360°" : "Direct hit"}
                  </div>
                </div>
              </div>

              {activeTrace.value !== null && (
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-xs text-emerald-300">
                  <span className="text-slate-500">value = </span>
                  {activeTrace.value}
                </div>
              )}

              {activeTrace.steps.length > 0 && (
                <ol className="space-y-1 rounded-lg border border-slate-800/80 bg-slate-950/50 p-3 font-mono text-[11px] text-slate-300">
                  {activeTrace.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-sky-500" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Put or Get a key on the right to capture its hash angle, virtual node match,
              and clockwise routing trace.
            </p>
          )}
        </div>
      </div>

      {/* Right: Controls */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        {/* Ring Strategy & VNodes */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
            <span>Ring Configuration</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(["CONSISTENT_HASH", "MODULO_HASH"] as HashMode[]).map((mode) => {
              const active = ring.config.hashMode === mode;
              return (
                <button
                  key={mode}
                  disabled={busyAction !== null}
                  onClick={() => setMode(mode)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                    active
                      ? mode === "CONSISTENT_HASH"
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                        : "border-amber-500/60 bg-amber-500/15 text-amber-200"
                      : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <div className="font-mono font-semibold">
                    {mode === "CONSISTENT_HASH" ? "Consistent Hash" : "Modulo Hash"}
                  </div>
                  <div className="mt-0.5 text-[10px] opacity-80">
                    {mode === "CONSISTENT_HASH" ? "~1/(N+1) move" : "~N/(N+1) reshuffle"}
                  </div>
                </button>
              );
            })}
          </div>

          {/* VNodes slider */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Virtual Nodes / Shard</span>
              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                {vnodesDraft}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={200}
              value={vnodesDraft}
              onChange={(e) => setVnodesDraft(Number(e.target.value))}
              className="telemetry-slider mt-2 w-full"
            />
            <div className="mt-2 flex items-center justify-between">
              <div className="flex gap-1">
                {[1, 10, 50, 100, 200].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => setVnodesDraft(preset)}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition ${
                      vnodesDraft === preset
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <button
                onClick={applyVnodes}
                disabled={
                  busyAction !== null || vnodesDraft === ring.config.virtualNodesPerNode
                }
                className="rounded-lg bg-sky-500 px-3 py-1 text-xs font-medium text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                Apply
              </button>
            </div>
          </div>

          {/* Hot-Key Salting */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Flame className="h-4 w-4 text-amber-400" />
                <span>Hot-Key Salting</span>
              </div>
              <button
                onClick={toggleSalting}
                disabled={busyAction !== null}
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  ring.config.hotKeySaltingEnabled ? "bg-amber-500" : "bg-slate-700"
                }`}
                aria-label="Toggle hot-key salting"
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    ring.config.hotKeySaltingEnabled ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span>Salt Buckets (2–8)</span>
              <div className="flex gap-1">
                {[2, 4, 6, 8].map((b) => (
                  <button
                    key={b}
                    disabled={busyAction !== null}
                    onClick={() => setSaltBuckets(b)}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                      ring.config.saltBuckets === b
                        ? "border-amber-500/60 bg-amber-500/20 text-amber-200"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Shard Join / Leave */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">
            Cluster Topology (Join / Leave)
          </h3>
          <div className="space-y-2">
            {ring.shards.map((shard) => {
              const color = shardColor(shard.id, shard.color);
              return (
                <div
                  key={shard.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: shard.active ? color : "#334155" }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-100">
                          {shard.id}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          :{shard.port}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {shard.keyCount} keys ({shard.keySharePercent.toFixed(1)}%) ·{" "}
                        {shard.virtualNodeCount} vnodes
                      </div>
                    </div>
                  </div>
                  {shard.active ? (
                    <button
                      disabled={busyAction !== null || ring.activeNodes.length <= 1}
                      onClick={() => void onLeaveNode(shard.id)}
                      className="flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <LogOut className="h-3 w-3" />
                      Leave
                    </button>
                  ) : (
                    <button
                      disabled={busyAction !== null || !shard.up}
                      onClick={() => void onJoinNode(shard.id)}
                      className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <LogIn className="h-3 w-3" />
                      Join
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Put / Get Tester */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">
            Put / Get Key Tester
          </h3>
          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] text-slate-400">Key</label>
              <input
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="user:42"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Value</label>
              <input
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder="payload"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={busyAction !== null || !keyInput.trim()}
                onClick={() => void onPutKey(keyInput.trim(), valueInput)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                PUT Key
              </button>
              <button
                disabled={busyAction !== null || !keyInput.trim()}
                onClick={() => void onGetKey(keyInput.trim())}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-700 disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                GET Key
              </button>
            </div>
          </div>
        </div>

        {/* Seed Keys */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <span>Seed Bulk Keys</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400">Count (1–2000)</label>
              <input
                type="number"
                min={1}
                max={2000}
                value={seedCount}
                onChange={(e) =>
                  setSeedCount(Math.max(1, Math.min(2000, Number(e.target.value) || 1)))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Prefix</label>
              <input
                value={seedPrefix}
                onChange={(e) => setSeedPrefix(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>
          <button
            disabled={busyAction !== null}
            onClick={() => void onSeedKeys(seedCount, seedPrefix || "item:")}
            className="mt-3 w-full rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {busyAction === "seed" ? "Seeding Keys…" : `Seed ${seedCount} Keys`}
          </button>
        </div>
      </div>
    </div>
  );
}
