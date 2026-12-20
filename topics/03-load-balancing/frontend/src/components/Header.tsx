"use client";

import {
  Activity,
  GitFork,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import type { HealthResponse, LabConfig, NodeDto } from "@/lib/types";

interface HeaderProps {
  health: HealthResponse | null;
  config: LabConfig | null;
  nodes: NodeDto[];
  apiOnline: boolean;
  busyAction: string | null;
  onToggleHealthChecks: () => void;
  onToggleCircuitBreaker: () => void;
  onResetMetrics: () => void;
  onRetryConnection: () => void;
}

function HealthPill({ label, up }: { label: string; up: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-mono font-medium transition-colors ${
        up
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          up
            ? "bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.9)]"
            : "bg-rose-400"
        }`}
      />
      <span>{label}</span>
      <span className="opacity-70">{up ? "UP" : "DOWN"}</span>
    </span>
  );
}

export function Header({
  health,
  config,
  nodes,
  apiOnline,
  busyAction,
  onToggleHealthChecks,
  onToggleCircuitBreaker,
  onResetMetrics,
  onRetryConnection,
}: HeaderProps) {
  const redisUp = apiOnline && health?.redis === "UP";
  const activeChecks = config?.activeHealthChecks ?? true;
  const cbEnabled = config?.circuitBreakerEnabled ?? true;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand + Health */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400 shadow-inner">
                <GitFork className="h-4 w-4 rotate-90" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-slate-100 leading-tight">
                  System Design Lab{" "}
                  <span className="text-slate-500 font-normal">·</span>{" "}
                  <span className="font-mono text-sky-400">03-Load-Balancing</span>
                </h1>
                <p className="text-[11px] text-slate-500 font-mono">
                  Spring Cloud LoadBalancer + Resilience4j + 3x Nginx
                </p>
              </div>
            </div>

            <div className="hidden h-5 w-px bg-slate-800 xl:block" />

            <div className="flex flex-wrap items-center gap-1.5">
              <HealthPill label="API" up={apiOnline} />
              <HealthPill label="Redis" up={redisUp} />
              {nodes.map((n) => (
                <HealthPill key={n.id} label={n.id} up={apiOnline && n.healthy} />
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!apiOnline || busyAction === "toggle-hc"}
              onClick={onToggleHealthChecks}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wide transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                activeChecks
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              }`}
              title="Toggle scheduled active /health probes against Nginx containers"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Health Checks {activeChecks ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              disabled={!apiOnline || busyAction === "toggle-cb"}
              onClick={onToggleCircuitBreaker}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wide transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                cbEnabled
                  ? "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
                  : "border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800"
              }`}
              title="Toggle Resilience4j CircuitBreakerFactory wrapping upstream calls"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Circuit Breaker {cbEnabled ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              disabled={!apiOnline || busyAction === "reset"}
              onClick={onResetMetrics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Metrics</span>
            </button>
          </div>
        </div>
      </div>

      {!apiOnline ? (
        <div className="border-t border-amber-500/30 bg-amber-500/10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Backend API unreachable at{" "}
                <code className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] text-amber-100">
                  {API_BASE}
                </code>
                . Polling will reconnect automatically when Spring Boot (port 8083) and Nginx containers (9001–9003) are running.
              </span>
            </div>
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Retry now
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
