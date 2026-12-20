"use client";

import { useEffect, useState } from "react";
import {
  Flame,
  Gauge,
  Play,
  Shield,
  ShieldAlert,
  ShieldOff,
  Zap,
} from "lucide-react";
import type {
  BenchmarkExperimentResult,
  CacheConfig,
  PenetrationExperimentResult,
  Product,
  StampedeExperimentResult,
} from "@/lib/types";
import { formatMs } from "@/lib/format";

interface ExperimentsTabProps {
  config: CacheConfig;
  products: Product[];
  apiOnline: boolean;
  configSaving: boolean;
  onUpdateConfig: (patch: Partial<CacheConfig>, label?: string) => Promise<void>;
  onRunStampede: (
    productId: number,
    concurrency: number
  ) => Promise<StampedeExperimentResult | null>;
  onRunPenetration: (
    missingId: number,
    requests: number
  ) => Promise<PenetrationExperimentResult | null>;
  onRunBenchmark: (
    productId: number,
    iterations: number
  ) => Promise<BenchmarkExperimentResult | null>;
}

function StampedeResultCard({
  label,
  result,
  highlight,
}: {
  label: string;
  result: StampedeExperimentResult;
  highlight?: boolean;
}) {
  const maxRef = Math.max(1, result.concurrency);
  const dbPct = Math.min(100, (result.dbQueriesExecuted / maxRef) * 100);
  const coalPct = Math.min(100, (result.coalescedRequests / maxRef) * 100);
  const hitPct = Math.min(100, (result.cacheHits / maxRef) * 100);

  return (
    <div
      className={`rounded-lg border p-3.5 ${
        highlight
          ? "border-teal-500/40 bg-slate-950/80"
          : "border-slate-800/80 bg-slate-950/50 opacity-85"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            result.stampedeProtectionEnabled
              ? "border-teal-500/40 bg-teal-500/15 text-teal-300"
              : "border-amber-500/40 bg-amber-500/15 text-amber-300"
          }`}
        >
          {result.stampedeProtectionEnabled ? "Mutex ON" : "Mutex OFF"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono">
        <div>
          <p className="text-[10px] text-slate-500">DB Queries</p>
          <p
            className={`text-lg font-bold tabular-nums ${
              result.dbQueriesExecuted > 1
                ? "text-rose-400"
                : "text-emerald-400"
            }`}
          >
            {result.dbQueriesExecuted}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500">Coalesced</p>
          <p className="text-lg font-bold text-teal-400 tabular-nums">
            {result.coalescedRequests}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500">Cache Hits</p>
          <p className="text-lg font-bold text-emerald-300 tabular-nums">
            {result.cacheHits}
          </p>
        </div>
      </div>

      {/* Visual Breakdown Bars */}
      <div className="mt-3 space-y-1.5 font-mono text-[10px]">
        <div className="flex items-center gap-2">
          <span className="w-16 text-slate-500">DB Hit</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                result.dbQueriesExecuted > 1 ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{ width: `${Math.max(result.dbQueriesExecuted > 0 ? 4 : 0, dbPct)}%` }}
            />
          </div>
          <span className="w-8 text-right text-slate-300 tabular-nums">
            {result.dbQueriesExecuted}/{result.concurrency}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 text-slate-500">Coalesced</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-teal-400 transition-all duration-500"
              style={{ width: `${coalPct}%` }}
            />
          </div>
          <span className="w-8 text-right text-slate-300 tabular-nums">
            {result.coalescedRequests}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 text-slate-500">Hits</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${hitPct}%` }}
            />
          </div>
          <span className="w-8 text-right text-slate-300 tabular-nums">
            {result.cacheHits}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-800/70 pt-2 font-mono text-[10px] text-slate-400">
        <span>Avg {formatMs(result.avgLatencyMs)}</span>
        <span>Max {formatMs(result.maxLatencyMs)}</span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        {result.explanation}
      </p>
    </div>
  );
}

