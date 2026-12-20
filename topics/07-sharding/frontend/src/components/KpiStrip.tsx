"use client";

import { Activity, Clock, Database, ShieldAlert, TrendingUp } from "lucide-react";
import { formatMs } from "@/lib/constants";
import type { MetricsResponse, ShardsOverviewResponse } from "@/lib/types";

interface KpiStripProps {
  overview: ShardsOverviewResponse | null;
  metrics: MetricsResponse | null;
}

export function KpiStrip({ overview, metrics }: KpiStripProps) {
  const totalPrimary = overview?.totalPrimaryRows ?? 0;
  const replicaRows = overview?.replicaRowCount ?? 0;
  const pendingLag = overview?.pendingReplicationCount ?? 0;
  const skewRatio = overview?.skewRatio ?? 1;
  const isSkewed = overview?.skewed ?? false;
  const staleReads = metrics?.staleReadsDetected ?? 0;
  const ryowSaves = metrics?.ryowStickyRedirects ?? 0;
  const avgTargeted = metrics?.avgTargetedReadLatencyMs ?? 0;
  const avgScatter = metrics?.avgScatterGatherLatencyMs ?? 0;

  const cards = [
    {
      label: "Primary Rows",
      value: totalPrimary.toLocaleString(),
      sub: `${metrics?.totalWrites ?? 0} writes · ${overview?.strategy ?? "—"}`,
      icon: Database,
      accent: "text-sky-400",
      badge: "border-sky-500/20 bg-sky-500/10",
    },
    {
      label: "Skew Ratio",
      value: `${skewRatio.toFixed(2)}×`,
      sub: isSkewed
        ? `Hot-shard skew (σ=${(overview?.stdDev ?? 0).toFixed(2)})`
        : `Balanced (σ=${(overview?.stdDev ?? 0).toFixed(2)})`,
      icon: TrendingUp,
      accent: isSkewed ? "text-rose-400" : "text-emerald-400",
      badge: isSkewed
        ? "border-rose-500/30 bg-rose-500/10"
        : "border-emerald-500/20 bg-emerald-500/10",
    },
    {
      label: "Replica Sync",
      value: `${replicaRows.toLocaleString()} / ${totalPrimary.toLocaleString()}`,
      sub:
        pendingLag > 0
          ? `${pendingLag} in-flight lag event${pendingLag === 1 ? "" : "s"}`
          : `${metrics?.replicationsCompleted ?? 0} replicated`,
      icon: Clock,
      accent: pendingLag > 0 ? "text-amber-400" : "text-emerald-400",
      badge:
        pendingLag > 0
          ? "border-amber-500/30 bg-amber-500/10"
          : "border-emerald-500/20 bg-emerald-500/10",
    },
    {
      label: "Stale Reads / RYOW",
      value: `${staleReads} / ${ryowSaves}`,
      sub: `${metrics?.replicaReadsServed ?? 0} replica · ${metrics?.primaryReadsServed ?? 0} primary`,
      icon: ShieldAlert,
      accent: staleReads > 0 ? "text-rose-400" : "text-violet-400",
      badge:
        staleReads > 0
          ? "border-rose-500/30 bg-rose-500/10"
          : "border-violet-500/20 bg-violet-500/10",
    },
    {
      label: "Targeted vs Scatter",
      value: `${formatMs(avgTargeted)} / ${formatMs(avgScatter)}`,
      sub: `${metrics?.totalTargetedReads ?? 0} targeted · ${metrics?.totalScatterGatherReads ?? 0} fan-out`,
      icon: Activity,
      accent: "text-cyan-400",
      badge: "border-cyan-500/20 bg-cyan-500/10",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 shadow-sm transition hover:border-slate-700"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${card.badge}`}>
                <Icon className={`h-3.5 w-3.5 ${card.accent}`} />
              </span>
            </div>
            <div className="mt-2 text-xl font-semibold tracking-tight text-slate-100 tabular-nums">
              {card.value}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400 tabular-nums">{card.sub}</p>
          </div>
        );
      })}
    </section>
  );
}
