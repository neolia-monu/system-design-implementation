"use client";

import {
  Activity,
  ExternalLink,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { RABBITMQ_UI_URL } from "@/lib/api";
import type { HealthResponse } from "@/lib/types";

interface HeaderProps {
  health: HealthResponse | null;
  apiReachable: boolean;
  consumersPaused: boolean;
  busyAction: string | null;
  onTogglePause: () => void;
  onResetMetrics: () => void;
}

function StatusPill({
  label,
  up,
  detail,
}: {
  label: string;
  up: boolean;
  detail: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        up
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          up ? "bg-emerald-400" : "bg-rose-400"
        }`}
      />
      <span className="text-slate-300">{label}</span>
      <span className="font-mono text-[11px] uppercase">{detail}</span>
    </span>
  );
}

export function Header({
  health,
  apiReachable,
  consumersPaused,
  busyAction,
  onTogglePause,
  onResetMetrics,
}: HeaderProps) {
  const rabbitUp = health?.rabbitmq === "UP";
  const pgUp = health?.postgres === "UP";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                Message Queues &amp; Async Lab
              </h1>
              <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                05-MQ
              </span>
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">
              RabbitMQ 4 AMQP · Competing Consumers · Fanout · DLQ Replay · Postgres Idempotency
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1.5 md:flex">
            <StatusPill
              label="RabbitMQ"
              up={rabbitUp}
              detail={health?.rabbitmq ?? "DOWN"}
            />
            <StatusPill
              label="Postgres"
              up={pgUp}
              detail={health?.postgres ?? "DOWN"}
            />
            <StatusPill
              label="API"
              up={apiReachable}
              detail={apiReachable ? "UP" : "DOWN"}
            />
          </div>

          <button
            type="button"
            onClick={onTogglePause}
            disabled={busyAction === "toggle-pause" || !apiReachable}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
              consumersPaused
                ? "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
            }`}
          >
            {consumersPaused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume Consumers
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause Consumers
              </>
            )}
          </button>

          <a
            href={RABBITMQ_UI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <Activity className="h-3.5 w-3.5 text-orange-400" />
            <span className="hidden sm:inline">RabbitMQ UI</span>
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>

          <button
            type="button"
            onClick={onResetMetrics}
            disabled={busyAction === "reset-metrics" || !apiReachable}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Metrics
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/60 px-4 py-1.5 md:hidden">
        <StatusPill
          label="RabbitMQ"
          up={rabbitUp}
          detail={health?.rabbitmq ?? "DOWN"}
        />
        <StatusPill
          label="Postgres"
          up={pgUp}
          detail={health?.postgres ?? "DOWN"}
        />
        <StatusPill
          label="API"
          up={apiReachable}
          detail={apiReachable ? "UP" : "DOWN"}
        />
      </div>
    </header>
  );
}
