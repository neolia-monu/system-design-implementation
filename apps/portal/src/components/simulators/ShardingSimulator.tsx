"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, RotateCcw, Send, ShieldCheck, Zap } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

type ShardStrategy = "HASH_MODULO" | "RANGE_BASED" | "GEO_DIRECTORY";
type SkewMode = "UNIFORM" | "HOT_RANGE" | "APAC_SPIKE";

interface ShardingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

export function ShardingSimulator({ scenarioTrigger }: ShardingSimulatorProps) {
  const [strategy, setStrategy] = useState<ShardStrategy>("HASH_MODULO");
  const [counts, setCounts] = useState<[number, number, number]>([18, 17, 19]);
  const [ryowEnabled, setRyowEnabled] = useState(true);
  const [primaryVer, setPrimaryVer] = useState(5);
  const [replicaVer, setReplicaVer] = useState(4);
  const [lagMs, setLagMs] = useState(450);
  const [lastReadNote, setLastReadNote] = useState("Replica lags behind Shard 0 by async WAL streaming.");

  const runWorkload = (mode: SkewMode) => {
    const next: [number, number, number] = [...counts] as [number, number, number];
    for (let i = 0; i < 30; i++) {
      let idx = 0;
      if (mode === "UNIFORM") {
        idx = strategy === "HASH_MODULO" ? i % 3 : i % 3;
      } else if (mode === "HOT_RANGE") {
        idx = strategy === "RANGE_BASED" ? 2 : i % 3;
      } else {
        idx = strategy === "GEO_DIRECTORY" ? 2 : i % 3;
      }
      next[idx]++;
    }
    setCounts(next);
    setLastReadNote(
      mode === "HOT_RANGE" && strategy === "RANGE_BASED"
        ? "HOT-SHARD SKEW! 30/30 new 2026 timestamp writes hammered shard-2."
        : mode === "APAC_SPIKE" && strategy === "GEO_DIRECTORY"
        ? "APAC traffic spike concentrated on geo-shard-2 (Singapore)."
        : `Dispatched 30 balanced writes via ${strategy}.`
    );
  };

  const writeAndRead = useCallback(() => {
    const newVer = primaryVer + 1;
    setPrimaryVer(newVer);
    setReplicaVer(newVer - 1);
    if (ryowEnabled) {
      setLastReadNote(
        `WRITE v${newVer} to Shard 0 -> RYOW Guard pinned immediate read to PRIMARY -> Returned fresh v${newVer}!`
      );
    } else {
      setLastReadNote(
        `STALE READ! Wrote v${newVer} to Shard 0, read hit Replica-0 (${lagMs}ms lag) -> Returned old v${newVer - 1}!`
      );
    }
  }, [lagMs, primaryVer, ryowEnabled]);

  useEffect(() => {
    if (scenarioTrigger?.scenario === "replication-lag") {
      setRyowEnabled(false);
      writeAndRead();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const reset = () => {
    setCounts([18, 17, 19]);
    setPrimaryVer(5);
    setReplicaVer(4);
    setLastReadNote("Shards and async replica reset.");
  };

  const total = Math.max(1, counts[0] + counts[1] + counts[2]);
  const labels =
    strategy === "RANGE_BASED"
      ? ["2024 range", "2025 range", "2026 (HOT)"]
      : strategy === "GEO_DIRECTORY"
      ? ["US-EAST", "EU-WEST", "APAC"]
      : ["hash % 3 == 0", "hash % 3 == 1", "hash % 3 == 2"];

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["HASH_MODULO", "RANGE_BASED", "GEO_DIRECTORY"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStrategy(st)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                strategy === st
                  ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-200"
                  : "border-slate-800 bg-[#060911] text-slate-400"
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRyowEnabled((v) => !v)}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              ryowEnabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            RYOW Guard: {ryowEnabled ? "ON" : "OFF"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runWorkload("UNIFORM")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            <Send className="h-3.5 w-3.5" /> Uniform (+30)
          </button>
          <button
            type="button"
            onClick={() => runWorkload("HOT_RANGE")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> Hot Range Skew
          </button>
          <button
            type="button"
            onClick={() => runWorkload("APAC_SPIKE")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> APAC Spike
          </button>
          <button
            type="button"
            onClick={writeAndRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
          >
            <Database className="h-3.5 w-3.5" /> Write + Immediate Read
          </button>
          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Reset sharding simulator"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-mono text-[11px] text-indigo-200">{lastReadNote}</p>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-slate-400">Replica lag: {lagMs}ms</span>
            <input
              type="range"
              min={50}
              max={1200}
              step={50}
              value={lagMs}
              onChange={(e) => setLagMs(Number(e.target.value))}
              className="telemetry-slider w-28"
            />
          </div>
        </div>
      </div>

      {/* SVG Diagram */}
      <div className="studio-card rounded-2xl p-4">
        <svg viewBox="0 0 740 230" className="w-full h-auto max-h-64">
          {/* Router */}
          <rect x="20" y="82" width="142" height="66" rx="12" fill="#0b1628" stroke="#818cf8" strokeWidth="1.8" />
          <text x="91" y="109" textAnchor="middle" fill="#a5b4fc" fontSize="12" fontWeight="700">Shard Router</text>
          <text x="91" y="128" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">{strategy}</text>

          {/* 3 Primary Shards */}
          {[0, 1, 2].map((i) => {
            const cy = 44 + i * 71;
            const share = Math.round((counts[i] / total) * 100);
            const hot = share >= 52;
            const stroke = hot ? "#fb7185" : "#38bdf8";
            return (
              <g key={i}>
                <path
                  d={`M 162 115 C 215 115, 215 ${cy}, 268 ${cy}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={hot ? 2.6 : 1.5}
                  strokeDasharray="5 5"
                  className="animate-flow-dash"
                />
                <rect x="268" y={cy - 26} width="192" height="52" rx="11" fill="#060911" stroke={stroke} strokeWidth={hot ? 2 : 1.5} />
                <text x="282" y={cy - 6} fill="#f1f5f9" fontSize="11" fontWeight="700" fontFamily="monospace">
                  shard-{i} (:{5440 + i})
                </text>
                <text x="448" y={cy - 6} textAnchor="end" fill={hot ? "#fda4af" : "#7dd3fc"} fontSize="10" fontWeight="700" fontFamily="monospace">
                  {share}%
                </text>
                <text x="282" y={cy + 13} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                  {labels[i]} · {counts[i]} rows{i === 0 ? ` · v${primaryVer}` : ""}
                </text>
              </g>
            );
          })}

          {/* Async Lag -> Replica 0 */}
          <line x1="460" y1="44" x2="546" y2="44" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="4 4" className="animate-flow-dash-slow" />
          <text x="503" y="34" textAnchor="middle" fill="#fcd34d" fontSize="8.5" fontFamily="monospace">
            {lagMs}ms lag
          </text>
          <rect x="546" y="18" width="174" height="54" rx="11" fill="#171207" stroke="#f59e0b" strokeWidth="1.6" />
          <text x="633" y="40" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700" fontFamily="monospace">
            replica-0 (:5443)
          </text>
          <text x="633" y="58" textAnchor="middle" fill={replicaVer < primaryVer ? "#fb7185" : "#34d399"} fontSize="9.5" fontFamily="monospace">
            version: v{replicaVer} {replicaVer < primaryVer ? "(STALE)" : "(SYNC)"}
          </text>

          {/* RYOW legend box */}
          <rect x="546" y="102" width="174" height="68" rx="11" fill="#060911" stroke={ryowEnabled ? "#34d399" : "#334155"} strokeWidth="1.5" />
          <text x="633" y="126" textAnchor="middle" fill={ryowEnabled ? "#6ee7b7" : "#94a3b8"} fontSize="10.5" fontWeight="700">
            RYOW Guard: {ryowEnabled ? "ON" : "OFF"}
          </text>
          <text x="633" y="145" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
            {ryowEnabled ? "Reads pinned to shard-0" : "Reads hit lagging replica"}
          </text>
          <text x="633" y="160" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
            primary v{primaryVer} / rep v{replicaVer}
          </text>
        </svg>
      </div>
    </div>
  );
}
