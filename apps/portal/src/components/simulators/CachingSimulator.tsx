"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, Play, RotateCcw, Shield, Zap } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

type CacheStrategy =
  | "CACHE_ASIDE"
  | "READ_THROUGH"
  | "WRITE_THROUGH"
  | "WRITE_BEHIND"
  | "WRITE_AROUND";

interface CacheEntry {
  key: string;
  value: string;
  ttlRemaining: number;
  maxTtl: number;
  isNullSentinel: boolean;
}

interface LatencySample {
  id: number;
  label: string;
  ms: number;
  type: "HIT" | "MISS" | "NULL_HIT" | "WRITE";
}

interface TraceLog {
  id: number;
  ts: string;
  tag: "HIT" | "MISS" | "MUTEX" | "NULL" | "WRITE" | "WARN";
  msg: string;
}

interface CachingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

const STRATEGIES: { id: CacheStrategy; label: string; desc: string }[] = [
  { id: "CACHE_ASIDE", label: "Cache-Aside", desc: "App reads Redis; on miss loads DB & populates Redis." },
  { id: "READ_THROUGH", label: "Read-Through", desc: "Cache provider transparently loads DB on miss." },
  { id: "WRITE_THROUGH", label: "Write-Through", desc: "Writes sync to Redis + DB before returning 200." },
  { id: "WRITE_BEHIND", label: "Write-Behind", desc: "Writes ack in Redis immediately; async flush to DB." },
  { id: "WRITE_AROUND", label: "Write-Around", desc: "Writes go straight to DB, bypassing cache pollution." },
];

const PRODUCTS = ["product:101", "product:202", "product:303"];

function nowStr() {
  return new Date().toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" });
}