function PenetrationResultCard({
  label,
  result,
  highlight,
}: {
  label: string;
  result: PenetrationExperimentResult;
  highlight?: boolean;
}) {
  const maxRef = Math.max(1, result.totalRequests);
  const dbPct = Math.min(100, (result.dbQueriesExecuted / maxRef) * 100);
  const nullPct = Math.min(100, (result.nullCacheHits / maxRef) * 100);

  return (
    <div
      className={`rounded-lg border p-3.5 ${
        highlight
          ? "border-violet-500/40 bg-slate-950/80"
          : "border-slate-800/80 bg-slate-950/50 opacity-85"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </span>
        <span
          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            result.nullCachingEnabled
              ? "border-violet-500/40 bg-violet-500/15 text-violet-300"
              : "border-rose-500/40 bg-rose-500/15 text-rose-300"
          }`}
        >
          {result.nullCachingEnabled ? "Null Cache ON" : "Null Cache OFF"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono">
        <div>
          <p className="text-[10px] text-slate-500">DB Queries</p>
          <p
            className={`text-lg font-bold tabular-nums ${
              result.dbQueriesExecuted > 1
                ? "text-rose-400"
                : "text-emerald-400"
            }`}
          >
            {result.dbQueriesExecuted}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500">NULL Hits</p>
          <p className="text-lg font-bold text-violet-400 tabular-nums">
            {result.nullCacheHits}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-slate-500">Avg Latency</p>
          <p className="text-lg font-bold text-sky-300 tabular-nums">
            {formatMs(result.avgLatencyMs)}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 font-mono text-[10px]">
        <div className="flex items-center gap-2">
          <span className="w-16 text-slate-500">DB Hit</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                result.dbQueriesExecuted > 1 ? "bg-rose-500" : "bg-amber-400"
              }`}
              style={{ width: `${dbPct}%` }}
            />
          </div>
          <span className="w-10 text-right text-slate-300 tabular-nums">
            {result.dbQueriesExecuted}/{result.totalRequests}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 text-slate-500">NULL Hit</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-violet-400 transition-all duration-500"
              style={{ width: `${nullPct}%` }}
            />
          </div>
          <span className="w-10 text-right text-slate-300 tabular-nums">
            {result.nullCacheHits}/{result.totalRequests}
          </span>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        {result.explanation}
      </p>
    </div>
  );
}

function BenchmarkChart({ result }: { result: BenchmarkExperimentResult }) {
  const count = Math.max(
    result.dbLatenciesMs.length,
    result.cacheLatenciesMs.length
  );
  if (count === 0) return null;

  const maxMs = Math.max(
    10,
    ...result.dbLatenciesMs,
    ...result.cacheLatenciesMs
  );
  const width = 680;
  const rowH = 22;
  const padL = 56;
  const padR = 76;
  const padT = 22;
  const height = padT + count * rowH + 16;
  const plotW = width - padL - padR;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[440px] h-auto select-none"
        role="img"
        aria-label="Grouped comparison of database versus cache latencies"
      >
        <text
          x={padL}
          y={12}
          className="fill-amber-400 font-mono text-[9.5px] font-semibold"
        >
          ■ PostgreSQL (Direct)
        </text>
        <text
          x={padL + 150}
          y={12}
          className="fill-emerald-400 font-mono text-[9.5px] font-semibold"
        >
          ■ Redis Cache (HIT)
        </text>

        {Array.from({ length: count }).map((_, idx) => {
          const y = padT + idx * rowH;
          const dbMs = result.dbLatenciesMs[idx] ?? 0;
          const cacheMs = result.cacheLatenciesMs[idx] ?? 0;
          const dbW = Math.max(3, (dbMs / maxMs) * plotW);
          const cacheW = Math.max(3, (cacheMs / maxMs) * plotW);
          return (
            <g key={idx}>
              <text
                x={padL - 8}
                y={y + 11}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[9px]"
              >
                Run #{idx + 1}
              </text>
              <rect
                x={padL}
                y={y + 2}
                width={dbW}
                height={7}
                rx={2}
                fill="#f59e0b"
                opacity={0.9}
              />
              <rect
                x={padL}
                y={y + 10.5}
                width={cacheW}
                height={7}
                rx={2}
                fill="#10b981"
                opacity={0.95}
              />
              <text
                x={width - 4}
                y={y + 12}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[8.5px]"
              >
                {formatMs(dbMs)} / {formatMs(cacheMs)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ExperimentsTab({
  config,
  products,
  apiOnline,
  configSaving,
  onUpdateConfig,
  onRunStampede,
  onRunPenetration,
  onRunBenchmark,
}: ExperimentsTabProps) {
  const defaultProductId = products[0]?.id ?? 1;

  const [stampedeProductId, setStampedeProductId] =
    useState<number>(defaultProductId);
  const [stampedeConcurrency, setStampedeConcurrency] = useState<number>(12);
  const [stampedeRunning, setStampedeRunning] = useState(false);
  const [stampedeLast, setStampedeLast] =
    useState<StampedeExperimentResult | null>(null);
  const [stampedePrev, setStampedePrev] =
    useState<StampedeExperimentResult | null>(null);

  const [missingId, setMissingId] = useState<number>(99999);
  const [penRequests, setPenRequests] = useState<number>(8);
  const [penRunning, setPenRunning] = useState(false);
  const [penLast, setPenLast] = useState<PenetrationExperimentResult | null>(
    null
  );
  const [penPrev, setPenPrev] = useState<PenetrationExperimentResult | null>(
    null
  );

  const [benchProductId, setBenchProductId] =
    useState<number>(defaultProductId);
  const [benchIterations, setBenchIterations] = useState<number>(10);
  const [benchRunning, setBenchRunning] = useState(false);
  const [benchResult, setBenchResult] =
    useState<BenchmarkExperimentResult | null>(null);

  useEffect(() => {
    if (products.length > 0) {
      if (!products.some((p) => p.id === stampedeProductId)) {
        setStampedeProductId(products[0].id);
      }
      if (!products.some((p) => p.id === benchProductId)) {
        setBenchProductId(products[0].id);
      }
    }
  }, [products, stampedeProductId, benchProductId]);

  const handleStampede = async () => {
    setStampedeRunning(true);
    try {
      const res = await onRunStampede(stampedeProductId, stampedeConcurrency);
      if (res) {
        setStampedePrev(stampedeLast);
        setStampedeLast(res);
      }
    } finally {
      setStampedeRunning(false);
    }
  };

  const handlePenetration = async () => {
    setPenRunning(true);
    try {
      const res = await onRunPenetration(missingId, penRequests);
      if (res) {
        setPenPrev(penLast);
        setPenLast(res);
      }
    } finally {
      setPenRunning(false);
    }
  };

  const handleBenchmark = async () => {
    setBenchRunning(true);
    try {
      const res = await onRunBenchmark(benchProductId, benchIterations);
      if (res) setBenchResult(res);
    } finally {
      setBenchRunning(false);
    }
  };

  const renderProductSelect = (
    value: number,
    onChange: (id: number) => void
  ) => (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none cursor-pointer"
    >
      {products.length > 0 ? (
        products.map((p) => (
          <option key={p.id} value={p.id}>
            #{p.id} · {p.name.slice(0, 28)}
          </option>
        ))
      ) : (
        <option value={value}>Product #{value}</option>
      )}
    </select>
  );

  return (
    <div className="space-y-4">
      {/* 1. Cache Stampede Simulator */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Cache Stampede (Thundering Herd) Simulator
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Evicts the product key and fires concurrent requests simultaneously.
              Compare how many identical queries hammer PostgreSQL with the
              distributed mutex lock OFF vs ON.
            </p>
          </div>

          <button
            type="button"
            disabled={!apiOnline || configSaving}
            onClick={() =>
              onUpdateConfig(
                { stampedeProtection: !config.stampedeProtection },
                `Stampede Protection → ${!config.stampedeProtection ? "ON" : "OFF"}`
              )
            }
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
              config.stampedeProtection
                ? "border-teal-500/50 bg-teal-500/15 text-teal-200"
                : "border-amber-500/50 bg-amber-500/15 text-amber-200"
            }`}
          >
            {config.stampedeProtection ? (
              <Shield className="h-3.5 w-3.5" />
            ) : (
              <ShieldOff className="h-3.5 w-3.5" />
            )}
            <span className="font-mono text-[11px]">
              Protection {config.stampedeProtection ? "ON" : "OFF"}
            </span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Target Product
            </label>
            {renderProductSelect(stampedeProductId, setStampedeProductId)}
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Concurrency
            </label>
            <input
              type="number"
              min={2}
              max={50}
              value={stampedeConcurrency}
              onChange={(e) => setStampedeConcurrency(Number(e.target.value))}
              className="w-24 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!apiOnline || stampedeRunning}
            onClick={handleStampede}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {stampedeRunning ? "Running burst..." : "Run Stampede Test"}
          </button>
        </div>

        {stampedeLast ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <StampedeResultCard
              label="Latest Run"
              result={stampedeLast}
              highlight
            />
            {stampedePrev ? (
              <StampedeResultCard
                label="Previous Run (Comparison)"
                result={stampedePrev}
              />
            ) : (
              <div className="flex items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/30 p-6 text-center text-xs text-slate-500">
                Flip <span className="mx-1 font-mono text-teal-300">Protection</span>{" "}
                above and re-run to compare side by side.
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* 2. Cache Penetration Simulator */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-violet-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Cache Penetration Simulator
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Repeatedly requests a non-existent ID that always misses Redis
              unless protected. Toggle Null Caching to store a short-lived{" "}
              <code className="font-mono text-violet-300">NULL</code> sentinel in
              Redis and shield PostgreSQL.
            </p>
          </div>

          <button
            type="button"
            disabled={!apiOnline || configSaving}
            onClick={() =>
              onUpdateConfig(
                { nullCachingEnabled: !config.nullCachingEnabled },
                `Null Caching → ${!config.nullCachingEnabled ? "ON" : "OFF"}`
              )
            }
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
              config.nullCachingEnabled
                ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                : "border-rose-500/50 bg-rose-500/15 text-rose-200"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span className="font-mono text-[11px]">
              Null Caching {config.nullCachingEnabled ? "ON" : "OFF"}
            </span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Missing Product ID
            </label>
            <input
              type="number"
              min={1}
              value={missingId}
              onChange={(e) => setMissingId(Number(e.target.value))}
              className="w-28 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Requests
            </label>
            <input
              type="number"
              min={2}
              max={50}
              value={penRequests}
              onChange={(e) => setPenRequests(Number(e.target.value))}
              className="w-24 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!apiOnline || penRunning}
            onClick={handlePenetration}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-4 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {penRunning ? "Sending probes..." : "Run Penetration Test"}
          </button>
        </div>

        {penLast ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <PenetrationResultCard
              label="Latest Run"
              result={penLast}
              highlight
            />
            {penPrev ? (
              <PenetrationResultCard
                label="Previous Run (Comparison)"
                result={penPrev}
              />
            ) : (
              <div className="flex items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/30 p-6 text-center text-xs text-slate-500">
                Toggle <span className="mx-1 font-mono text-violet-300">Null Caching</span>{" "}
                above and re-run to see side-by-side results.
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* 3. Cache vs DB Latency Benchmark */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Cache vs PostgreSQL Latency Benchmark
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Runs repeated sequential reads directly against PostgreSQL and
              through Redis to quantify real speedup for your current simulated
              DB latency (+{config.simulatedDbLatencyMs}ms).
            </p>
          </div>
          {benchResult ? (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-center">
              <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                {benchResult.speedupFactor.toFixed(1)}x faster
              </div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-emerald-400/80">
                Redis Speedup
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Target Product
            </label>
            {renderProductSelect(benchProductId, setBenchProductId)}
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Iterations
            </label>
            <input
              type="number"
              min={3}
              max={30}
              value={benchIterations}
              onChange={(e) => setBenchIterations(Number(e.target.value))}
              className="w-24 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!apiOnline || benchRunning}
            onClick={handleBenchmark}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            {benchRunning ? "Benchmarking..." : "Run Benchmark"}
          </button>
        </div>

        {benchResult ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-amber-500/30 bg-slate-950/60 p-3">
                <p className="text-[10px] uppercase tracking-wider text-amber-400/80">
                  PostgreSQL Avg
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold text-amber-300 tabular-nums">
                  {formatMs(benchResult.dbAvgMs)}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-slate-950/60 p-3">
                <p className="text-[10px] uppercase tracking-wider text-emerald-400/80">
                  Redis Cache Avg
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold text-emerald-300 tabular-nums">
                  {formatMs(benchResult.cacheAvgMs)}
                </p>
              </div>
              <div className="rounded-lg border border-sky-500/30 bg-slate-950/60 p-3">
                <p className="text-[10px] uppercase tracking-wider text-sky-400/80">
                  Time Saved / Req
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold text-sky-300 tabular-nums">
                  {formatMs(Math.max(0, benchResult.dbAvgMs - benchResult.cacheAvgMs))}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3.5">
              <BenchmarkChart result={benchResult} />
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
