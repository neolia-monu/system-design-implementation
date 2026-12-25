"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Minus, Search, Sparkles } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

interface ConsistentHashingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

const SHARD_COLORS: Record<string, string> = {
  "shard-1": "#38bdf8",
  "shard-2": "#34d399",
  "shard-3": "#a78bfa",
  "shard-4": "#f59e0b",
};

function hashAngle(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 36000) / 100;
}

function buildRing(shards: string[], vnodes: number) {
  const pts: { shard: string; angle: number }[] = [];
  shards.forEach((shard) => {
    for (let i = 0; i < vnodes; i++) {
      pts.push({ shard, angle: hashAngle(`${shard}#vnode-${i}`) });
    }
  });
  return pts.sort((a, b) => a.angle - b.angle);
}

function findOwner(ring: { shard: string; angle: number }[], keyAngle: number) {
  const found = ring.find((p) => p.angle >= keyAngle);
  return found ?? ring[0];
}

function moduloOwner(key: string, shards: string[]) {
  const idx = Math.floor((hashAngle(key) / 360) * 1000) % shards.length;
  return shards[idx];
}

const SAMPLE_KEYS = Array.from({ length: 120 }, (_, i) => `user:session:${i + 1}`);

export function ConsistentHashingSimulator({ scenarioTrigger }: ConsistentHashingSimulatorProps) {
  const [vnodes, setVnodes] = useState(24);
  const [hasShard4, setHasShard4] = useState(false);
  const [lookupKey, setLookupKey] = useState("celebrity:42");
  const [salting, setSalting] = useState(false);

  useEffect(() => {
    if (scenarioTrigger?.scenario === "join-shard4") setHasShard4(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const baseShards = ["shard-1", "shard-2", "shard-3"];
  const activeShards = hasShard4 ? [...baseShards, "shard-4"] : baseShards;

  const ring3 = useMemo(() => buildRing(baseShards, vnodes), [vnodes]);
  const ring4 = useMemo(() => buildRing([...baseShards, "shard-4"], vnodes), [vnodes]);
  const activeRing = hasShard4 ? ring4 : ring3;

  const migrationStats = useMemo(() => {
    let ringMoved = 0;
    let modMoved = 0;
    SAMPLE_KEYS.forEach((k) => {
      const a = hashAngle(k);
      if (findOwner(ring3, a).shard !== findOwner(ring4, a).shard) ringMoved++;
      if (moduloOwner(k, baseShards) !== moduloOwner(k, [...baseShards, "shard-4"])) modMoved++;
    });
    return {
      ringPct: Math.round((ringMoved / SAMPLE_KEYS.length) * 100),
      modPct: Math.round((modMoved / SAMPLE_KEYS.length) * 100),
    };
  }, [ring3, ring4]);

  const effectiveKeys = salting
    ? [`${lookupKey}:0`, `${lookupKey}:1`, `${lookupKey}:2`]
    : [lookupKey];

  const lookups = effectiveKeys.map((k) => {
    const angle = hashAngle(k);
    const owner = findOwner(activeRing, angle);
    return { key: k, angle, owner };
  });

  const cx = 165;
  const cy = 165;
  const r = 122;

  const polar = (deg: number, radius = r) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const arcPath = (startDeg: number, endDeg: number) => {
    let span = endDeg - startDeg;
    if (span < 0) span += 360;
    const p1 = polar(startDeg, r - 10);
    const p2 = polar(endDeg, r - 10);
    const large = span > 180 ? 1 : 0;
    return `M ${p1.x} ${p1.y} A ${r - 10} ${r - 10} 0 ${large} 1 ${p2.x} ${p2.y}`;
  };

  const shardCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    activeShards.forEach((s) => (counts[s] = 0));
    SAMPLE_KEYS.forEach((k) => {
      counts[findOwner(activeRing, hashAngle(k)).shard]++;
    });
    return counts;
  }, [activeRing, activeShards]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* SVG Hash Ring */}
      <div className="studio-card rounded-2xl p-4 flex flex-col items-center">
        <div className="flex w-full items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Hash Ring (0°–360°)
          </h3>
          <span className="font-mono text-[11px] text-violet-300">
            {activeShards.length * vnodes} total vnodes
          </span>
        </div>

        <svg viewBox="0 0 330 330" className="w-full max-w-[330px]">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e293b" strokeWidth="10" />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 5" />

          {/* Lookup clockwise arcs */}
          {lookups.map((lk) => (
            <path
              key={`arc-${lk.key}`}
              d={arcPath(lk.angle, lk.owner.angle)}
              fill="none"
              stroke={SHARD_COLORS[lk.owner.shard]}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="6 4"
              className="animate-flow-dash"
            />
          ))}

          {/* Vnode markers */}
          {activeRing.slice(0, 180).map((pt, idx) => {
            const p = polar(pt.angle, r);
            return <circle key={idx} cx={p.x} cy={p.y} r="3.4" fill={SHARD_COLORS[pt.shard]} fillOpacity="0.88" />;
          })}

          {/* Lookup key dots */}
          {lookups.map((lk) => {
            const p = polar(lk.angle, r + 14);
            return (
              <g key={`dot-${lk.key}`}>
                <circle cx={p.x} cy={p.y} r="6" fill="#060911" stroke="#fb7185" strokeWidth="2.2" />
                <text
                  x={p.x}
                  y={p.y - 10}
                  textAnchor="middle"
                  fill="#fda4af"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  {Math.round(lk.angle)}°
                </text>
              </g>
            );
          })}

          {/* Center label */}
          <text x={cx} y={cy - 10} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {salting ? "SALTED FANOUT" : "CLOCKWISE OWNER"}
          </text>
          <text x={cx} y={cy + 12} textAnchor="middle" fill="#f8fafc" fontSize="15" fontWeight="700" fontFamily="monospace">
            {salting ? `${new Set(lookups.map((l) => l.owner.shard)).size} shards` : lookups[0].owner.shard}
          </text>
          <text x={cx} y={cy + 30} textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="monospace">
            {activeShards.length} active shards
          </text>
        </svg>

        <div className="flex flex-wrap justify-center gap-3 text-[11px] font-mono">
          {activeShards.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SHARD_COLORS[s] }} />
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Controls & Migration Telemetry */}
      <div className="space-y-4">
        <div className="studio-card rounded-2xl p-4 space-y-4">
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-400">
                Virtual Nodes per Shard
              </span>
              <span className="font-mono font-bold text-violet-300">{vnodes} vnodes</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={vnodes}
              onChange={(e) => setVnodes(Number(e.target.value))}
              className="telemetry-slider mt-2 w-full"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHasShard4((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                hasShard4
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              }`}
            >
              {hasShard4 ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {hasShard4 ? "Leave shard-4 (4 -> 3)" : "Join shard-4 (3 -> 4)"}
            </button>

            <button
              type="button"
              onClick={() => setSalting((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                salting
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-700 bg-[#060911] text-slate-300"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Hot-Key Salting: {salting ? "ON" : "OFF"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={lookupKey}
                onChange={(e) => setLookupKey(e.target.value)}
                placeholder="Key to route on ring..."
                className="w-full rounded-lg border border-slate-700 bg-[#060911] py-1.5 pl-8 pr-3 font-mono text-xs text-slate-200 outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060911] p-3 font-mono text-[11px] space-y-1">
            {lookups.map((lk) => (
              <div key={lk.key} className="flex justify-between">
                <span className="text-slate-300">{lk.key}</span>
                <span style={{ color: SHARD_COLORS[lk.owner.shard] }}>
                  {lk.angle.toFixed(1)}° → {lk.owner.shard} ({lk.owner.angle.toFixed(1)}°)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Migration Comparison */}
        <div className="studio-card rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Key Migration (3 → 4 Shards, 120 Sample Keys)
          </h3>
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span className="text-emerald-300">Consistent Hash Ring</span>
              <span className="font-bold text-emerald-400">{migrationStats.ringPct}% moved (~K/N)</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${migrationStats.ringPct}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span className="text-rose-300">Naive Modulo (hash % N)</span>
              <span className="font-bold text-rose-400">{migrationStats.modPct}% moved (storm!)</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${migrationStats.modPct}%` }} />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {activeShards.map((s) => (
              <div key={s} className="rounded-lg border border-slate-800 bg-[#060911] p-2 text-center font-mono">
                <div className="text-[10px]" style={{ color: SHARD_COLORS[s] }}>{s}</div>
                <div className="text-sm font-bold text-slate-100">{shardCounts[s]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
