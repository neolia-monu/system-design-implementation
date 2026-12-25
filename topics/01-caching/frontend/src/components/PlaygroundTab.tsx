"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  DatabaseZap,
  Edit3,
  Eye,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShoppingCart,
  Sliders,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  ApiTraceResponse,
  CacheConfig,
  EvictionPolicy,
  Product,
  RedisKeyInfo,
} from "@/lib/types";
import {
  EVICTION_POLICIES,
  MAX_MEMORY_OPTIONS,
  SCENARIO_PRESETS,
  STRATEGIES,
  getStatusStyle,
  isPresetActive,
  type ScenarioPreset,
} from "@/lib/constants";
import { formatCurrency, formatMs, formatTime, formatTtl } from "@/lib/format";
import { ArchitectureDiagram } from "./ArchitectureDiagram";

const PRESET_ICONS: Record<string, typeof ShoppingCart> = {
  "high-read-ecommerce": ShoppingCart,
  "write-heavy-inventory": DatabaseZap,
  "thundering-herd-shield": Shield,
  "penetration-guard": ShieldAlert,
};

const PRESET_ACCENT_CLASSES: Record<
  ScenarioPreset["accent"],
  {
    activeCard: string;
    activeIcon: string;
    activeBadge: string;
    hoverBorder: string;
  }
> = {
  sky: {
    activeCard:
      "border-sky-500/60 bg-sky-500/15 shadow-[0_0_16px_rgba(56,189,248,0.12)]",
    activeIcon: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    activeBadge: "border-sky-500/40 bg-sky-500/20 text-sky-200",
    hoverBorder: "hover:border-sky-500/40",
  },
  cyan: {
    activeCard:
      "border-cyan-500/60 bg-cyan-500/15 shadow-[0_0_16px_rgba(34,211,238,0.12)]",
    activeIcon: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
    activeBadge: "border-cyan-500/40 bg-cyan-500/20 text-cyan-200",
    hoverBorder: "hover:border-cyan-500/40",
  },
  teal: {
    activeCard:
      "border-teal-500/60 bg-teal-500/15 shadow-[0_0_16px_rgba(45,212,191,0.12)]",
    activeIcon: "border-teal-500/40 bg-teal-500/15 text-teal-300",
    activeBadge: "border-teal-500/40 bg-teal-500/20 text-teal-200",
    hoverBorder: "hover:border-teal-500/40",
  },
  violet: {
    activeCard:
      "border-violet-500/60 bg-violet-500/15 shadow-[0_0_16px_rgba(167,139,250,0.12)]",
    activeIcon: "border-violet-500/40 bg-violet-500/15 text-violet-300",
    activeBadge: "border-violet-500/40 bg-violet-500/20 text-violet-200",
    hoverBorder: "hover:border-violet-500/40",
  },
};

interface PlaygroundTabProps {
  config: CacheConfig;
  configSaving: boolean;
  products: Product[];
  keysMap: Map<string, RedisKeyInfo>;
  keyTtlOverride: Map<string, number>;
  lastResponse: ApiTraceResponse<unknown> | null;
  apiOnline: boolean;
  busyAction: string | null;
  onUpdateConfig: (patch: Partial<CacheConfig>, label?: string) => Promise<void>;
  onGetAll: (bypassCache: boolean) => Promise<void>;
  onGetOne: (id: number, bypassCache: boolean) => Promise<void>;
  onDeleteOne: (product: Product) => Promise<void>;
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
}

