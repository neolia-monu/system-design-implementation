"use client";

import { useState } from "react";
import {
  Copy,
  Database,
  RefreshCw,
  RotateCcw,
  Skull,
  Terminal,
  Trash2,
} from "lucide-react";
import type {
  DlqMessageDto,
  EventLogEntry,
  MessageRecordDto,
  MessageStatus,
  QueueStatsResponse,
} from "@/lib/types";

interface InspectorTabProps {
  queueStats: QueueStatsResponse | null;
  dlqMessages: DlqMessageDto[];
  messages: MessageRecordDto[];
  eventLog: EventLogEntry[];
  busyAction: string | null;
  apiReachable: boolean;
  onRefreshDlq: () => void;
  onReplayDlq: (clearPoison: boolean) => Promise<void>;
  onPurgeDlq: () => Promise<void>;
  onPublishDuplicate: (messageId: string) => Promise<void>;
  onClearLog: () => void;
}

const STATUS_STYLE: Record<MessageStatus, string> = {
  QUEUED: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  PROCESSING: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  PROCESSED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  RETRYING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  DEAD_LETTERED: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  DEDUPLICATED: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
  REPLAYED: "border-violet-500/40 bg-violet-500/15 text-violet-300",
};

const LEVEL_STYLE: Record<EventLogEntry["level"], string> = {
  info: "text-slate-300",
  success: "text-emerald-300",
  warn: "text-amber-300",
  error: "text-rose-300",
};