export function CachingSimulator({ scenarioTrigger }: CachingSimulatorProps) {
  const [cacheEnabled, setCacheEnabled] = useState(true);
  const [strategy, setStrategy] = useState<CacheStrategy>("CACHE_ASIDE");
  const [dbLatency, setDbLatency] = useState(140);
  const [stampedeMutex, setStampedeMutex] = useState(true);
  const [nullCaching, setNullCaching] = useState(true);
  const [selectedKey, setSelectedKey] = useState("product:101");

  const [entries, setEntries] = useState<CacheEntry[]>([
    { key: "product:101", value: "MacBook Pro M4 ($1,999)", ttlRemaining: 24, maxTtl: 30, isNullSentinel: false },
    { key: "product:202", value: "Mechanical KB ($179)", ttlRemaining: 16, maxTtl: 30, isNullSentinel: false },
  ]);
  const [stats, setStats] = useState({ hits: 0, misses: 0, dbReads: 0, dbWrites: 0 });
  const [samples, setSamples] = useState<LatencySample[]>([]);
  const [traces, setTraces] = useState<TraceLog[]>([
    { id: 1, ts: nowStr(), tag: "WRITE", msg: "Simulator initialized with 2 warm Redis keys (TTL 30s)." },
  ]);

  // Ticking TTL countdown
  useEffect(() => {
    const id = window.setInterval(() => {
      setEntries((prev) =>
        prev
          .map((e) => ({ ...e, ttlRemaining: Math.max(0, +(e.ttlRemaining - 0.5).toFixed(1)) }))
          .filter((e) => e.ttlRemaining > 0)
      );
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  const pushTrace = useCallback((tag: TraceLog["tag"], msg: string) => {
    setTraces((prev) => [{ id: Date.now() + Math.random(), ts: nowStr(), tag, msg }, ...prev.slice(0, 14)]);
  }, []);

  const pushSample = useCallback((label: string, ms: number, type: LatencySample["type"]) => {
    setSamples((prev) => [...prev.slice(-11), { id: Date.now() + Math.random(), label, ms, type }]);
  }, []);

  const simulateRead = useCallback(
    (key: string) => {
      const existsInDb = PRODUCTS.includes(key);
      if (!cacheEnabled) {
        setStats((s) => ({ ...s, misses: s.misses + 1, dbReads: s.dbReads + 1 }));
        pushSample("DB", dbLatency, "MISS");
        pushTrace("MISS", `Cache OFF -> Direct DB read ${key} (${dbLatency}ms).`);
        return;
      }

      const hit = entries.find((e) => e.key === key && e.ttlRemaining > 0);
      if (hit) {
        const ms = 2 + Math.floor(Math.random() * 4);
        setStats((s) => ({ ...s, hits: s.hits + 1 }));
        pushSample(hit.isNullSentinel ? "NULL" : "HIT", ms, hit.isNullSentinel ? "NULL_HIT" : "HIT");
        pushTrace(
          hit.isNullSentinel ? "NULL" : "HIT",
          hit.isNullSentinel
            ? `Null sentinel HIT for ${key} (${ms}ms) — DB shielded from ghost query.`
            : `${strategy} HIT on ${key} (${ms}ms, TTL ${hit.ttlRemaining.toFixed(1)}s left).`
        );
        return;
      }

      // Miss
      setStats((s) => ({ ...s, misses: s.misses + 1, dbReads: s.dbReads + 1 }));
      const totalMs = dbLatency + 3;
      pushSample("MISS", totalMs, "MISS");

      if (!existsInDb) {
        if (nullCaching) {
          setEntries((prev) => [
            { key, value: "__NULL__", ttlRemaining: 12, maxTtl: 12, isNullSentinel: true },
            ...prev.filter((e) => e.key !== key),
          ]);
          pushTrace("NULL", `DB returned 404 for ${key} (${totalMs}ms). Cached __NULL__ sentinel (12s TTL).`);
        } else {
          pushTrace("WARN", `Penetration MISS: ${key} not in DB (${totalMs}ms). Nothing cached.`);
        }
        return;
      }

      const val = key === "product:101" ? "MacBook Pro M4 ($1,999)" : key === "product:202" ? "Mechanical KB ($179)" : "4K OLED Monitor ($899)";
      setEntries((prev) => [
        { key, value: val, ttlRemaining: 30, maxTtl: 30, isNullSentinel: false },
        ...prev.filter((e) => e.key !== key),
      ]);
      pushTrace("MISS", `${strategy} MISS on ${key} -> Loaded DB (${totalMs}ms) & warmed Redis (TTL 30s).`);
    },
    [cacheEnabled, dbLatency, entries, nullCaching, pushSample, pushTrace, strategy]
  );

  const simulateWrite = () => {
    const ver = Math.floor(Math.random() * 900 + 100);
    const value = `Updated v${ver}`;
    if (strategy === "WRITE_BEHIND") {
      setEntries((prev) => [
        { key: selectedKey, value, ttlRemaining: 30, maxTtl: 30, isNullSentinel: false },
        ...prev.filter((e) => e.key !== selectedKey),
      ]);
      setStats((s) => ({ ...s, dbWrites: s.dbWrites + 1 }));
      pushSample("W-BHD", 4, "WRITE");
      pushTrace("WRITE", `WRITE_BEHIND ack ${selectedKey} in 4ms (async batch flush queued to Postgres).`);
    } else if (strategy === "WRITE_THROUGH") {
      const ms = dbLatency + 4;
      setEntries((prev) => [
        { key: selectedKey, value, ttlRemaining: 30, maxTtl: 30, isNullSentinel: false },
        ...prev.filter((e) => e.key !== selectedKey),
      ]);
      setStats((s) => ({ ...s, dbWrites: s.dbWrites + 1 }));
      pushSample("W-THR", ms, "WRITE");
      pushTrace("WRITE", `WRITE_THROUGH updated Redis + DB synchronously for ${selectedKey} (${ms}ms).`);
    } else if (strategy === "WRITE_AROUND") {
      setEntries((prev) => prev.filter((e) => e.key !== selectedKey));
      setStats((s) => ({ ...s, dbWrites: s.dbWrites + 1 }));
      pushSample("W-ARD", dbLatency, "WRITE");
      pushTrace("WRITE", `WRITE_AROUND wrote ${selectedKey} directly to DB (${dbLatency}ms); cache invalidated.`);
    } else {
      setEntries((prev) => prev.filter((e) => e.key !== selectedKey));
      setStats((s) => ({ ...s, dbWrites: s.dbWrites + 1 }));
      pushSample("W-INV", dbLatency + 2, "WRITE");
      pushTrace("WRITE", `${strategy} updated DB (${dbLatency}ms) and evicted ${selectedKey} from Redis.`);
    }
  };

  const runStampedeDemo = useCallback(() => {
    setEntries((prev) => prev.filter((e) => e.key !== "product:303"));
    if (stampedeMutex && cacheEnabled) {
      setStats((s) => ({
        hits: s.hits + 11,
        misses: s.misses + 1,
        dbReads: s.dbReads + 1,
        dbWrites: s.dbWrites,
      }));
      setEntries((prev) => [
        { key: "product:303", value: "4K OLED Monitor ($899)", ttlRemaining: 30, maxTtl: 30, isNullSentinel: false },
        ...prev.filter((e) => e.key !== "product:303"),
      ]);
      pushSample("LEADER", dbLatency + 4, "MISS");
      pushSample("COALESCED", 6, "HIT");
      pushTrace(
        "MUTEX",
        `Stampede Shield (12 concurrent reqs on product:303): 1 leader hit DB (${dbLatency}ms), 11 waited & got cache HIT (6ms).`
      );
    } else {
      setStats((s) => ({
        ...s,
        misses: s.misses + 12,
        dbReads: s.dbReads + 12,
      }));
      for (let i = 0; i < 4; i++) {
        pushSample("HERD", Math.round(dbLatency * (1.2 + i * 0.25)), "MISS");
      }
      pushTrace(
        "WARN",
        `THUNDERING HERD! 12 concurrent misses slammed Postgres simultaneously (12 DB queries, p99 ${Math.round(dbLatency * 2.1)}ms).`
      );
    }
  }, [cacheEnabled, dbLatency, pushSample, pushTrace, stampedeMutex]);

  const runPenetrationDemo = useCallback(() => {
    const ghostKey = "product:ghost-999";
    if (nullCaching && cacheEnabled) {
      setStats((s) => ({ ...s, misses: s.misses + 1, hits: s.hits + 9, dbReads: s.dbReads + 1 }));
      setEntries((prev) => [
        { key: ghostKey, value: "__NULL__", ttlRemaining: 12, maxTtl: 12, isNullSentinel: true },
        ...prev.filter((e) => e.key !== ghostKey),
      ]);
      pushSample("MISS", dbLatency, "MISS");
      pushSample("NULL", 3, "NULL_HIT");
      pushTrace(
        "NULL",
        `Penetration Guard (10 probes for ${ghostKey}): 1 DB query cached __NULL__, 9 blocked in Redis (3ms)!`
      );
    } else {
      setStats((s) => ({ ...s, misses: s.misses + 10, dbReads: s.dbReads + 10 }));
      pushSample("PENETRATE", dbLatency, "MISS");
      pushSample("PENETRATE", dbLatency + 20, "MISS");
      pushTrace(
        "WARN",
        `PENETRATION ATTACK: All 10 nonexistent key probes bypassed Redis and hit Postgres directly!`
      );
    }
  }, [cacheEnabled, dbLatency, pushSample, pushTrace]);

  useEffect(() => {
    if (!scenarioTrigger) return;
    if (scenarioTrigger.scenario === "stampede") runStampedeDemo();
    if (scenarioTrigger.scenario === "penetration") runPenetrationDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const reset = () => {
    setEntries([
      { key: "product:101", value: "MacBook Pro M4 ($1,999)", ttlRemaining: 28, maxTtl: 30, isNullSentinel: false },
    ]);
    setStats({ hits: 0, misses: 0, dbReads: 0, dbWrites: 0 });
    setSamples([]);
    setTraces([{ id: Date.now(), ts: nowStr(), tag: "WRITE", msg: "Simulator reset." }]);
  };

  const totalReqs = stats.hits + stats.misses;
  const hitRatio = totalReqs ? Math.round((stats.hits / totalReqs) * 100) : 0;
  const maxSampleMs = Math.max(dbLatency * 2.2, ...samples.map((s) => s.ms), 50);

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="studio-card rounded-2xl p-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Caching Strategy
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCacheEnabled((v) => !v)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  cacheEnabled
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                }`}
              >
                Cache: {cacheEnabled ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => setStampedeMutex((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  stampedeMutex
                    ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-[#060911] text-slate-500"
                }`}
              >
                <Shield className="h-3 w-3" /> Mutex {stampedeMutex ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                onClick={() => setNullCaching((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                  nullCaching
                    ? "border-violet-500/40 bg-violet-500/15 text-violet-300"
                    : "border-slate-700 bg-[#060911] text-slate-500"
                }`}
              >
                Null Cache {nullCaching ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-5">
            {STRATEGIES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStrategy(s.id)}
                className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  strategy === s.id
                    ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-200"
                    : "border-slate-800 bg-[#060911] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{s.label}</div>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {STRATEGIES.find((s) => s.id === strategy)?.desc}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#060911] px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-sky-500"
            >
              <option value="product:101">product:101 (Warm)</option>
              <option value="product:202">product:202</option>
              <option value="product:303">product:303 (Hot)</option>
              <option value="product:ghost-999">product:ghost-999 (404)</option>
            </select>
            <button
              type="button"
              onClick={() => simulateRead(selectedKey)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Play className="h-3.5 w-3.5" /> Read Key
            </button>
            <button
              type="button"
              onClick={simulateWrite}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
            >
              <Database className="h-3.5 w-3.5" /> Write Update
            </button>
            <button
              type="button"
              onClick={runStampedeDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
            >
              <Zap className="h-3.5 w-3.5" /> Stampede (12x)
            </button>
            <button
              type="button"
              onClick={runPenetrationDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              <Zap className="h-3.5 w-3.5" /> Penetration (10x)
            </button>
            <button
              type="button"
              onClick={reset}
              className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
              aria-label="Reset cache simulator"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* DB Latency Slider + KPI */}
        <div className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-400">
                Simulated DB Latency
              </span>
              <span className="font-mono font-bold text-amber-400 tabular-nums">{dbLatency} ms</span>
            </div>
            <input
              type="range"
              min={30}
              max={400}
              step={10}
              value={dbLatency}
              onChange={(e) => setDbLatency(Number(e.target.value))}
              className="telemetry-slider mt-3 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#060911] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Hit Ratio</div>
              <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">{hitRatio}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060911] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">DB Queries</div>
              <div className="font-mono text-lg font-bold text-amber-400 tabular-nums">
                {stats.dbReads}R / {stats.dbWrites}W
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060911] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Hits</div>
              <div className="font-mono text-base font-bold text-emerald-300 tabular-nums">{stats.hits}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060911] p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Misses</div>
              <div className="font-mono text-base font-bold text-rose-300 tabular-nums">{stats.misses}</div>
            </div>
          </div>
        </div>
      </div>

      {/* SVG Latency Bar Chart + Live TTL Bars */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="studio-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Request Latency Telemetry (SVG)
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-400" />HIT</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-violet-400" />NULL</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" />MISS</span>
            </div>
          </div>
          <svg viewBox="0 0 420 150" className="mt-3 w-full h-40">
            <line x1="28" y1="120" x2="408" y2="120" stroke="#1e293b" strokeWidth="1" />
            <line x1="28" y1="70" x2="408" y2="70" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="28" y1="20" x2="408" y2="20" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
            <text x="2" y="24" fill="#64748b" fontSize="9" fontFamily="monospace">{Math.round(maxSampleMs)}</text>
            <text x="2" y="74" fill="#64748b" fontSize="9" fontFamily="monospace">{Math.round(maxSampleMs / 2)}</text>
            <text x="12" y="123" fill="#64748b" fontSize="9" fontFamily="monospace">0</text>
            {samples.length === 0 ? (
              <text x="215" y="72" textAnchor="middle" fill="#64748b" fontSize="11">
                Send a read, write, or attack simulation to chart latency
              </text>
            ) : (
              samples.map((s, idx) => {
                const barW = 24;
                const x = 36 + idx * 31;
                const h = Math.max(4, (s.ms / maxSampleMs) * 100);
                const y = 120 - h;
                const color =
                  s.type === "HIT"
                    ? "#34d399"
                    : s.type === "NULL_HIT"
                    ? "#a78bfa"
                    : s.type === "WRITE"
                    ? "#38bdf8"
                    : "#fb7185";
                return (
                  <g key={s.id}>
                    <rect x={x} y={y} width={barW} height={h} rx="4" fill={color} fillOpacity="0.85" />
                    <text x={x + barW / 2} y={y - 4} textAnchor="middle" fill={color} fontSize="8" fontFamily="monospace">
                      {s.ms}
                    </text>
                    <text x={x + barW / 2} y={134} textAnchor="middle" fill="#64748b" fontSize="7.5" fontFamily="monospace">
                      {s.label.slice(0, 5)}
                    </text>
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Redis Keys & Ticking TTL
          </h3>
          <div className="mt-3 space-y-2.5 max-h-40 overflow-y-auto pr-1">
            {entries.length === 0 ? (
              <div className="py-10 text-center font-mono text-xs text-slate-500">
                Redis keyspace is empty.
              </div>
            ) : (
              entries.map((entry) => {
                const pct = Math.max(0, (entry.ttlRemaining / entry.maxTtl) * 100);
                return (
                  <div key={entry.key} className="rounded-xl border border-slate-800/80 bg-[#060911] p-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-200">{entry.key}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          entry.isNullSentinel ? "text-violet-300" : "text-emerald-300"
                        }`}
                      >
                        {entry.ttlRemaining.toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-slate-500">{entry.value}</div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          entry.isNullSentinel ? "bg-violet-400" : "bg-emerald-400"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Trace Log */}
      <div className="studio-card rounded-2xl p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Step-by-Step Execution Trace
        </h3>
        <div className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto font-mono text-[11px]">
          {traces.map((t) => {
            const cls =
              t.tag === "HIT"
                ? "text-emerald-300 bg-emerald-500/10 border-emerald-500/25"
                : t.tag === "NULL"
                ? "text-violet-300 bg-violet-500/10 border-violet-500/25"
                : t.tag === "MUTEX"
                ? "text-sky-300 bg-sky-500/10 border-sky-500/25"
                : t.tag === "WARN"
                ? "text-rose-300 bg-rose-500/10 border-rose-500/25"
                : t.tag === "MISS"
                ? "text-amber-300 bg-amber-500/10 border-amber-500/25"
                : "text-slate-300 bg-slate-800/60 border-slate-700";
            return (
              <div key={t.id} className="flex items-start gap-2 rounded-lg border border-slate-800/60 bg-[#060911] px-2.5 py-1.5">
                <span className="text-slate-600 shrink-0">{t.ts}</span>
                <span className={`rounded border px-1.5 py-0 text-[10px] font-semibold shrink-0 ${cls}`}>
                  {t.tag}
                </span>
                <span className="text-slate-300">{t.msg}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