export function PlaygroundTab({
  config,
  configSaving,
  products,
  keysMap,
  keyTtlOverride,
  lastResponse,
  apiOnline,
  busyAction,
  onUpdateConfig,
  onGetAll,
  onGetOne,
  onDeleteOne,
  onOpenCreate,
  onOpenEdit,
}: PlaygroundTabProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [showPayload, setShowPayload] = useState(false);
  const [probeMissingId, setProbeMissingId] = useState("99999");

  // Local slider states so dragging feels instant; commit on pointerUp / blur / enter
  const [draftTtl, setDraftTtl] = useState<number | null>(null);
  const [draftLatency, setDraftLatency] = useState<number | null>(null);
  const [draftWbDelay, setDraftWbDelay] = useState<number | null>(null);

  const ttlValue = draftTtl ?? config.ttlSeconds;
  const latencyValue = draftLatency ?? config.simulatedDbLatencyMs;
  const wbDelayValue = draftWbDelay ?? config.writeBehindDelayMs;

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ["ALL", ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        String(p.id).includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  // Cross-reference product id to Redis key (handles common key conventions like product:1 or products:1)
  const findProductKey = (id: number): RedisKeyInfo | undefined => {
    const candidates = [
      `product:${id}`,
      `products:${id}`,
      `products::${id}`,
      `cache:product:${id}`,
    ];
    for (const c of candidates) {
      const hit = keysMap.get(c);
      if (hit) return hit;
    }
    for (const [k, info] of keysMap.entries()) {
      if (
        !info.isNullSentinel &&
        (k.endsWith(`:${id}`) || k.endsWith(`/${id}`)) &&
        k.toLowerCase().includes("product")
      ) {
        return info;
      }
    }
    return undefined;
  };

  const listCachedInfo =
    keysMap.get("products:all") ??
    keysMap.get("product:all") ??
    Array.from(keysMap.values()).find((k) =>
      k.key.toLowerCase().includes("products:all")
    );

  const trace = lastResponse?.trace ?? null;
  const traceStyle = trace ? getStatusStyle(trace.cacheStatus) : null;

  return (
    <div className="space-y-4">
      {/* One-Click Scenario Presets Bar */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            <h2 className="text-xs font-semibold text-slate-100">
              Scenario Presets
            </h2>
            <span className="font-mono text-[10px] text-slate-500">
              One-click workload profiles
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            Tip: press <kbd className="rounded border border-slate-700 bg-slate-950 px-1 py-0.2 text-slate-400">Ctrl+K</kbd> to apply from anywhere
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {SCENARIO_PRESETS.map((preset) => {
            const active = isPresetActive(config, preset);
            const Icon = PRESET_ICONS[preset.id] ?? Sparkles;
            const styles = PRESET_ACCENT_CLASSES[preset.accent];

            return (
              <button
                key={preset.id}
                type="button"
                disabled={!apiOnline || configSaving}
                onClick={() =>
                  onUpdateConfig(preset.config, `Preset → ${preset.name}`)
                }
                aria-pressed={active}
                className={`group flex flex-col justify-between rounded-lg border p-2.5 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${
                  active
                    ? styles.activeCard
                    : `border-slate-800 bg-slate-950/60 hover:bg-slate-800/50 ${styles.hoverBorder}`
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                          active
                            ? styles.activeIcon
                            : "border-slate-800 bg-slate-900 text-slate-400 group-hover:text-slate-200"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span
                        className={`truncate text-xs font-semibold ${
                          active ? "text-slate-50" : "text-slate-200"
                        }`}
                      >
                        {preset.name}
                      </span>
                    </div>
                    {active ? (
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-1.5 py-0.2 font-mono text-[9px] font-semibold ${styles.activeBadge}`}
                      >
                        <Check className="h-2.5 w-2.5" />
                        Active
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                    {preset.description}
                  </p>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {preset.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${
                        active
                          ? "bg-slate-950/60 text-slate-200 border border-white/10"
                          : "bg-slate-900 text-slate-400 border border-slate-800/80"
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Top Grid: Control Plane + Live Architecture Diagram */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Control Plane */}
        <section className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Caching Control Plane
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {configSaving ? (
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                  Applying...
                </span>
              ) : (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Live Config Synced
                </span>
              )}
            </div>
          </div>

          {/* 5 Strategy Selector Cards */}
          <div className="mb-4">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Active Caching Strategy
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {STRATEGIES.map((s) => {
                const active = config.strategy === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!apiOnline || configSaving}
                    onClick={() =>
                      onUpdateConfig({ strategy: s.id }, `Strategy → ${s.label}`)
                    }
                    className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                      active
                        ? "border-sky-500/60 bg-sky-500/15 shadow-[0_0_16px_rgba(56,189,248,0.12)]"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[11px] font-semibold ${
                          active ? "text-sky-200" : "text-slate-200"
                        }`}
                      >
                        {s.label}
                      </span>
                      <span
                        className={`rounded px-1 py-0.2 font-mono text-[9px] uppercase ${
                          s.category === "Read"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-cyan-500/15 text-cyan-300"
                        }`}
                      >
                        {s.category}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-slate-400">
                      {s.shortLabel}
                    </p>
                  </button>
                );
              })}
            </div>
            {/* Active strategy detail bar */}
            {(() => {
              const meta = STRATEGIES.find((s) => s.id === config.strategy);
              if (!meta) return null;
              return (
                <div className="mt-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-300">
                  <span className="font-semibold text-sky-300">{meta.label}:</span>{" "}
                  {meta.summary}{" "}
                  <span className="text-slate-500">({meta.tradeoff})</span>
                </div>
              );
            })()}
          </div>

          {/* Sliders Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* TTL */}
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-slate-300">
                  Default TTL
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={ttlValue}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) setDraftTtl(v);
                    }}
                    onBlur={() => {
                      if (draftTtl !== null) {
                        const clamped = Math.min(300, Math.max(5, Math.round(draftTtl)));
                        setDraftTtl(null);
                        if (clamped !== config.ttlSeconds) {
                          onUpdateConfig({ ttlSeconds: clamped }, `TTL → ${clamped}s`);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-right font-mono text-[11px] text-sky-300 focus:border-sky-500 focus:outline-none"
                  />
                  <span className="font-mono text-[10px] text-slate-500">s</span>
                </div>
              </div>
              <input
                type="range"
                min={5}
                max={300}
                step={5}
                value={Math.min(300, Math.max(5, ttlValue))}
                onChange={(e) => setDraftTtl(Number(e.target.value))}
                onMouseUp={() => {
                  if (draftTtl !== null && draftTtl !== config.ttlSeconds) {
                    const val = draftTtl;
                    setDraftTtl(null);
                    onUpdateConfig({ ttlSeconds: val }, `TTL → ${val}s`);
                  } else {
                    setDraftTtl(null);
                  }
                }}
                onTouchEnd={() => {
                  if (draftTtl !== null && draftTtl !== config.ttlSeconds) {
                    const val = draftTtl;
                    setDraftTtl(null);
                    onUpdateConfig({ ttlSeconds: val }, `TTL → ${val}s`);
                  } else {
                    setDraftTtl(null);
                  }
                }}
                className="telemetry-slider mt-3 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-600">
                <span>5s</span>
                <span>150s</span>
                <span>300s</span>
              </div>
            </div>

            {/* Simulated DB Latency */}
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-slate-300">
                  Simulated DB Latency
                </label>
                <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                  {latencyValue}ms
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1500}
                step={25}
                value={latencyValue}
                onChange={(e) => setDraftLatency(Number(e.target.value))}
                onMouseUp={() => {
                  if (
                    draftLatency !== null &&
                    draftLatency !== config.simulatedDbLatencyMs
                  ) {
                    const val = draftLatency;
                    setDraftLatency(null);
                    onUpdateConfig(
                      { simulatedDbLatencyMs: val },
                      `DB latency → ${val}ms`
                    );
                  } else {
                    setDraftLatency(null);
                  }
                }}
                onTouchEnd={() => {
                  if (
                    draftLatency !== null &&
                    draftLatency !== config.simulatedDbLatencyMs
                  ) {
                    const val = draftLatency;
                    setDraftLatency(null);
                    onUpdateConfig(
                      { simulatedDbLatencyMs: val },
                      `DB latency → ${val}ms`
                    );
                  } else {
                    setDraftLatency(null);
                  }
                }}
                className="telemetry-slider mt-3 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-600">
                <span>0ms</span>
                <span>750ms</span>
                <span>1500ms</span>
              </div>
            </div>

            {/* Write-Behind Delay */}
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-slate-300">
                  Write-Behind Delay
                </label>
                <span className="font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                  {wbDelayValue}ms
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={5000}
                step={200}
                value={wbDelayValue}
                onChange={(e) => setDraftWbDelay(Number(e.target.value))}
                onMouseUp={() => {
                  if (
                    draftWbDelay !== null &&
                    draftWbDelay !== config.writeBehindDelayMs
                  ) {
                    const val = draftWbDelay;
                    setDraftWbDelay(null);
                    onUpdateConfig(
                      { writeBehindDelayMs: val },
                      `Write-Behind delay → ${val}ms`
                    );
                  } else {
                    setDraftWbDelay(null);
                  }
                }}
                onTouchEnd={() => {
                  if (
                    draftWbDelay !== null &&
                    draftWbDelay !== config.writeBehindDelayMs
                  ) {
                    const val = draftWbDelay;
                    setDraftWbDelay(null);
                    onUpdateConfig(
                      { writeBehindDelayMs: val },
                      `Write-Behind delay → ${val}ms`
                    );
                  } else {
                    setDraftWbDelay(null);
                  }
                }}
                className="telemetry-slider mt-3 w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[9px] text-slate-600">
                <span>200ms</span>
                <span>2500ms</span>
                <span>5000ms</span>
              </div>
            </div>
          </div>

          {/* Policy + MaxMemory + Guards Row */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Eviction Policy */}
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5">
              <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Eviction Policy
              </label>
              <select
                value={config.evictionPolicy}
                disabled={!apiOnline || configSaving}
                onChange={(e) =>
                  onUpdateConfig(
                    { evictionPolicy: e.target.value as EvictionPolicy },
                    `Eviction → ${e.target.value}`
                  )
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100 focus:border-sky-500 focus:outline-none cursor-pointer"
              >
                {EVICTION_POLICIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Max Memory */}
            <div className="rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5">
              <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Redis Max Memory
              </label>
              <select
                value={config.maxMemoryMb}
                disabled={!apiOnline || configSaving}
                onChange={(e) =>
                  onUpdateConfig(
                    { maxMemoryMb: Number(e.target.value) },
                    `MaxMemory → ${e.target.value} MB`
                  )
                }
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100 focus:border-sky-500 focus:outline-none cursor-pointer"
              >
                {MAX_MEMORY_OPTIONS.map((mb) => (
                  <option key={mb} value={mb}>
                    {mb} MB
                  </option>
                ))}
              </select>
            </div>

            {/* Stampede Protection Toggle */}
            <button
              type="button"
              disabled={!apiOnline || configSaving}
              onClick={() =>
                onUpdateConfig(
                  { stampedeProtection: !config.stampedeProtection },
                  `Stampede Mutex → ${!config.stampedeProtection ? "ON" : "OFF"}`
                )
              }
              className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-all cursor-pointer disabled:opacity-60 ${
                config.stampedeProtection
                  ? "border-teal-500/40 bg-teal-500/10"
                  : "border-slate-800/80 bg-slate-950/50 hover:border-slate-700"
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <Shield className="h-3.5 w-3.5 text-teal-400" />
                  <span>Stampede Lock</span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {config.stampedeProtection ? "Mutex ON" : "Mutex OFF"}
                </p>
              </div>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  config.stampedeProtection
                    ? "bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]"
                    : "bg-slate-600"
                }`}
              />
            </button>

            {/* Null Caching Toggle */}
            <button
              type="button"
              disabled={!apiOnline || configSaving}
              onClick={() =>
                onUpdateConfig(
                  { nullCachingEnabled: !config.nullCachingEnabled },
                  `Null Caching → ${!config.nullCachingEnabled ? "ON" : "OFF"}`
                )
              }
              className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-all cursor-pointer disabled:opacity-60 ${
                config.nullCachingEnabled
                  ? "border-violet-500/40 bg-violet-500/10"
                  : "border-slate-800/80 bg-slate-950/50 hover:border-slate-700"
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                  <ShieldAlert className="h-3.5 w-3.5 text-violet-400" />
                  <span>Null Caching</span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {config.nullCachingEnabled ? "Guard ON" : "Guard OFF"}
                </p>
              </div>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  config.nullCachingEnabled
                    ? "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]"
                    : "bg-slate-600"
                }`}
              />
            </button>
          </div>
        </section>

        {/* Architecture Flow Diagram + Quick Micro-Trace Summary */}
        <section className="xl:col-span-5 flex flex-col gap-3">
          <ArchitectureDiagram config={config} lastTrace={trace} />

          {/* Compact Cache-Key Probe for 404 / Null Sentinel */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/70 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-200">
                Probe Missing ID (Penetration Test)
              </p>
              <p className="text-[10px] text-slate-500 font-mono">
                GET /products/{probeMissingId || "?"} parses HTTP 404 trace cleanly
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                value={probeMissingId}
                onChange={(e) => setProbeMissingId(e.target.value)}
                className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={!apiOnline || busyAction !== null}
                onClick={() => {
                  const id = Number(probeMissingId);
                  if (Number.isInteger(id) && id > 0) onGetOne(id, false);
                }}
                className="rounded border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 font-mono text-[11px] font-medium text-violet-200 transition-colors hover:bg-violet-500/25 cursor-pointer disabled:opacity-50"
              >
                GET 404
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Grid: Product Catalog + Live Request Micro-Trace Panel */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Product Catalog */}
        <section className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-slate-900/70 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Product Catalog
              </h2>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                {filteredProducts.length}
              </span>
              {listCachedInfo ? (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300 tabular-nums">
                  list cached ·{" "}
                  {formatTtl(
                    keyTtlOverride.get(listCachedInfo.key) ??
                      listCachedInfo.ttlSeconds
                  )}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!apiOnline || busyAction === "get-all"}
                onClick={() => onGetAll(false)}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-3 w-3" />
                GET All
              </button>
              <button
                type="button"
                disabled={!apiOnline || busyAction === "get-all-bypass"}
                onClick={() => onGetAll(true)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-500/20 cursor-pointer disabled:opacity-50"
              >
                GET All (Bypass)
              </button>
              <button
                type="button"
                disabled={!apiOnline}
                onClick={onOpenCreate}
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3 w-3" />
                New Product
              </button>
            </div>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/60 px-4 py-2.5">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by ID, SKU, name, or category..."
                className="w-full rounded-md border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 focus:border-sky-500 focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "ALL" ? "All categories" : cat}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 bg-slate-950/60 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">ID / SKU</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5 text-right">Price</th>
                  <th className="px-3 py-2.5">Cache State</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-xs text-slate-500"
                    >
                      {apiOnline
                        ? 'No products loaded yet. Click "GET All" or "New Product".'
                        : "Connect to the backend API to browse and test products."}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const keyInfo = findProductKey(p.id);
                    const liveTtl = keyInfo
                      ? keyTtlOverride.get(keyInfo.key) ?? keyInfo.ttlSeconds
                      : null;
                    const isCached = Boolean(keyInfo && (liveTtl === null || liveTtl !== -2));
                    const isGetting = busyAction === `get-${p.id}`;

                    return (
                      <tr
                        key={p.id}
                        className="transition-colors hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                          <span className="text-slate-200 font-semibold">
                            #{p.id}
                          </span>
                          <div className="text-[10px] text-slate-500">
                            {p.sku}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 min-w-[160px]">
                          <div className="font-medium text-slate-100 truncate max-w-[230px]">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {p.category} · {p.stock} in stock
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                          {formatCurrency(p.price)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {isCached && keyInfo ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300 tabular-nums">
                              <Clock className="h-2.5 w-2.5" />
                              CACHED · {formatTtl(liveTtl ?? keyInfo.ttlSeconds)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-800/50 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                              COLD
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!apiOnline || isGetting}
                              onClick={() => onGetOne(p.id, false)}
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50"
                              title={`GET /products/${p.id}`}
                            >
                              <Eye className="h-3 w-3" />
                              GET
                            </button>
                            <button
                              type="button"
                              disabled={!apiOnline}
                              onClick={() => onGetOne(p.id, true)}
                              className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-1 font-mono text-[10px] text-amber-300 transition-colors hover:bg-amber-500/20 cursor-pointer disabled:opacity-50"
                              title={`GET /products/${p.id}?bypassCache=true`}
                            >
                              Bypass
                            </button>
                            <button
                              type="button"
                              disabled={!apiOnline}
                              onClick={() => onOpenEdit(p)}
                              className="rounded border border-slate-700 bg-slate-800/60 p-1 text-slate-300 transition-colors hover:border-sky-500/40 hover:text-sky-300 cursor-pointer disabled:opacity-50"
                              title="Edit product"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!apiOnline}
                              onClick={() => onDeleteOne(p)}
                              className="rounded border border-slate-700 bg-slate-800/60 p-1 text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                              title="Delete product"
                              aria-label={`Delete ${p.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Request Micro-Trace Panel */}
        <section className="xl:col-span-5 rounded-xl border border-slate-800/80 bg-slate-900/70 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Request Micro-Trace
              </h2>
            </div>
            {lastResponse?.httpStatus ? (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  lastResponse.httpStatus >= 400
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                HTTP {lastResponse.httpStatus}
              </span>
            ) : null}
          </div>

          {!trace || !traceStyle ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <Activity className="h-8 w-8 text-slate-700" />
              <p className="mt-3 text-xs font-medium text-slate-300">
                No trace captured yet
              </p>
              <p className="mt-1 max-w-xs text-[11px] text-slate-500">
                Click <span className="font-mono text-emerald-400">GET</span>,{" "}
                <span className="font-mono text-amber-400">Bypass</span>,{" "}
                <span className="font-mono text-sky-400">Edit</span>, or{" "}
                <span className="font-mono text-violet-400">GET 404</span> to
                inspect step-by-step Redis and PostgreSQL execution timing.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-3 p-4">
              {/* Status Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${traceStyle.badge}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${traceStyle.dot}`}
                    />
                    {traceStyle.label}
                  </span>
                  <span className="truncate font-mono text-xs text-slate-200">
                    {trace.operation}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {formatTime(trace.timestamp)}
                </span>
              </div>

              {/* Metrics Breakdown Grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Total
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-100 tabular-nums">
                    {formatMs(trace.totalLatencyMs)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-500/80">
                    Redis
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                    {formatMs(trace.redisLatencyMs)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-amber-500/80">
                    Postgres
                  </p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      trace.dbQueried ? "text-amber-400" : "text-slate-600"
                    }`}
                  >
                    {trace.dbQueried ? formatMs(trace.dbLatencyMs) : "0ms (skip)"}
                  </p>
                </div>
              </div>

              {/* Key & Metadata */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border border-slate-800/70 bg-slate-950/50 px-3 py-2 font-mono text-[11px]">
                <div className="text-slate-500">Cache Key</div>
                <div className="truncate text-right text-sky-300">
                  {trace.cacheKey || "—"}
                </div>
                <div className="text-slate-500">Strategy</div>
                <div className="text-right text-slate-200">{trace.strategy}</div>
                <div className="text-slate-500">DB Queried</div>
                <div
                  className={`text-right font-semibold ${
                    trace.dbQueried ? "text-amber-400" : "text-emerald-400"
                  }`}
                >
                  {trace.dbQueried ? "YES" : "NO"}
                </div>
                <div className="text-slate-500">TTL Remaining</div>
                <div className="text-right text-slate-200 tabular-nums">
                  {trace.ttlRemainingSeconds !== null &&
                  trace.ttlRemainingSeconds !== undefined
                    ? formatTtl(trace.ttlRemainingSeconds)
                    : "—"}
                </div>
                <div className="text-slate-500">Request ID</div>
                <div className="truncate text-right text-slate-500">
                  {trace.requestId}
                </div>
              </div>

              {/* Execution Steps */}
              <div className="rounded-lg border border-slate-800/80 bg-[#05080f] p-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Execution Steps
                </p>
                <ol className="space-y-1.5 font-mono text-[11px]">
                  {(trace.steps ?? []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-slate-800 text-[9px] text-slate-400">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed text-slate-300">
                        {step}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Expandable JSON Payload */}
              <div className="rounded-lg border border-slate-800/80 bg-slate-950/60">
                <button
                  type="button"
                  onClick={() => setShowPayload((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800/40 cursor-pointer"
                >
                  <span className="font-mono">
                    Response JSON Payload ({lastResponse?.data === null ? "null" : Array.isArray(lastResponse?.data) ? `${lastResponse.data.length} items` : "object"})
                  </span>
                  {showPayload ? (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  )}
                </button>
                {showPayload ? (
                  <pre className="max-h-56 overflow-auto border-t border-slate-800/80 bg-[#05080f] p-3 font-mono text-[10px] leading-relaxed text-emerald-300/90">
                    {JSON.stringify(lastResponse?.data ?? null, null, 2)}
                  </pre>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
