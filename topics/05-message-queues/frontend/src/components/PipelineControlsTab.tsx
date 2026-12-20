"use client";

import { useState } from "react";
import {
  Copy,
  Flame,
  Send,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Zap,
} from "lucide-react";
import { TopologyDiagram } from "./TopologyDiagram";
import type {
  ConfigUpdateRequest,
  LabConfig,
  MessageRecordDto,
  MetricsResponse,
  PublishRequest,
  QueueStatsResponse,
  RoutingMode,
} from "@/lib/types";

interface PipelineControlsTabProps {
  config: LabConfig;
  queueStats: QueueStatsResponse | null;
  metrics: MetricsResponse | null;
  messages: MessageRecordDto[];
  busyAction: string | null;
  apiReachable: boolean;
  onUpdateConfig: (patch: ConfigUpdateRequest) => Promise<void>;
  onPublish: (req: PublishRequest) => Promise<MessageRecordDto | null>;
  onPublishDuplicate: (messageId: string) => Promise<void>;
  onBurst: (count: number, poisonCount: number) => Promise<void>;
}

export function PipelineControlsTab({
  config,
  queueStats,
  metrics,
  messages,
  busyAction,
  apiReachable,
  onUpdateConfig,
  onPublish,
  onPublishDuplicate,
  onBurst,
}: PipelineControlsTabProps) {
  const [orderId, setOrderId] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [payload, setPayload] = useState('{"item":"Laptop Pro","qty":1,"amount":1499}');
  const [burstCount, setBurstCount] = useState(15);
  const [burstPoison, setBurstPoison] = useState(2);

  const latestMessage = messages[0] ?? null;

  const setMode = (routingMode: RoutingMode) => {
    if (routingMode === config.routingMode) return;
    void onUpdateConfig({ routingMode });
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <TopologyDiagram
        config={config}
        queueStats={queueStats}
        metrics={metrics}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Runtime Config Controls */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Routing &amp; Consumer Controls
              </h3>
              <p className="text-xs text-slate-400">
                Live Spring AMQP listener &amp; retry tuning
              </p>
            </div>
            <button
              type="button"
              disabled={!apiReachable || busyAction === "config"}
              onClick={() =>
                void onUpdateConfig({
                  idempotencyEnabled: !config.idempotencyEnabled,
                })
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                config.idempotencyEnabled
                  ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
              }`}
            >
              {config.idempotencyEnabled ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" />
              )}
              Idempotency {config.idempotencyEnabled ? "ON" : "OFF"}
            </button>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2">
            {(
              [
                {
                  mode: "COMPETING_CONSUMERS" as RoutingMode,
                  title: "Competing Consumers",
                  desc: "orders.direct → 1 shared queue",
                },
                {
                  mode: "PUB_SUB_FANOUT" as RoutingMode,
                  title: "Pub/Sub Fanout",
                  desc: "orders.fanout → audit + analytics",
                },
              ] as const
            ).map((opt) => {
              const active = config.routingMode === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  disabled={!apiReachable || busyAction === "config"}
                  onClick={() => setMode(opt.mode)}
                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition disabled:opacity-50 ${
                    active
                      ? "border-sky-500/60 bg-sky-500/15 text-sky-100"
                      : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="mt-0.5 font-mono text-[10px] opacity-80">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-3.5">
            <SliderField
              label="Max Retries (before DLQ)"
              value={config.maxRetries}
              unit=""
              min={0}
              max={10}
              step={1}
              disabled={!apiReachable}
              onChange={(v) => void onUpdateConfig({ maxRetries: v })}
            />
            <SliderField
              label="Base Retry Backoff"
              value={config.retryBackoffMs}
              unit=" ms"
              min={50}
              max={3000}
              step={50}
              disabled={!apiReachable}
              onChange={(v) => void onUpdateConfig({ retryBackoffMs: v })}
            />
            <SliderField
              label="Consumer Processing Delay"
              value={config.consumerProcessingMs}
              unit=" ms"
              min={0}
              max={3000}
              step={50}
              disabled={!apiReachable}
              onChange={(v) => void onUpdateConfig({ consumerProcessingMs: v })}
            />
            <SliderField
              label="Transient Failure Rate"
              value={config.failureRatePercent}
              unit="%"
              min={0}
              max={100}
              step={5}
              disabled={!apiReachable}
              onChange={(v) => void onUpdateConfig({ failureRatePercent: v })}
            />
          </div>
        </div>

        {/* Publish & Burst Panel */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Producer Console
            </h3>
            <p className="text-xs text-slate-400">
              Publish single orders, poison pills, duplicates, or traffic bursts
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Order ID (optional)
              </label>
              <input
                type="text"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="Auto e.g. ORD-A1B2C3"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Idempotency Key (optional)
              </label>
              <input
                type="text"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
                placeholder="Auto e.g. idem-..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-2.5">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              JSON Payload
            </label>
            <textarea
              rows={2}
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!apiReachable || busyAction === "publish"}
              onClick={() =>
                void onPublish({
                  orderId: orderId.trim() || undefined,
                  idempotencyKey: idempotencyKey.trim() || undefined,
                  payload: payload.trim() || undefined,
                  poison: false,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Publish Order
            </button>

            <button
              type="button"
              disabled={!apiReachable || busyAction === "publish"}
              onClick={() =>
                void onPublish({
                  orderId: orderId.trim() || undefined,
                  idempotencyKey: idempotencyKey.trim() || undefined,
                  payload: '{"item":"Corrupted Payload","errorHint":"poison"}',
                  poison: true,
                })
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Skull className="h-3.5 w-3.5" />
              Publish Poison Pill
            </button>

            <button
              type="button"
              disabled={
                !apiReachable || !latestMessage || busyAction === "duplicate"
              }
              onClick={() =>
                latestMessage && void onPublishDuplicate(latestMessage.id)
              }
              title={
                latestMessage
                  ? `Redeliver ${latestMessage.orderId} (${latestMessage.idempotencyKey})`
                  : "Publish a message first"
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate Latest
            </button>
          </div>

          {/* Burst Section */}
          <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                Traffic Burst
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {burstCount} msgs ({burstPoison} poison)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-400">
                  Total Count (1–200)
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={burstCount}
                  onChange={(e) =>
                    setBurstCount(
                      Math.max(1, Math.min(200, Number(e.target.value) || 1))
                    )
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400">
                  Poison Pills (0–50)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={burstPoison}
                  onChange={(e) =>
                    setBurstPoison(
                      Math.max(
                        0,
                        Math.min(50, Math.min(burstCount, Number(e.target.value) || 0))
                      )
                    )
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!apiReachable || busyAction === "burst"}
              onClick={() => void onBurst(burstCount, burstPoison)}
              className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              {busyAction === "burst"
                ? "Publishing Burst..."
                : `Send Burst (${burstCount} msgs, ${burstPoison} poison)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderField({
  label,
  value,
  unit,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono font-medium text-sky-300 tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        className="telemetry-slider w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
