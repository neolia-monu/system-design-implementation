"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Layers, PlusCircle, Search, Sliders } from "lucide-react";
import {
  NODE_ACCENT,
  predictPrimaryShard,
  REGIONS,
  STRATEGY_META,
  formatCurrency,
  formatMs,
} from "@/lib/constants";
import type {
  CreateOrderResponse,
  DiagramHighlight,
  LabConfig,
  LookupResponse,
  ScatterGatherResponse,
  ShardingStrategy,
  ShardsOverviewResponse,
} from "@/lib/types";
import { ShardDiagram } from "./ShardDiagram";
import { TracePanel } from "./TracePanel";

interface RouterTabProps {
  config: LabConfig;
  overview: ShardsOverviewResponse | null;
  highlight: DiagramHighlight;
  savingConfig: boolean;
  onUpdateConfig: (next: LabConfig) => Promise<void>;
  onCreateOrder: (payload: {
    orderId: string;
    userId: number;
    region: string;
    amount: number;
    status: string;
  }) => Promise<CreateOrderResponse | null>;
  onLookupOrder: (params: {
    orderId: string;
    userId: number;
    region: string;
  }) => Promise<LookupResponse | null>;
  onScatterGather: (params: {
    region: string;
    limit: number;
  }) => Promise<ScatterGatherResponse | null>;
}

const STRATEGIES: ShardingStrategy[] = ["HASH_MODULO", "RANGE_BASED", "GEO_DIRECTORY"];

