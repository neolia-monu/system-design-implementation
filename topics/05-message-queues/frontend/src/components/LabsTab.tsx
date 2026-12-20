"use client";

import { useState } from "react";
import {
  Copy,
  Flame,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Skull,
} from "lucide-react";
import type {
  ConfigUpdateRequest,
  LabConfig,
  MessageRecordDto,
  MetricsResponse,
  PublishRequest,
  QueueStatsResponse,
} from "@/lib/types";

interface LabsTabProps {
  config: LabConfig;
  queueStats: QueueStatsResponse | null;
  metrics: MetricsResponse | null;
  apiReachable: boolean;
  busyAction: string | null;
  onUpdateConfig: (patch: ConfigUpdateRequest) => Promise<void>;
  onPublish: (req: PublishRequest) => Promise<MessageRecordDto | null>;
  onPublishDuplicate: (messageId: string) => Promise<void>;
  onBurst: (count: number, poisonCount: number) => Promise<void>;
  onReplayDlq: (clearPoison: boolean) => Promise<void>;
}

export function LabsTab({
  config,
  queueStats,
  metrics,
  apiReachable,
  busyAction,
  onUpdateConfig,
  onPublish,
  onPublishDuplicate,
  onBurst,
  onReplayDlq,
}: LabsTabProps) {
  const [labMessage, setLabMessage] = useState<MessageRecordDto | null>(null);
  const [labBusy, setLabBusy] = useState<string | null>(null);

  const runBackpressureLab = async () => {
    setLabBusy("bp");
    try {
      await onUpdateConfig({
        routingMode: "COMPETING_CONSUMERS",
        consumersPaused: true,
        consumerProcessingMs: 250,
      });
      await onBurst(15, 2);
    } finally {
      setLabBusy(null);
    }
  };

  const runPoisonLab = async () => {
    setLabBusy("poison");
    try {
      await onUpdateConfig({
        routingMode: "COMPETING_CONSUMERS",
        consumersPaused: false,
        maxRetries: 2,
        retryBackoffMs: 200,
      });
      await onPublish({
        orderId: `POISON-LAB-${Math.floor(100 + Math.random() * 900)}`,
        payload: '{"item":"Bad Schema SKU","errorHint":"poison"}',
        poison: true,
      });
    } finally {
      setLabBusy(null);
    }
  };

  const runIdempotencyLab = async (enabled: boolean) => {
    setLabBusy(enabled ? "idem-on" : "idem-off");
    try {
      await onUpdateConfig({
        routingMode: "COMPETING_CONSUMERS",
        consumersPaused: false,
        idempotencyEnabled: enabled,
        failureRatePercent: 0,
      });
      let target = labMessage;
      if (!target) {
        target = await onPublish({
          orderId: `IDEM-LAB-${Math.floor(100 + Math.random() * 900)}`,
          payload: '{"item":"Idempotency Check","amount":249}',
          poison: false,
        });
        setLabMessage(target);
      }
      if (target) {
        await onPublishDuplicate(target.id);
      }
    } finally {
      setLabBusy(null);
    }
  };

  const disabled = !apiReachable || busyAction !== null || labBusy !== null;

  return (
    <div className="grid gap-4 animate-fade-in lg:grid-cols-3">
      {/* Lab 1: Backpressure */}
      <div className="flex flex-col justify-between rounded-xl border border-amber-500/25 bg-slate-900/60 p-4">
        <div>
          <div className="flex items-center gap-2 text-amber-300">
            <Flame className="h-5 w-5" />
            <h3 className="text-sm font-semibold">1. Backpressure Burst</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Pauses all RabbitMQ listeners, sets processing delay to 250ms, and fires 15 messages (including 2 poison pills) so you can watch{" "}
            <span className="font-mono text-slate-200">orders.queue</span> absorb the spike safely.
          </p>
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">orders.queue depth</span>
              <span className="text-amber-300 tabular-nums">
                {queueStats?.ordersQueueDepth ?? 0}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Consumers</span>
              <span className={config.consumersPaused ? "text-amber-300" : "text-emerald-300"}>
                {config.consumersPaused ? "PAUSED" : "RUNNING"}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void runBackpressureLab()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Flame className="h-3.5 w-3.5" />
            {labBusy === "bp" ? "Stacking Queue..." : "Pause & Fire 15-Msg Burst"}
          </button>
          <button
            type="button"
            disabled={!apiReachable || !config.consumersPaused}
            onClick={() => void onUpdateConfig({ consumersPaused: false })}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Resume &amp; Drain Queue
          </button>
        </div>
      </div>

      {/* Lab 2: Poison -> DLQ -> Replay */}
      <div className="flex flex-col justify-between rounded-xl border border-rose-500/25 bg-slate-900/60 p-4">
        <div>
          <div className="flex items-center gap-2 text-rose-300">
            <Skull className="h-5 w-5" />
            <h3 className="text-sm font-semibold">2. Poison → DLQ → Replay</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Sets <span className="font-mono text-slate-200">maxRetries=2</span> with fast 200ms backoff and publishes a poison pill. Watch it retry, hit{" "}
            <span className="font-mono text-slate-200">orders.dlx</span>, land in{" "}
            <span className="font-mono text-slate-200">orders.dlq</span>, then replay it cleanly.
          </p>
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Retried / Dead-lettered</span>
              <span className="text-rose-300 tabular-nums">
                {metrics?.retried ?? 0} / {metrics?.deadLettered ?? 0}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">DLQ depth / Replayed</span>
              <span className="text-violet-300 tabular-nums">
                {queueStats?.dlqDepth ?? 0} / {metrics?.replayed ?? 0}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void runPoisonLab()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Skull className="h-3.5 w-3.5" />
            {labBusy === "poison" ? "Sending Poison..." : "Inject Poison Pill"}
          </button>
          <button
            type="button"
            disabled={!apiReachable || (queueStats?.dlqDepth ?? 0) === 0}
            onClick={() => void onReplayDlq(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay DLQ (Clear Poison)
          </button>
        </div>
      </div>

      {/* Lab 3: Idempotency OFF vs ON */}
      <div className="flex flex-col justify-between rounded-xl border border-indigo-500/25 bg-slate-900/60 p-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-300">
            <Copy className="h-5 w-5" />
            <h3 className="text-sm font-semibold">3. Idempotency OFF vs ON</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Simulates at-least-once redelivery of the exact same{" "}
            <span className="font-mono text-slate-200">idempotencyKey</span>. Compare double-processing when OFF vs PostgreSQL PK deduplication when ON.
          </p>
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-[11px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Tracked order</span>
              <span className="text-slate-200">
                {labMessage ? labMessage.orderId : "Created on click"}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Dup slipped (OFF)</span>
              <span className="text-rose-300 tabular-nums">
                {metrics?.duplicateProcessed ?? 0}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Deduplicated (ON)</span>
              <span className="text-indigo-300 tabular-nums">
                {metrics?.deduplicated ?? 0}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => void runIdempotencyLab(false)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {labBusy === "idem-off"
              ? "Testing OFF..."
              : "Send Duplicate (Idempotency OFF)"}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => void runIdempotencyLab(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {labBusy === "idem-on"
              ? "Testing ON..."
              : "Send Duplicate (Idempotency ON)"}
          </button>
        </div>
      </div>
    </div>
  );
}
