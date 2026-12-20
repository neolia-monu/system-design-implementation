"use client";

import { CheckCircle2, Clock, Gauge, ShieldAlert, Zap } from "lucide-react";
import type { MetricsResponse } from "@/lib/types";

interface KpiStripProps {
  metrics: MetricsResponse | null;
}

export function KpiStrip({ metrics }: KpiStripProps) {
  const total = metrics?.totalRequests ?? 0;
  const allowed = metrics?.allowed ?? 0;
  const rejected = metrics?.rejected ?? 0;
  const bypassed = metrics?.bypassed ?? 0;
  const rejRate = metrics?.rejectionRate ?? 0;
  const avgLat = metrics?.avgLatencyMs ?? 0;

  const cards = [
    {
      label: "Total Requests",
      value: total.toLocaleString(),
      sub: bypassed > 0 ? `${bypassed} bypassed` : "Evaluated by API",
      icon: Zap,
      tone: "text-sky-400",
      border: "border-slate-800",
    },
    {
      label: "Allowed (200)",
      value: allowed.toLocaleString(),
      sub: total > 0 ? `${((allowed / total) * 100).toFixed(1)}% admitted` : "No traffic yet",
      icon: CheckCircle2,
      tone: "text-emerald-400",
      border: "border-emerald-900/40",
    },
    {
      label: "Rejected (429)",
      value: rejected.toLocaleString(),
      sub: "Blocked at gateway",
      icon: ShieldAlert,
      tone: "text-rose-400",
      border: "border-rose-900/40",
    },
    {
      label: "Rejection Rate",
      value: `${rejRate.toFixed(1)}%`,
      sub: rejRate > 25 ? "Active throttling" : "Within budget",
      icon: Gauge,
      tone: rejRate > 25 ? "text-amber-400" : "text-slate-200",
      border: "border-slate-800",
    },
    {
      label: "Avg Latency",
      value: `${avgLat.toFixed(2)} ms`,
      sub: "Key + Lua EVALSHA",
      icon: Clock,
      tone: "text-violet-400",
      border: "border-slate-800",
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`rounded-xl border ${card.border} bg-slate-900/70 p-3.5 transition hover:bg-slate-900`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </span>
              <Icon className={`h-4 w-4 ${card.tone}`} />
            </div>
            <div className={`mt-2 font-mono text-xl font-semibold tabular-nums ${card.tone}`}>
              {card.value}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">{card.sub}</div>
          </div>
        );
      })}
    </section>
  );
}
