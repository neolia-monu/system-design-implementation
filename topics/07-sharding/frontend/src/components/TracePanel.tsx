"use client";

import { formatMs } from "@/lib/constants";
import type { TraceStep } from "@/lib/types";

interface TracePanelProps {
  title: string;
  steps: TraceStep[];
}

function statusClasses(status: string): string {
  const s = status.toUpperCase();
  if (s.includes("STALE") || s.includes("ERROR")) {
    return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  }
  if (s.includes("STICKY") || s.includes("RYOW")) {
    return "border-violet-500/40 bg-violet-500/15 text-violet-300";
  }
  if (s.includes("QUEUED") || s.includes("LAGGING") || s.includes("REPLICA")) {
    return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  }
  if (s.includes("MISS")) {
    return "border-slate-600 bg-slate-800 text-slate-300";
  }
  return "border-emerald-500/35 bg-emerald-500/15 text-emerald-300";
}

export function TracePanel({ title, steps }: TracePanelProps) {
  if (!steps.length) return null;
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <span className="text-[10px] text-slate-500">{steps.length} steps</span>
      </div>
      <div className="space-y-1.5">
        {steps.map((step, i) => (
          <div
            key={`${step.stage}-${step.target}-${i}`}
            className="flex flex-wrap items-center gap-2 rounded-md border border-slate-800/80 bg-slate-900/70 px-2.5 py-1.5 text-xs"
          >
            <span className="font-mono text-[10px] font-semibold text-slate-300">
              {i + 1}. {step.stage}
            </span>
            <span className="rounded border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
              {step.target}
            </span>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusClasses(step.status)}`}>
              {step.status}
            </span>
            <span className="min-w-0 flex-1 truncate text-[11px] text-slate-400" title={step.detail}>
              {step.detail}
            </span>
            <span className="ml-auto font-mono text-[10px] text-slate-400 tabular-nums">
              {formatMs(step.durationMs)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
