"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Flame,
  KeyRound,
  RefreshCw,
  Terminal,
  Timer,
  Trash2,
} from "lucide-react";
import type {
  CacheMetricsResponse,
  LatencyPoint,
  RedisKeyInfo,
} from "@/lib/types";
import { getStatusStyle } from "@/lib/constants";
import {
  formatBytes,
  formatMs,
  formatTime,
  formatTtl,
  tryPrettyJson,
} from "@/lib/format";

interface InspectorTabProps {
  keys: RedisKeyInfo[];
  keyTtlOverride: Map<string, number>;
  keyInitialTtl: Map<string, number>;
  metrics: CacheMetricsResponse | null;
  apiOnline: boolean;
  busyAction: string | null;
  onRefresh: () => Promise<void>;
  onWarmCache: () => Promise<void>;
  onFlushCache: () => Promise<void>;
  onSetKeyTtl: (key: string, ttlSeconds: number) => Promise<void>;
  onDeleteKey: (key: string) => Promise<void>;
}

function LatencyChart({ series }: { series: LatencyPoint[] }) {
  const recent = series.slice(-40);

  if (recent.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/50 text-xs text-slate-500">
        No latency samples recorded yet. Trigger requests in the Playground tab.
      </div>
    );
  }

  const maxMs = Math.max(10, ...recent.map((p) => p.latencyMs));
  const width = 680;
  const height = 185;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const barStep = plotW / recent.length;
  const barW = Math.max(4, Math.min(18, barStep * 0.72));

  const ticks = [0, 0.5, 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[420px] h-auto select-none"
        role="img"
        aria-label="Hit versus miss latency bar chart"
      >
        {/* Y Gridlines */}
        {ticks.map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[9px]"
              >
                {Math.round(maxMs * t)}ms
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {recent.map((pt, idx) => {
          const ratio = Math.max(0.02, pt.latencyMs / maxMs);
          const barH = ratio * plotH;
          const x = padL + idx * barStep + (barStep - barW) / 2;
          const y = padT + plotH - barH;
          const style = getStatusStyle(pt.cacheStatus);
          return (
            <g key={`${pt.seq}-${idx}`}>
              <title>
                {`#${pt.seq} ${pt.operation} · ${pt.cacheStatus} · ${formatMs(pt.latencyMs)}`}
              </title>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={2.5}
                fill={style.hex}
                opacity={0.88}
                className="transition-all duration-200 hover:opacity-100"
              />
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={padL}
          y1={padT + plotH}
          x2={width - padR}
          y2={padT + plotH}
          stroke="#334155"
        />

        {/* X labels */}
        <text
          x={padL}
          y={height - 8}
          className="fill-slate-500 font-mono text-[9px]"
        >
          #{recent[0]?.seq ?? 1}
        </text>
        <text
          x={width - padR}
          y={height - 8}
          textAnchor="end"
          className="fill-slate-500 font-mono text-[9px]"
        >
          #{recent[recent.length - 1]?.seq ?? recent.length} (latest)
        </text>
      </svg>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-emerald-500" />
          HIT
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-amber-500" />
          MISS
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-rose-500" />
          BYPASSED
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-violet-400" />
          NULL_HIT
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-sky-400" />
          WRITE_*
        </span>
      </div>
    </div>
  );
}

export function InspectorTab({
  keys,
  keyTtlOverride,
  keyInitialTtl,
  metrics,
  apiOnline,
  busyAction,
  onRefresh,
  onWarmCache,
  onFlushCache,
  onSetKeyTtl,
  onDeleteKey,
}: InspectorTabProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [ttlDrafts, setTtlDrafts] = useState<Record<string, string>>({});
  const [sourceFilter, setSourceFilter] = useState<
    "ALL" | "REDIS" | "POSTGRES" | "SYSTEM"
  >("ALL");

  const redis = metrics?.redis;
  const usedBytes = redis?.usedMemoryBytes ?? 0;
  const maxBytes = redis?.maxMemoryBytes ?? 0;
  const memPct = maxBytes > 0 ? Math.min(100, (usedBytes / maxBytes) * 100) : 0;

  const filteredLogs = useMemo(() => {
    const logs = metrics?.commandLog ?? [];
    if (sourceFilter === "ALL") return logs;
    return logs.filter(
      (l) => (l.source || "").toUpperCase() === sourceFilter
    );
  }, [metrics?.commandLog, sourceFilter]);

  const sourceBadge = (source: string) => {
    switch (source.toUpperCase()) {
      case "REDIS":
        return "border-emerald-500/35 bg-emerald-500/10 text-emerald-300";
      case "POSTGRES":
        return "border-amber-500/35 bg-amber-500/10 text-amber-300";
      default:
        return "border-sky-500/35 bg-sky-500/10 text-sky-300";
    }
  };

  return (
    <div className="space-y-4">
      {/* Action Bar + Memory Meter */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Redis Keyspace Inspector
              </h2>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                {keys.length} keys
              </span>
            </div>

            <div className="flex items-center gap-2.5 min-w-[200px]">
              <div className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                {redis?.usedMemoryHuman || formatBytes(usedBytes)}
                {maxBytes > 0 ? ` / ${formatBytes(maxBytes)}` : ""}
              </div>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    memPct > 85
                      ? "bg-rose-500"
                      : memPct > 65
                        ? "bg-amber-500"
                        : "bg-sky-500"
                  }`}
                  style={{ width: `${Math.max(2, memPct)}%` }}
                />
              </div>
              <span className="hidden font-mono text-[10px] text-slate-500 md:inline">
                {redis?.maxMemoryPolicy || "—"} · evicted: {redis?.evictedKeys ?? 0} · expired: {redis?.expiredKeys ?? 0}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!apiOnline}
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              disabled={!apiOnline || busyAction === "warm"}
              onClick={onWarmCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/20 cursor-pointer disabled:opacity-50"
            >
              <Flame className="h-3.5 w-3.5" />
              Warm Cache
            </button>
            <button
              type="button"
              disabled={!apiOnline || busyAction === "flush"}
              onClick={onFlushCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Flush All
            </button>
          </div>
        </div>
      </section>

      {/* Live Keyspace Table */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-slate-950/70 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="px-3 py-2.5">Key</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Live TTL Countdown</th>
                <th className="px-3 py-2.5 text-right">Size</th>
                <th className="px-3 py-2.5">Set TTL (EXPIRE)</th>
                <th className="px-4 py-2.5 text-right">Evict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {keys.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    {apiOnline
                      ? "Redis keyspace is empty. Warm the cache or trigger GET requests in the Playground tab."
                      : "Connect to backend API to inspect live Redis keys."}
                  </td>
                </tr>
              ) : (
                keys.map((k) => {
                  const currentTtl = keyTtlOverride.get(k.key) ?? k.ttlSeconds;
                  const maxObserved = Math.max(
                    keyInitialTtl.get(k.key) ?? k.ttlSeconds,
                    k.ttlSeconds,
                    1
                  );
                  const ttlPct =
                    currentTtl === -1
                      ? 100
                      : currentTtl <= 0
                        ? 0
                        : Math.min(100, (currentTtl / maxObserved) * 100);
                  const isExpanded = expandedKey === k.key;
                  const draft = ttlDrafts[k.key] ?? "";

                  return (
                    <tr
                      key={k.key}
                      className="group transition-colors hover:bg-slate-800/35 align-top"
                    >
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedKey(isExpanded ? null : k.key)
                          }
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                          aria-label={`Toggle preview for ${k.key}`}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sky-300 font-medium break-all">
                            {k.key}
                          </span>
                          {k.isNullSentinel ? (
                            <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.2 text-[9px] font-bold uppercase text-violet-300">
                              NULL SENTINEL
                            </span>
                          ) : null}
                        </div>
                        {isExpanded ? (
                          <pre className="mt-2 max-h-48 max-w-xl overflow-auto rounded-lg border border-slate-800 bg-[#05080f] p-2.5 text-[10px] leading-relaxed text-emerald-300/90">
                            {tryPrettyJson(k.valuePreview)}
                          </pre>
                        ) : (
                          <p className="mt-0.5 max-w-xs truncate text-[10px] text-slate-500">
                            {k.valuePreview}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                        {k.type}
                      </td>
                      <td className="px-3 py-2.5 min-w-[160px]">
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              currentTtl === -1
                                ? "text-slate-400"
                                : currentTtl <= 0
                                  ? "text-rose-400"
                                  : currentTtl <= 10
                                    ? "text-amber-400"
                                    : "text-emerald-400"
                            }`}
                          >
                            <Timer className="h-3 w-3" />
                            {formatTtl(currentTtl)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              currentTtl === -1
                                ? "bg-slate-600"
                                : currentTtl <= 10
                                  ? "bg-amber-500"
                                  : k.isNullSentinel
                                    ? "bg-violet-500"
                                    : "bg-emerald-500"
                            }`}
                            style={{ width: `${ttlPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                        {formatBytes(k.sizeBytes)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={3600}
                            placeholder="sec"
                            value={draft}
                            onChange={(e) =>
                              setTtlDrafts((prev) => ({
                                ...prev,
                                [k.key]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const parsed = Number(draft);
                                if (Number.isInteger(parsed) && parsed > 0) {
                                  onSetKeyTtl(k.key, parsed);
                                  setTtlDrafts((prev) => ({
                                    ...prev,
                                    [k.key]: "",
                                  }));
                                }
                              }
                            }}
                            className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!apiOnline}
                            onClick={() => {
                              const parsed = Number(draft);
                              if (Number.isInteger(parsed) && parsed > 0) {
                                onSetKeyTtl(k.key, parsed);
                                setTtlDrafts((prev) => ({
                                  ...prev,
                                  [k.key]: "",
                                }));
                              }
                            }}
                            className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 cursor-pointer disabled:opacity-50"
                          >
                            EXPIRE
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!apiOnline}
                          onClick={() => onDeleteKey(k.key)}
                          className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          DEL
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Latency Bar Chart + Command Console */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* SVG Hit-vs-Miss Latency Bar Chart */}
        <section className="xl:col-span-5 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Latency Distribution (Last 40 Ops)
              </h3>
            </div>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
              {metrics?.latencySeries?.length ?? 0} total
            </span>
          </div>
          <LatencyChart series={metrics?.latencySeries ?? []} />
        </section>

        {/* Live Redis / SQL Command Console */}
        <section className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-slate-900/70 flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-100">
                Live Redis / SQL Command Console
              </h3>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              {(["ALL", "REDIS", "POSTGRES", "SYSTEM"] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                    sourceFilter === src
                      ? "bg-slate-800 text-sky-300"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto bg-[#05080f] p-3 font-mono text-[11px]">
            {filteredLogs.length === 0 ? (
              <p className="py-8 text-center text-slate-600">
                No {sourceFilter === "ALL" ? "" : sourceFilter + " "}commands logged yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="grid grid-cols-1 gap-1 rounded border border-slate-800/60 bg-slate-950/60 px-2.5 py-1.5 sm:grid-cols-[72px_78px_1fr_auto] sm:items-center sm:gap-2"
                  >
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {formatTime(entry.timestamp)}
                    </span>
                    <span
                      className={`w-fit rounded border px-1.5 py-0.2 text-[9px] font-bold uppercase ${sourceBadge(
                        entry.source
                      )}`}
                    >
                      {entry.source}
                    </span>
                    <div className="min-w-0">
                      <span className="text-slate-200 break-all">
                        {entry.command}
                      </span>
                      {entry.result ? (
                        <span className="ml-2 text-slate-500">
                          → {entry.result}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-right text-[10px] text-sky-400 tabular-nums whitespace-nowrap">
                      {formatMs(entry.latencyMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
