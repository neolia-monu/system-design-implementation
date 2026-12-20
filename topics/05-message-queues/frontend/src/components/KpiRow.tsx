"use client";

import {
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { MetricsResponse, QueueStatsResponse } from "@/lib/types";

interface KpiRowProps {
  metrics: MetricsResponse | null;
  queueStats: QueueStatsResponse | null;
}

export function KpiRow({ metrics, queueStats }: KpiRowProps) {
  const published = metrics?.published ?? 0;
  const processed = metrics?.processed ?? 0;
  const retried = metrics?.retried ?? 0;
  const deadLettered = metrics?.deadLettered ?? 0;
  const deduplicated = metrics?.deduplicated ?? 0;
  const duplicateProcessed = metrics?.duplicateProcessed ?? 0;
  const avgMs = metrics?.avgProcessingMs ?? 0;
  const dlqDepth = queueStats?.dlqDepth ?? 0;
  const totalBacklog =
    (queueStats?.ordersQueueDepth ?? 0) +
    (queueStats?.auditQueueDepth ?? 0) +
    (queueStats?.analyticsQueueDepth ?? 0);
  const fanoutTotal =
    (metrics?.fanoutAuditProcessed ?? 0) +
    (metrics?.fanoutAnalyticsProcessed ?? 0);

  const cards = [
    {
      label: "Published",
      value: published.toLocaleString(),
      sub: `${totalBacklog} queued across active queues`,
      icon: Send,
      accent: "text-sky-400",
      border: "border-sky-500/20",
      bg: "bg-sky-500/5",
    },
    {
      label: "Processed",
      value: processed.toLocaleString(),
      sub:
        fanoutTotal > 0
          ? `Fanout: ${metrics?.fanoutAuditProcessed ?? 0} audit · ${metrics?.fanoutAnalyticsProcessed ?? 0} analytics`
          : `${Object.keys(metrics?.consumerBreakdown ?? {}).length} active worker(s)`,
      icon: CheckCircle2,
      accent: "text-emerald-400",
      border: "border-emerald-500/20",
      bg: "bg-emerald-500/5",
    },
    {
      label: "Retries / DLQ",
      value: `${retried} / ${deadLettered}`,
      sub: `${dlqDepth} sitting in orders.dlq · ${metrics?.replayed ?? 0} replayed`,
      icon: TriangleAlert,
      accent: dlqDepth > 0 ? "text-rose-400" : "text-amber-400",
      border: dlqDepth > 0 ? "border-rose-500/30" : "border-amber-500/20",
      bg: dlqDepth > 0 ? "bg-rose-500/5" : "bg-amber-500/5",
    },
    {
      label: "Deduplicated",
      value: deduplicated.toLocaleString(),
      sub:
        duplicateProcessed > 0
          ? `${duplicateProcessed} dup(s) slipped through (OFF)`
          : `${metrics?.totalIdempotencyKeys ?? 0} keys in Postgres ledger`,
      icon: ShieldCheck,
      accent: duplicateProcessed > 0 ? "text-rose-400" : "text-indigo-400",
      border:
        duplicateProcessed > 0
          ? "border-rose-500/30"
          : "border-indigo-500/20",
      bg: duplicateProcessed > 0 ? "bg-rose-500/5" : "bg-indigo-500/5",
    },
    {
      label: "Avg Processing",
      value: `${avgMs.toFixed(1)} ms`,
      sub: queueStats?.consumersPaused
        ? "Consumers PAUSED (backpressure)"
        : "Manual ACK · prefetch=1",
      icon: Clock,
      accent: queueStats?.consumersPaused ? "text-amber-400" : "text-cyan-400",
      border: queueStats?.consumersPaused
        ? "border-amber-500/30"
        : "border-cyan-500/20",
      bg: queueStats?.consumersPaused ? "bg-amber-500/5" : "bg-cyan-500/5",
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-xl border ${card.border} ${card.bg} bg-slate-900/60 p-3.5 transition hover:bg-slate-900/90`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                {card.label}
              </span>
              <Icon className={`h-4 w-4 ${card.accent}`} />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-100 tabular-nums">
              {card.value}
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400">
              {card.sub}
            </p>
          </div>
        );
      })}
    </section>
  );
}
