"use client";

import { Play, Repeat, Send, Shield, Sliders, Zap } from "lucide-react";
import { ALGORITHMS, KEY_STRATEGIES } from "@/lib/constants";
import type { Algorithm, HttpSendResult, KeyStrategy, RateLimitConfig } from "@/lib/types";
import { BucketVisualizer } from "./BucketVisualizer";

interface PlaygroundTabProps {
  config: RateLimitConfig;
  clientId: string;
  apiKey: string;
  ipAddress: string;
  cost: number;
  busy: boolean;
  backendOnline: boolean;
  lastResult: HttpSendResult | null;
  recentResults: HttpSendResult[];
  onChangeConfig: (next: RateLimitConfig) => void;
  onChangeClientId: (v: string) => void;
  onChangeApiKey: (v: string) => void;
  onChangeIpAddress: (v: string) => void;
  onChangeCost: (v: number) => void;
  onSendSingle: () => void;
  onSendBatch: (n: number) => void;
  onSendBurst: () => void;
}

export function PlaygroundTab({
  config,
  clientId,
  apiKey,
  ipAddress,
  cost,
  busy,
  backendOnline,
  lastResult,
  recentResults,
  onChangeConfig,
  onChangeClientId,
  onChangeApiKey,
  onChangeIpAddress,
  onChangeCost,
  onSendSingle,
  onSendBatch,
  onSendBurst,
}: PlaygroundTabProps) {
  const selectAlgo = (algo: Algorithm) => {
    onChangeConfig({ ...config, algorithm: algo });
  };

  const selectStrategy = (keyStrategy: KeyStrategy) => {
    onChangeConfig({ ...config, keyStrategy });
  };

  const body = lastResult?.body ?? null;

  return (
    <div className="animate-fade-in space-y-5">
      {/* Algorithm selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {ALGORITHMS.map((algo) => {
          const active = config.algorithm === algo.id;
          return (
            <button
              key={algo.id}
              type="button"
              onClick={() => selectAlgo(algo.id)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? "border-sky-500/60 bg-sky-500/10 shadow-[0_0_0_1px_rgba(56,189,248,0.2)]"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{algo.name}</span>
                <span className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {algo.dataType}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                {algo.summary}
              </p>
              <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
                <span className="text-slate-500">
                  {algo.time} / {algo.space}
                </span>
                <span className={algo.boundarySafe ? "text-emerald-400" : "text-amber-400"}>
                  {algo.boundarySafe ? "Boundary OK" : "2x Spike Risk"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main split */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left column: Controls */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Sliders className="h-4 w-4 text-sky-400" />
              <span>Limiter Parameters</span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-400">Capacity / Limit</span>
                  <span className="font-mono font-medium text-sky-300">{config.capacity} req</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  value={Math.min(50, config.capacity)}
                  onChange={(e) => onChangeConfig({ ...config, capacity: Number(e.target.value) })}
                  className="telemetry-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-400">Window Duration</span>
                  <span className="font-mono font-medium text-sky-300">{config.windowSeconds} s</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={60}
                  value={Math.min(60, config.windowSeconds)}
                  onChange={(e) =>
                    onChangeConfig({ ...config, windowSeconds: Number(e.target.value) })
                  }
                  className="telemetry-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-400">Refill / Drain Rate</span>
                  <span className="font-mono font-medium text-sky-300">
                    {config.refillRatePerSecond} req/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={Math.min(20, config.refillRatePerSecond)}
                  onChange={(e) =>
                    onChangeConfig({ ...config, refillRatePerSecond: Number(e.target.value) })
                  }
                  className="telemetry-slider w-full"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {KEY_STRATEGIES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectStrategy(s.id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      config.keyStrategy === s.id
                        ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                        : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                    }`}
                    title={s.hint}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-slate-400" />
                  <div>
                    <div className="text-xs font-medium text-slate-200">Redis Failure Mode</div>
                    <div className="text-[10px] text-slate-500">
                      {config.failOpen ? "Fail-Open: allow (200) on outage" : "Fail-Closed: reject (429) on outage"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, failOpen: !config.failOpen })}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    config.failOpen
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {config.failOpen ? "FAIL_OPEN" : "FAIL_CLOSED"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Send className="h-4 w-4 text-emerald-400" />
              <span>Request Generator</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] text-slate-400">Client ID</span>
                <input
                  value={clientId}
                  onChange={(e) => onChangeClientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] text-slate-400">Request Cost</span>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={cost}
                  onChange={(e) => onChangeCost(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                />
              </label>

              {config.keyStrategy === "API_KEY" && (
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] text-slate-400">API Key (masked in Redis)</span>
                  <input
                    value={apiKey}
                    onChange={(e) => onChangeApiKey(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                  />
                </label>
              )}

              {config.keyStrategy === "IP_ADDRESS" && (
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] text-slate-400">Source IP Address</span>
                  <input
                    value={ipAddress}
                    onChange={(e) => onChangeIpAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
                  />
                </label>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !backendOnline}
                onClick={onSendSingle}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Send Single
              </button>
              <button
                type="button"
                disabled={busy || !backendOnline}
                onClick={() => onSendBatch(5)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Repeat className="h-3.5 w-3.5" />
                Send 5
              </button>
              <button
                type="button"
                disabled={busy || !backendOnline}
                onClick={onSendBurst}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                Send Burst
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Visualizer + Trace */}
        <div className="space-y-4 lg:col-span-7">
          <BucketVisualizer config={config} lastDecision={body} />

          {/* HTTP Status & Headers */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                HTTP Response Headers &amp; Micro-Trace
              </h3>
              {lastResult ? (
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      lastResult.httpStatus === 200
                        ? body?.bypassed
                          ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                          : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    HTTP {lastResult.httpStatus}
                  </span>
                  <span className="text-slate-400">{body?.latencyMs.toFixed(2)} ms</span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">Send a request to inspect headers</span>
              )}
            </div>

            {lastResult && body ? (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries({ ...body.headers, ...lastResult.httpHeaders }).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 font-mono text-[11px]"
                    >
                      <span className="text-slate-400">{k}</span>
                      <span className={k === "Retry-After" ? "font-semibold text-rose-300" : "text-sky-300"}>
                        {v}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-[11px] text-slate-400">
                  <span className="text-slate-500">key:</span>{" "}
                  <span className="text-emerald-300">{body.rateLimitKey}</span>
                </div>

                <div className="space-y-1.5">
                  {body.steps.map((step, idx) => (
                    <div
                      key={`${step.stage}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            step.status === "DENY"
                              ? "bg-rose-500/20 text-rose-300"
                              : step.status === "BYPASS"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {step.stage}
                        </span>
                        <span className="text-slate-300">{step.detail}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {step.durationMs.toFixed(2)} ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 py-8 text-center text-xs text-slate-500">
                No decision trace yet. Click <span className="text-slate-300">Send Single</span> or{" "}
                <span className="text-slate-300">Send Burst</span>.
              </div>
            )}
          </div>

          {/* Recent decisions strip */}
          {recentResults.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>Recent Outcomes ({recentResults.length})</span>
                <span className="font-mono">newest on left</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentResults.map((r, idx) => (
                  <span
                    key={idx}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      r.body.bypassed
                        ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                        : r.httpStatus === 200
                          ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                          : "border-rose-500/30 bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {r.httpStatus} · r={r.body.remaining}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