export function RouterTab({
  config,
  overview,
  highlight,
  savingConfig,
  onUpdateConfig,
  onCreateOrder,
  onLookupOrder,
  onScatterGather,
}: RouterTabProps) {
  const [orderId, setOrderId] = useState("ORD-1001");
  const [userId, setUserId] = useState("42");
  const [region, setRegion] = useState("US");
  const [amount, setAmount] = useState("129.95");
  const [status, setStatus] = useState("PAID");

  const [lookupOrderId, setLookupOrderId] = useState("ORD-1001");
  const [lookupUserId, setLookupUserId] = useState("42");
  const [lookupRegion, setLookupRegion] = useState("US");

  const [sgRegion, setSgRegion] = useState("ALL");
  const [sgLimit, setSgLimit] = useState("20");

  const [lagDraft, setLagDraft] = useState<number | null>(null);
  const [busyOp, setBusyOp] = useState<string | null>(null);

  const [lastCreate, setLastCreate] = useState<CreateOrderResponse | null>(null);
  const [lastLookup, setLastLookup] = useState<LookupResponse | null>(null);
  const [lastScatter, setLastScatter] = useState<ScatterGatherResponse | null>(null);

  const predictedShard = useMemo(() => {
    const uid = Number.parseInt(userId, 10);
    return predictPrimaryShard(config.strategy, Number.isNaN(uid) ? 0 : uid, region);
  }, [config.strategy, userId, region]);

  const effectiveLag = lagDraft ?? config.replicationLagMs;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const uid = Number.parseInt(userId, 10);
    const amt = Number.parseFloat(amount);
    if (!orderId.trim() || Number.isNaN(uid) || Number.isNaN(amt) || amt <= 0) return;
    setBusyOp("create");
    const res = await onCreateOrder({
      orderId: orderId.trim(),
      userId: uid,
      region,
      amount: amt,
      status,
    });
    if (res) {
      setLastCreate(res);
      setLookupOrderId(res.order.orderId);
      setLookupUserId(String(res.order.userId));
      setLookupRegion(res.order.region);
      const nextNum = Number.parseInt(orderId.replace(/\D+/g, ""), 10);
      if (!Number.isNaN(nextNum)) {
        setOrderId(`ORD-${nextNum + 1}`);
      }
    }
    setBusyOp(null);
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const uid = Number.parseInt(lookupUserId, 10);
    if (!lookupOrderId.trim()) return;
    setBusyOp("lookup");
    const res = await onLookupOrder({
      orderId: lookupOrderId.trim(),
      userId: Number.isNaN(uid) ? 0 : uid,
      region: lookupRegion,
    });
    if (res) setLastLookup(res);
    setBusyOp(null);
  }

  async function handleScatter(e: React.FormEvent) {
    e.preventDefault();
    const lim = Math.max(1, Math.min(200, Number.parseInt(sgLimit, 10) || 20));
    setBusyOp("scatter");
    const res = await onScatterGather({ region: sgRegion, limit: lim });
    if (res) setLastScatter(res);
    setBusyOp(null);
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <ShardDiagram config={config} overview={overview} highlight={highlight} />

      {/* Controls Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Sliders className="h-4 w-4 text-sky-400" />
          Routing &amp; Replication Controls
          {savingConfig && <span className="ml-2 text-[11px] font-normal text-sky-400">Saving…</span>}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Strategy Selector */}
          <div className="lg:col-span-5">
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Sharding Strategy
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {STRATEGIES.map((s) => {
                const active = config.strategy === s;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={savingConfig}
                    onClick={() => onUpdateConfig({ ...config, strategy: s })}
                    className={`rounded-lg border px-2 py-2 text-left transition ${
                      active
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                        : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <div className="text-[11px] font-semibold">{STRATEGY_META[s].label}</div>
                    <div className="truncate font-mono text-[9px] opacity-75">{s}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              <span className="font-mono text-sky-300">{STRATEGY_META[config.strategy].rule}</span>
            </p>
          </div>

          {/* Replication Lag Slider */}
          <div className="lg:col-span-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium uppercase tracking-wider text-slate-400">
                Replication Lag
              </span>
              <span className="font-mono font-semibold text-amber-300 tabular-nums">
                {effectiveLag}ms
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={5000}
              step={100}
              value={effectiveLag}
              onChange={(e) => setLagDraft(Number(e.target.value))}
              onMouseUp={() => {
                if (lagDraft !== null && lagDraft !== config.replicationLagMs) {
                  void onUpdateConfig({ ...config, replicationLagMs: lagDraft });
                }
                setLagDraft(null);
              }}
              onTouchEnd={() => {
                if (lagDraft !== null && lagDraft !== config.replicationLagMs) {
                  void onUpdateConfig({ ...config, replicationLagMs: lagDraft });
                }
                setLagDraft(null);
              }}
              onKeyUp={() => {
                if (lagDraft !== null && lagDraft !== config.replicationLagMs) {
                  void onUpdateConfig({ ...config, replicationLagMs: lagDraft });
                }
                setLagDraft(null);
              }}
              className="telemetry-slider mt-2 w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
              <span>0ms</span>
              <span>2500ms</span>
              <span>5000ms</span>
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-4">
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => onUpdateConfig({ ...config, readFromReplica: !config.readFromReplica })}
              className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                config.readFromReplica
                  ? "border-amber-500/50 bg-amber-500/10"
                  : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-200">Read from Replica</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    config.readFromReplica
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {config.readFromReplica ? "ON" : "OFF"}
                </span>
              </div>
              <span className="mt-1 text-[10px] text-slate-400">
                Offload lookups to replica-0
              </span>
            </button>

            <button
              type="button"
              disabled={savingConfig}
              onClick={() =>
                onUpdateConfig({ ...config, readYourWritesEnabled: !config.readYourWritesEnabled })
              }
              className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                config.readYourWritesEnabled
                  ? "border-violet-500/50 bg-violet-500/10"
                  : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-200">Read-Your-Writes</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    config.readYourWritesEnabled
                      ? "bg-violet-500/20 text-violet-300"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {config.readYourWritesEnabled ? "ON" : "OFF"}
                </span>
              </div>
              <span className="mt-1 text-[10px] text-slate-400">
                Pin recent writer to primary
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Operation Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Create Order */}
        <form
          onSubmit={handleCreate}
          className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <PlusCircle className="h-4 w-4 text-emerald-400" />
              Create Order
            </h3>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${NODE_ACCENT[predictedShard].border} ${NODE_ACCENT[predictedShard].bg} ${NODE_ACCENT[predictedShard].text}`}
            >
              → {predictedShard}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400">
              Order ID
              <input
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                required
              />
            </label>
            <label className="text-[11px] text-slate-400">
              User ID
              <input
                type="number"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                required
              />
            </label>
            <label className="text-[11px] text-slate-400">
              Region
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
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
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                required
              />
            </label>
          </div>
          <label className="text-[11px] text-slate-400">
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="PAID">PAID</option>
              <option value="CREATED">CREATED</option>
              <option value="SHIPPED">SHIPPED</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={busyOp !== null}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {busyOp === "create" ? "Routing write…" : "Write to Primary Shard"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {lastCreate && (
            <div className="space-y-2 border-t border-slate-800 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <span className="font-mono text-emerald-300">
                  {lastCreate.order.orderId} v{lastCreate.order.version} → {lastCreate.targetShard}
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatMs(lastCreate.latencyMs)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{lastCreate.routingReason}</p>
              <TracePanel title="Write Trace" steps={lastCreate.steps} />
            </div>
          )}
        </form>

        {/* Targeted Lookup */}
        <form
          onSubmit={handleLookup}
          className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Search className="h-4 w-4 text-sky-400" />
              Targeted Lookup
            </h3>
            <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
              1 Node
            </span>
          </div>

          <label className="text-[11px] text-slate-400">
            Order ID
            <input
              value={lookupOrderId}
              onChange={(e) => setLookupOrderId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              required
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400">
              User ID (shard key)
              <input
                type="number"
                value={lookupUserId}
                onChange={(e) => setLookupUserId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </label>
            <label className="text-[11px] text-slate-400">
              Region (geo key)
              <select
                value={lookupRegion}
                onChange={(e) => setLookupRegion(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-[11px] text-slate-500">
            Tip: Create an order and immediately click Lookup with Read-from-Replica ON and RYOW OFF to observe a stale read.
          </p>

          <button
            type="submit"
            disabled={busyOp !== null}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {busyOp === "lookup" ? "Looking up…" : "Run Targeted Lookup"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {lastLookup && (
            <div className="space-y-2 border-t border-slate-800 pt-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <span
                  className={`font-mono font-semibold ${
                    lastLookup.staleReadDetected
                      ? "text-rose-300"
                      : lastLookup.readYourWritesSticky
                        ? "text-violet-300"
                        : lastLookup.order
                          ? "text-emerald-300"
                          : "text-slate-400"
                  }`}
                >
                  {lastLookup.staleReadDetected
                    ? "STALE READ"
                    : lastLookup.readYourWritesSticky
                      ? "RYOW STICKY HIT"
                      : lastLookup.order
                        ? "HIT"
                        : "MISS"}{" "}
                  · servedBy {lastLookup.servedBy}
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatMs(lastLookup.latencyMs)}
                </span>
              </div>
              {lastLookup.order && (
                <div className="rounded-md border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                  {lastLookup.order.orderId} · u={lastLookup.order.userId} · {lastLookup.order.region} ·{" "}
                  {formatCurrency(lastLookup.order.amount)} · v{lastLookup.order.version}
                </div>
              )}
              <TracePanel title="Lookup Trace" steps={lastLookup.steps} />
            </div>
          )}
        </form>

        {/* Scatter-Gather */}
        <form
          onSubmit={handleScatter}
          className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers className="h-4 w-4 text-cyan-400" />
              Scatter-Gather Query
            </h3>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-300">
              All 3 Shards
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400">
              Region Filter
              <select
                value={sgRegion}
                onChange={(e) => setSgRegion(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="ALL">ALL</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400">
              Limit (1–200)
              <input
                type="number"
                min={1}
                max={200}
                value={sgLimit}
                onChange={(e) => setSgLimit(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>

          <p className="text-[11px] text-slate-500">
            Queries shard-0, shard-1, and shard-2 in parallel when the shard key is omitted, merging top rows by updatedAt.
          </p>

          <button
            type="submit"
            disabled={busyOp !== null}
            className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
          >
            {busyOp === "scatter" ? "Fanning out…" : "Run Scatter-Gather"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {lastScatter && (
            <div className="space-y-2 border-t border-slate-800 pt-2.5 text-xs">
              <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] tabular-nums">
                <div className="rounded border border-slate-800 bg-slate-950/70 p-1.5">
                  <div className="text-slate-500">Scanned</div>
                  <div className="font-semibold text-slate-200">{lastScatter.totalRowsScanned}</div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-950/70 p-1.5">
                  <div className="text-slate-500">Returned</div>
                  <div className="font-semibold text-cyan-300">{lastScatter.rowsReturned}</div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-950/70 p-1.5">
                  <div className="text-slate-500">Total / Tail</div>
                  <div className="font-semibold text-amber-300">
                    {formatMs(lastScatter.latencyMs)}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(lastScatter.perShard).map(([id, b]) => (
                  <span
                    key={id}
                    className="rounded border border-slate-800 bg-slate-950/70 px-2 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums"
                  >
                    {id}: {b.rowsMatched}/{b.rowsScanned} ({formatMs(b.latencyMs)})
                  </span>
                ))}
              </div>
              <TracePanel title="Fan-Out Trace" steps={lastScatter.steps} />
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
