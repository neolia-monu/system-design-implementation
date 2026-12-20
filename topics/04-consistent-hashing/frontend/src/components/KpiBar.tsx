"use client";

import { Activity, ArrowLeftRight, Database, Gauge, Network } from "lucide-react";
import type { MetricsResponse, RingStateResponse } from "@/lib/types";

interface KpiBarProps {
  ring: RingStateResponse | null;
  metrics: MetricsResponse | null;
}

export function KpiBar({ ring, metrics }: KpiBarProps) {
  const modeLabel =
    ring?.config.hashMode === "MODULO_HASH" ? "MODULO" : "CONSISTENT";
  const activeCount = ring?.activeNodes.length ?? 0;
  const totalVnodes = ring?.virtualNodes.length ?? 0;

  const cards = [
    {
      label: "Total Keys",
      value: ring ? ring.totalKeys.toLocaleString() : "—",
      sub: ring
        ? `Mean ${ring.meanKeysPerShard.toFixed(1)} / active shard`
        : "Across Redis shards",
      icon: Database,
      accent: "text-sky-400",
      border: "border-sky-500/20",
    },
    {
      label: "Active Ring",
      value: ring ? `${activeCount} / ${ring.shards.length}` : "—",
      sub: ring
        ? `${modeLabel} · ${totalVnodes} vnodes (${ring.config.virtualNodesPerNode}/node)`
        : "Loading topology",
      icon: Network,
      accent: "text-emerald-400",
      border: "border-emerald-500/20",
    },
    {
      label: "Distribution StdDev",
      value: ring ? ring.stdDev.toFixed(1) : "—",
      sub: ring
        ? `CV: ${ring.coefficientOfVariationPercent.toFixed(1)}%`
        : "Lower = more balanced",
      icon: Activity,
      accent: "text-amber-400",
      border: "border-amber-500/20",
    },
    {
      label: "Skew Ratio",
      value: ring ? `${ring.skewRatio.toFixed(2)}×` : "—",
      sub: "max / min shard keys (ideal 1.00×)",
      icon: Gauge,
      accent: "text-purple-400",
      border: "border-purple-500/20",
    },
    {
      label: "Keys Migrated",
      value: metrics ? metrics.totalMigrations.toLocaleString() : "—",
      sub: metrics
        ? `${metrics.totalNodeJoins} joins · ${metrics.totalNodeLeaves} leaves · ${metrics.avgLookupLatencyMs.toFixed(2)}ms avg`
        : "Join/leave events",
      icon: ArrowLeftRight,
      accent: "text-cyan-400",
      border: "border-cyan-500/20",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-xl border ${card.border} bg-slate-900/70 p-4 shadow-sm backdrop-blur-sm`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <Icon className={`h-4 w-4 ${card.accent}`} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-100 tabular-nums">
              {card.value}
            </div>
            <div className="mt-1 truncate text-[11px] text-slate-400">{card.sub}</div>
          </div>
        );
      })}
    </section>
  );
}
