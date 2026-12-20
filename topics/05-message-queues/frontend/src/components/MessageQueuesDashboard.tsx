"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Database,
  FlaskConical,
  GraduationCap,
  Workflow,
} from "lucide-react";
import { mqApi } from "@/lib/api";
import type {
  ConfigUpdateRequest,
  DlqMessageDto,
  EventLogEntry,
  HealthResponse,
  LabConfig,
  MessageRecordDto,
  MetricsResponse,
  PublishRequest,
  QueueStatsResponse,
} from "@/lib/types";
import { Header } from "./Header";
import { InspectorTab } from "./InspectorTab";
import { KpiRow } from "./KpiRow";
import { LabsTab } from "./LabsTab";
import { LearnTab } from "./LearnTab";
import { PipelineControlsTab } from "./PipelineControlsTab";

type TabId = "pipeline" | "inspector" | "labs" | "learn";

const DEFAULT_CONFIG: LabConfig = {
  routingMode: "COMPETING_CONSUMERS",
  consumersPaused: false,
  maxRetries: 3,
  retryBackoffMs: 400,
  consumerProcessingMs: 150,
  failureRatePercent: 0,
  idempotencyEnabled: true,
};

function formatTime(): string {
  return new Date().toLocaleTimeString("en-US", { hour12: false });
}