export function InspectorTab({
  queueStats,
  dlqMessages,
  messages,
  eventLog,
  busyAction,
  apiReachable,
  onRefreshDlq,
  onReplayDlq,
  onPurgeDlq,
  onPublishDuplicate,
  onClearLog,
}: InspectorTabProps) {
  const [clearPoison, setClearPoison] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [expandedDlqId, setExpandedDlqId] = useState<string | null>(null);

  const queues = queueStats?.queues ?? [
    {
      queueName: "orders.queue",
      messageCount: queueStats?.ordersQueueDepth ?? 0,
      consumerCount: 0,
      role: "Competing consumers work queue",
    },
    {
      queueName: "audit.queue",
      messageCount: queueStats?.auditQueueDepth ?? 0,
      consumerCount: 0,
      role: "Fanout subscriber (audit log)",
    },
    {
      queueName: "analytics.queue",
      messageCount: queueStats?.analyticsQueueDepth ?? 0,
      consumerCount: 0,
      role: "Fanout subscriber (analytics)",
    },
    {
      queueName: "orders.dlq",
      messageCount: queueStats?.dlqDepth ?? 0,
      consumerCount: 0,
      role: "Dead letter queue (via orders.dlx)",
    },
  ];

  const filteredMessages =
    statusFilter === "ALL"
      ? messages
      : messages.filter((m) => m.status === statusFilter);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Queue Depth Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {queues.map((q) => {
          const isDlq = q.queueName === "orders.dlq";
          const hasDepth = q.messageCount > 0;
          return (
            <div
              key={q.queueName}
              className={`rounded-xl border p-3.5 ${
                isDlq && hasDepth
                  ? "border-rose-500/40 bg-rose-950/20"
                  : hasDepth
                  ? "border-amber-500/30 bg-amber-950/10"
                  : "border-slate-800 bg-slate-900/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-100">
                  {q.queueName}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  {q.consumerCount} consumer{q.consumerCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-slate-100 tabular-nums">
                {q.messageCount}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{q.role}</p>
            </div>
          );
        })}
      </div>

      {/* DLQ Inspector */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              <Skull className="h-4 w-4 text-rose-400" />
              Dead Letter Queue Inspector (orders.dlq)
            </h3>
            <p className="text-xs text-slate-400">
              Non-destructive peek via basicGet + basicNack(requeue=true) ·{" "}
              {dlqMessages.length} message(s) visible
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={clearPoison}
                onChange={(e) => setClearPoison(e.target.checked)}
                className="accent-sky-500"
              />
              Clear poison flag on replay
            </label>
            <button
              type="button"
              onClick={onRefreshDlq}
              disabled={!apiReachable}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Peek
            </button>
            <button
              type="button"
              disabled={
                !apiReachable ||
                dlqMessages.length === 0 ||
                busyAction === "replay"
              }
              onClick={() => void onReplayDlq(clearPoison)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay All
            </button>
            <button
              type="button"
              disabled={!apiReachable || busyAction === "purge"}
              onClick={() => void onPurgeDlq()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Purge DLQ
            </button>
          </div>
        </div>

        {dlqMessages.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 py-6 text-center text-xs text-slate-500">
            orders.dlq is empty. Send a poison pill or raise the transient failure rate to inspect dead-lettered messages.
          </div>
        ) : (
          <div className="space-y-2">
            {dlqMessages.map((item) => {
              const expanded = expandedDlqId === item.messageId;
              return (
                <div
                  key={`${item.messageId}-${item.attemptCount}`}
                  className="rounded-lg border border-rose-500/25 bg-slate-950/70 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-rose-200">
                        {item.orderId}
                      </span>
                      {item.poison && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                          POISON
                        </span>
                      )}
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        reason: {item.reason}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        attempts: {item.attemptCount}/{item.maxRetries}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDlqId(expanded ? null : item.messageId)
                      }
                      className="cursor-pointer font-mono text-[11px] text-sky-400 hover:text-sky-300"
                    >
                      {expanded ? "Hide JSON" : "View Raw JSON"}
                    </button>
                  </div>
                  {item.lastError && (
                    <p className="mt-1 font-mono text-[11px] text-rose-300/90">
                      {item.lastError}
                    </p>
                  )}
                  {expanded && (
                    <pre className="mt-2 overflow-x-auto rounded border border-slate-800 bg-slate-900 p-2 font-mono text-[11px] text-slate-300">
                      {item.rawJson || item.payload}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Postgres Lifecycle Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              <Database className="h-4 w-4 text-indigo-400" />
              PostgreSQL Message Lifecycle (message_records)
            </h3>
            <p className="text-xs text-slate-400">
              Showing {filteredMessages.length} of {messages.length} recent record(s)
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="QUEUED">QUEUED</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="PROCESSED">PROCESSED</option>
            <option value="RETRYING">RETRYING</option>
            <option value="DEAD_LETTERED">DEAD_LETTERED</option>
            <option value="DEDUPLICATED">DEDUPLICATED</option>
            <option value="REPLAYED">REPLAYED</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400">
                <th className="py-2 pr-3">Order</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Mode / Queue</th>
                <th className="py-2 pr-3">Worker</th>
                <th className="py-2 pr-3">Tries</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Idempotency Key</th>
                <th className="py-2 pr-3">Note / Error</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredMessages.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 text-center text-xs text-slate-500"
                  >
                    No messages recorded yet. Publish an order from Pipeline &amp; Controls.
                  </td>
                </tr>
              ) : (
                filteredMessages.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30">
                    <td className="py-2 pr-3 font-mono font-medium text-slate-200">
                      <div className="flex items-center gap-1.5">
                        {m.orderId}
                        {m.poison && (
                          <span className="rounded bg-rose-500/20 px-1 py-0.5 text-[9px] text-rose-300">
                            P
                          </span>
                        )}
                        {m.replayed && (
                          <span className="rounded bg-violet-500/20 px-1 py-0.5 text-[9px] text-violet-300">
                            R
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${STATUS_STYLE[m.status]}`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-400">
                      {m.queueName}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-300">
                      {m.consumerName ?? "—"}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-300 tabular-nums">
                      {m.attemptCount}/{m.maxRetries}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-300 tabular-nums">
                      {m.processingMs != null ? `${m.processingMs}ms` : "—"}
                    </td>
                    <td className="max-w-[140px] truncate py-2 pr-3 font-mono text-[10px] text-slate-400">
                      {m.idempotencyKey}
                    </td>
                    <td className="max-w-[200px] truncate py-2 pr-3 text-[11px] text-slate-400">
                      {m.lastError ?? "—"}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        disabled={!apiReachable || busyAction === "duplicate"}
                        onClick={() => void onPublishDuplicate(m.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-indigo-300 transition hover:border-indigo-500/50 hover:bg-indigo-500/10 disabled:opacity-50"
                      >
                        <Copy className="h-3 w-3" />
                        Dup
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Event Console */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
            <Terminal className="h-4 w-4 text-sky-400" />
            Event Console
          </h3>
          <button
            type="button"
            onClick={onClearLog}
            className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-200"
          >
            Clear
          </button>
        </div>
        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px]">
          {eventLog.length === 0 ? (
            <div className="text-slate-500">Waiting for lab events...</div>
          ) : (
            <div className="space-y-1">
              {eventLog.map((entry) => (
                <div key={entry.id} className="flex gap-2">
                  <span className="shrink-0 text-slate-500">
                    {entry.timestamp}
                  </span>
                  <span className="shrink-0 rounded bg-slate-800 px-1 text-[10px] text-sky-300">
                    {entry.tag}
                  </span>
                  <span className={LEVEL_STYLE[entry.level]}>
                    {entry.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