export function MessageQueuesDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("pipeline");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiReachable, setApiReachable] = useState(false);
  const [config, setConfig] = useState<LabConfig>(DEFAULT_CONFIG);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [queueStats, setQueueStats] = useState<QueueStatsResponse | null>(null);
  const [messages, setMessages] = useState<MessageRecordDto[]>([]);
  const [dlqMessages, setDlqMessages] = useState<DlqMessageDto[]>([]);
  const [eventLog, setEventLog] = useState<EventLogEntry[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const logCounterRef = useRef(0);

  const pushLog = useCallback(
    (level: EventLogEntry["level"], tag: string, message: string) => {
      logCounterRef.current += 1;
      const entry: EventLogEntry = {
        id: `${Date.now()}-${logCounterRef.current}`,
        timestamp: formatTime(),
        level,
        tag,
        message,
      };
      setEventLog((prev) => [entry, ...prev].slice(0, 80));
    },
    []
  );

  const fetchSnapshot = useCallback(async (includeDlq = false) => {
    try {
      const [h, c, m, q, msgs] = await Promise.all([
        mqApi.getHealth(),
        mqApi.getConfig(),
        mqApi.getMetrics(),
        mqApi.getQueueStats(),
        mqApi.getMessages(50),
      ]);
      setHealth(h);
      setConfig(c);
      setMetrics(m);
      setQueueStats(q);
      setMessages(Array.isArray(msgs) ? msgs : []);
      setApiReachable(true);
      setBannerError(null);

      if (includeDlq || q.dlqDepth > 0) {
        try {
          const dlq = await mqApi.getDlq();
          setDlqMessages(Array.isArray(dlq) ? dlq : []);
        } catch {
          // Ignore transient DLQ peek failure.
        }
      } else {
        setDlqMessages([]);
      }
    } catch (err) {
      setApiReachable(false);
      setHealth(null);
      setBannerError(
        err instanceof Error
          ? `Backend unreachable (${err.message}). Start Spring Boot on port 8085.`
          : "Backend unreachable. Start Spring Boot on port 8085."
      );
    }
  }, []);

  useEffect(() => {
    void fetchSnapshot(true);
    const timer = window.setInterval(() => {
      void fetchSnapshot(activeTab === "inspector");
    }, 2000);
    return () => window.clearInterval(timer);
  }, [fetchSnapshot, activeTab]);

  const handleUpdateConfig = async (patch: ConfigUpdateRequest) => {
    setBusyAction("config");
    try {
      const next = await mqApi.updateConfig(patch);
      setConfig(next);
      const keys = Object.entries(patch)
        .map(([k, v]) => `${k}=${String(v)}`)
        .join(", ");
      pushLog("info", "CONFIG", `Updated: ${keys}`);
      await fetchSnapshot(false);
    } catch (err) {
      pushLog(
        "error",
        "CONFIG",
        err instanceof Error ? err.message : "Failed to update config"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePause = () => {
    const nextPaused = !config.consumersPaused;
    setBusyAction("toggle-pause");
    void mqApi
      .updateConfig({ consumersPaused: nextPaused })
      .then((updated) => {
        setConfig(updated);
        pushLog(
          nextPaused ? "warn" : "success",
          "CONSUMERS",
          nextPaused
            ? "Paused RabbitMQ listener containers (backpressure enabled)."
            : "Resumed RabbitMQ listener containers (draining queues)."
        );
        return fetchSnapshot(false);
      })
      .catch((err) => {
        pushLog(
          "error",
          "CONSUMERS",
          err instanceof Error ? err.message : "Toggle failed"
        );
      })
      .finally(() => setBusyAction(null));
  };

  const handleResetMetrics = () => {
    setBusyAction("reset-metrics");
    void mqApi
      .resetMetrics()
      .then((m) => {
        setMetrics(m);
        pushLog("info", "METRICS", "Reset counters & consumer breakdown.");
        return fetchSnapshot(false);
      })
      .catch((err) => {
        pushLog(
          "error",
          "METRICS",
          err instanceof Error ? err.message : "Reset failed"
        );
      })
      .finally(() => setBusyAction(null));
  };

  const handlePublish = async (
    req: PublishRequest
  ): Promise<MessageRecordDto | null> => {
    setBusyAction("publish");
    try {
      const created = await mqApi.publishMessage(req);
      pushLog(
        created.poison ? "warn" : "success",
        created.poison ? "POISON" : "PUBLISH",
        `Queued ${created.orderId} -> ${created.exchangeName} (${created.idempotencyKey})`
      );
      await fetchSnapshot(false);
      return created;
    } catch (err) {
      pushLog(
        "error",
        "PUBLISH",
        err instanceof Error ? err.message : "Publish failed"
      );
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishDuplicate = async (messageId: string) => {
    setBusyAction("duplicate");
    try {
      const dup = await mqApi.publishDuplicate({ messageId });
      pushLog(
        "info",
        "DUPLICATE",
        `Redelivered ${dup.orderId} sharing key ${dup.idempotencyKey} (idempotency=${config.idempotencyEnabled ? "ON" : "OFF"})`
      );
      await fetchSnapshot(false);
    } catch (err) {
      pushLog(
        "error",
        "DUPLICATE",
        err instanceof Error ? err.message : "Duplicate publish failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleBurst = async (count: number, poisonCount: number) => {
    setBusyAction("burst");
    try {
      const res = await mqApi.sendBurst({ count, poisonCount });
      pushLog(
        "warn",
        "BURST",
        `Published ${res.totalPublished} msgs (${res.poisonCount} poison) via ${res.routingMode}${res.consumersPaused ? " [PAUSED]" : ""}`
      );
      await fetchSnapshot(true);
    } catch (err) {
      pushLog(
        "error",
        "BURST",
        err instanceof Error ? err.message : "Burst failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshDlq = () => {
    void mqApi
      .getDlq()
      .then((items) => {
        setDlqMessages(Array.isArray(items) ? items : []);
        pushLog("info", "DLQ", `Peeked ${items.length} message(s) in orders.dlq`);
      })
      .catch((err) => {
        pushLog(
          "error",
          "DLQ",
          err instanceof Error ? err.message : "DLQ peek failed"
        );
      });
  };

  const handleReplayDlq = async (clearPoison: boolean) => {
    setBusyAction("replay");
    try {
      const res = await mqApi.replayDlq({ clearPoison });
      pushLog(
        "success",
        "REPLAY",
        `Replayed ${res.replayedCount} message(s) (clearPoison=${res.clearPoison})${
          res.orderIds.length > 0 ? `: ${res.orderIds.slice(0, 5).join(", ")}` : ""
        }`
      );
      await fetchSnapshot(true);
    } catch (err) {
      pushLog(
        "error",
        "REPLAY",
        err instanceof Error ? err.message : "DLQ replay failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePurgeDlq = async () => {
    setBusyAction("purge");
    try {
      const res = await mqApi.purgeDlq();
      pushLog("warn", "PURGE", `Purged ${res.purgedCount} message(s) from orders.dlq.`);
      await fetchSnapshot(true);
    } catch (err) {
      pushLog(
        "error",
        "PURGE",
        err instanceof Error ? err.message : "DLQ purge failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: { id: TabId; label: string; icon: typeof Workflow; badge?: number }[] = [
    { id: "pipeline", label: "Pipeline & Controls", icon: Workflow },
    {
      id: "inspector",
      label: "DLQ & Message Inspector",
      icon: Database,
      badge: queueStats?.dlqDepth ? queueStats.dlqDepth : undefined,
    },
    { id: "labs", label: "Backpressure & Failure Labs", icon: FlaskConical },
    { id: "learn", label: "Learn", icon: GraduationCap },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        apiReachable={apiReachable}
        consumersPaused={config.consumersPaused}
        busyAction={busyAction}
        onTogglePause={handleTogglePause}
        onResetMetrics={handleResetMetrics}
      />

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-4 sm:px-6">
        {bannerError && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {bannerError}
          </div>
        )}

        <KpiRow metrics={metrics} queueStats={queueStats} />

        {/* Navigation Tabs */}
        <nav className="flex gap-1.5 overflow-x-auto border-b border-slate-800 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-100"
                    : "border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.badge !== undefined && (
                  <span className="ml-0.5 rounded-full bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {activeTab === "pipeline" && (
          <PipelineControlsTab
            config={config}
            queueStats={queueStats}
            metrics={metrics}
            messages={messages}
            busyAction={busyAction}
            apiReachable={apiReachable}
            onUpdateConfig={handleUpdateConfig}
            onPublish={handlePublish}
            onPublishDuplicate={handlePublishDuplicate}
            onBurst={handleBurst}
          />
        )}

        {activeTab === "inspector" && (
          <InspectorTab
            queueStats={queueStats}
            dlqMessages={dlqMessages}
            messages={messages}
            eventLog={eventLog}
            busyAction={busyAction}
            apiReachable={apiReachable}
            onRefreshDlq={handleRefreshDlq}
            onReplayDlq={handleReplayDlq}
            onPurgeDlq={handlePurgeDlq}
            onPublishDuplicate={handlePublishDuplicate}
            onClearLog={() => setEventLog([])}
          />
        )}

        {activeTab === "labs" && (
          <LabsTab
            config={config}
            queueStats={queueStats}
            metrics={metrics}
            apiReachable={apiReachable}
            busyAction={busyAction}
            onUpdateConfig={handleUpdateConfig}
            onPublish={handlePublish}
            onPublishDuplicate={handlePublishDuplicate}
            onBurst={handleBurst}
            onReplayDlq={handleReplayDlq}
          />
        )}

        {activeTab === "learn" && <LearnTab />}
      </main>
    </div>
  );
}
