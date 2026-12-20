"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Database,
  FlaskConical,
  Network,
} from "lucide-react";
import { Header } from "@/components/Header";
import { InspectorTab } from "@/components/InspectorTab";
import { KpiCards } from "@/components/KpiCards";
import { LabsTab } from "@/components/LabsTab";
import { LearnTab } from "@/components/LearnTab";
import { PlaygroundTab } from "@/components/PlaygroundTab";
import { api, getApiBaseUrl } from "@/lib/api";
import type {
  ContentionExperimentResponse,
  GcPauseExperimentResponse,
  HealthResponse,
  LockConfigDto,
  LockStateResponse,
  MetricsResponse,
  OperationTrace,
  QuorumPartitionResponse,
  WorkerSession,
} from "@/lib/types";

type TabId = "playground" | "inspector" | "labs" | "learn";

const TABS: Array<{ id: TabId; label: string; icon: typeof Network }> = [
  { id: "playground", label: "Quorum & Fencing Playground", icon: Network },
  { id: "inspector", label: "Lock & Storage Inspector", icon: Database },
  { id: "labs", label: "Split-Brain & Quorum Labs", icon: FlaskConical },
  { id: "learn", label: "Learn & Trivia", icon: BookOpen },
];

function createWorker(owner: "worker-A" | "worker-B"): WorkerSession {
  return {
    owner,
    lockValue: null,
    fencingToken: null,
    resourceKey: null,
    leaseMs: null,
    acquiredAt: null,
    writeValue: owner === "worker-A" ? "stock=95-A" : "stock=90-B",
    manualToken: "",
  };
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("playground");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [config, setConfig] = useState<LockConfigDto | null>(null);
  const [lockState, setLockState] = useState<LockStateResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [resourceKey, setResourceKey] = useState("inventory:item-42");
  const [workerA, setWorkerA] = useState<WorkerSession>(() =>
    createWorker("worker-A")
  );
  const [workerB, setWorkerB] = useState<WorkerSession>(() =>
    createWorker("worker-B")
  );
  const [traces, setTraces] = useState<OperationTrace[]>([]);

  const pushTrace = useCallback((trace: OperationTrace) => {
    setTraces((prev) => [trace, ...prev].slice(0, 20));
  }, []);

  const fetchAll = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const [h, c, s, m] = await Promise.all([
        api.getHealth(),
        api.getConfig(),
        api.getLockState(),
        api.getMetrics(),
      ]);
      setHealth(h);
      setConfig(c);
      setLockState(s);
      setMetrics(m);
      setBackendOnline(true);
      if (manual) setErrorBanner(null);
    } catch (err) {
      setBackendOnline(false);
      if (manual) {
        setErrorBanner(
          err instanceof Error ? err.message : "Failed to reach backend API"
        );
      }
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll(false);
    const timer = window.setInterval(() => {
      void fetchAll(false);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [fetchAll]);

  const setWorkerState = (
    owner: "worker-A" | "worker-B",
    patch: Partial<WorkerSession>
  ) => {
    if (owner === "worker-A") {
      setWorkerA((prev) => ({ ...prev, ...patch }));
    } else {
      setWorkerB((prev) => ({ ...prev, ...patch }));
    }
  };

  const getWorker = (owner: "worker-A" | "worker-B") =>
    owner === "worker-A" ? workerA : workerB;

  const handleResetMetrics = async () => {
    setResetting(true);
    setErrorBanner(null);
    try {
      const m = await api.resetMetrics();
      setMetrics(m);
      setTraces([]);
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to reset metrics"
      );
    } finally {
      setResetting(false);
    }
  };

  const handleUpdateConfig = async (patch: Partial<LockConfigDto>) => {
    setErrorBanner(null);
    const base = config ?? {
      mode: "REDLOCK_QUORUM" as const,
      defaultLeaseMs: 5000,
      fencingTokensEnabled: true,
      clockDriftAllowanceMs: 250,
    };
    try {
      const updated = await api.updateConfig({
        mode: patch.mode ?? base.mode,
        defaultLeaseMs: patch.defaultLeaseMs ?? base.defaultLeaseMs,
        fencingTokensEnabled:
          patch.fencingTokensEnabled ?? base.fencingTokensEnabled,
        clockDriftAllowanceMs:
          patch.clockDriftAllowanceMs ?? base.clockDriftAllowanceMs,
      });
      setConfig(updated);
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to update config"
      );
    }
  };

  const handleTogglePartition = async (index: number, partitioned: boolean) => {
    setBusyAction(`partition-${index}`);
    setErrorBanner(null);
    try {
      await api.setNodePartitioned(index, partitioned);
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : `Failed to update partition on redis-${index}`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleAcquire = async (owner: "worker-A" | "worker-B") => {
    setBusyAction(`${owner}-acquire`);
    setErrorBanner(null);
    const key = resourceKey.trim() || "inventory:item-42";
    try {
      const { data, status } = await api.acquireLock({
        resourceKey: key,
        owner,
        leaseMs: config?.defaultLeaseMs ?? 5000,
      });
      if (data.acquired) {
        setWorkerState(owner, {
          lockValue: data.lockValue,
          fencingToken: data.fencingToken,
          resourceKey: data.resourceKey,
          leaseMs: data.leaseMs,
          acquiredAt: Date.now(),
          manualToken:
            data.fencingToken !== null ? String(data.fencingToken) : "",
        });
      }
      pushTrace({
        id: `${Date.now()}-${Math.random()}`,
        kind: "ACQUIRE",
        actor: owner,
        httpStatus: status,
        ok: data.acquired,
        timestamp: new Date().toISOString(),
        elapsedMs: data.elapsedMs,
        nodeResults: data.nodeResults,
        steps: data.steps,
        fencingToken: data.fencingToken,
        rolledBack: data.rolledBack,
        summary: data.acquired
          ? `Acquired ${data.resourceKey} (${data.nodesGranted}/${data.quorumRequired} quorum, tok=#${data.fencingToken}, validity=${data.validityMs}ms)`
          : `Denied ${data.resourceKey} (${data.nodesGranted}/${data.quorumRequired} grants)${data.rolledBack ? " — partial lock rolled back" : ""}`,
      });
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : `${owner} acquire failed`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRenew = async (owner: "worker-A" | "worker-B") => {
    const session = getWorker(owner);
    if (!session.lockValue) return;
    setBusyAction(`${owner}-renew`);
    setErrorBanner(null);
    try {
      const { data, status } = await api.renewLock({
        resourceKey: session.resourceKey ?? resourceKey,
        owner,
        lockValue: session.lockValue,
        leaseMs: config?.defaultLeaseMs ?? 5000,
      });
      if (data.renewed) {
        setWorkerState(owner, { leaseMs: data.leaseMs });
      } else {
        setWorkerState(owner, { lockValue: null, leaseMs: null });
      }
      pushTrace({
        id: `${Date.now()}-${Math.random()}`,
        kind: "RENEW",
        actor: owner,
        httpStatus: status,
        ok: data.renewed,
        timestamp: new Date().toISOString(),
        elapsedMs: data.elapsedMs,
        nodeResults: data.nodeResults,
        steps: data.steps,
        summary: data.renewed
          ? `Renewed ${data.resourceKey} for ${data.leaseMs}ms (${data.nodesRenewed}/${data.quorumRequired} nodes)`
          : `Renew FAILED for ${data.resourceKey} (${data.nodesRenewed}/${data.quorumRequired} nodes matched token)`,
      });
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : `${owner} renew failed`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRelease = async (owner: "worker-A" | "worker-B") => {
    const session = getWorker(owner);
    if (!session.lockValue) return;
    setBusyAction(`${owner}-release`);
    setErrorBanner(null);
    try {
      const { data, status } = await api.releaseLock({
        resourceKey: session.resourceKey ?? resourceKey,
        owner,
        lockValue: session.lockValue,
      });
      setWorkerState(owner, { lockValue: null, leaseMs: null });
      pushTrace({
        id: `${Date.now()}-${Math.random()}`,
        kind: "RELEASE",
        actor: owner,
        httpStatus: status,
        ok: data.released,
        timestamp: new Date().toISOString(),
        elapsedMs: data.elapsedMs,
        nodeResults: data.nodeResults,
        steps: data.steps,
        summary: data.released
          ? `Released ${data.resourceKey} via compare-and-delete (${data.nodesReleased}/${data.nodesChecked} nodes)`
          : `Release found 0 matching lock values (${data.nodesReleased}/${data.nodesChecked} — already expired or replaced)`,
      });
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : `${owner} release failed`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleWrite = async (owner: "worker-A" | "worker-B") => {
    const session = getWorker(owner);
    const tokenNum = session.manualToken.trim()
      ? Number(session.manualToken)
      : session.fencingToken ?? 0;
    const key = session.resourceKey ?? (resourceKey.trim() || "inventory:item-42");
    setBusyAction(`${owner}-write`);
    setErrorBanner(null);
    try {
      const { data, status } = await api.writeResource({
        resourceKey: key,
        owner,
        fencingToken: Number.isFinite(tokenNum) && tokenNum >= 0 ? tokenNum : 0,
        value: session.writeValue.trim() || `${owner}-write`,
      });
      pushTrace({
        id: `${Date.now()}-${Math.random()}`,
        kind: "WRITE",
        actor: owner,
        httpStatus: status,
        ok: data.accepted,
        timestamp: data.timestamp,
        steps: data.steps,
        fencingToken: data.submittedToken,
        staleToken: data.staleToken,
        fencingEnabled: data.fencingEnabled,
        summary: data.accepted
          ? `COMMITTED "${data.currentValue}" (token #${data.submittedToken}, prev #${data.previousToken}, fencing=${data.fencingEnabled ? "ON" : "OFF"})`
          : `REJECTED stale token #${data.submittedToken} < #${data.currentToken} — ${data.reason}`,
      });
      await fetchAll(false);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : `${owner} write failed`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunGcPause = async (
    key: string,
    leaseMs: number
  ): Promise<GcPauseExperimentResponse | null> => {
    setErrorBanner(null);
    try {
      const res = await api.runGcPauseExperiment({ resourceKey: key, leaseMs });
      await fetchAll(false);
      return res;
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "GC-Pause experiment failed"
      );
      return null;
    }
  };

  const handleRunContention = async (
    key: string,
    workers: number
  ): Promise<ContentionExperimentResponse | null> => {
    setErrorBanner(null);
    try {
      const res = await api.runContentionExperiment({
        resourceKey: key,
        workers,
      });
      await fetchAll(false);
      return res;
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Contention experiment failed"
      );
      return null;
    }
  };

  const handleRunQuorumPartition = async (
    partitionCount: number
  ): Promise<QuorumPartitionResponse | null> => {
    setErrorBanner(null);
    try {
      const res = await api.runQuorumPartitionExperiment(partitionCount);
      await fetchAll(false);
      return res;
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Quorum partition experiment failed"
      );
      return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        backendOnline={backendOnline}
        resetting={resetting}
        refreshing={refreshing}
        onRefresh={() => void fetchAll(true)}
        onResetMetrics={() => void handleResetMetrics()}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Offline / Error Banners */}
        {!backendOnline && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Backend API unreachable at{" "}
                <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-[11px]">
                  {getApiBaseUrl()}
                </code>
                . Start Postgres, Redis 1–3, and the Spring Boot backend on port{" "}
                <code>8086</code> to enable live controls.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchAll(true)}
              className="cursor-pointer rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] hover:bg-amber-500/25"
            >
              Retry
            </button>
          </div>
        )}

        {errorBanner && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 5 KPI Cards */}
        <KpiCards config={config} health={health} metrics={metrics} />

        {/* 4 Tabs Navigation */}
        <nav
          className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-1.5"
          aria-label="Lab sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/40"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Tab View */}
        {activeTab === "playground" && (
          <PlaygroundTab
            config={config}
            nodes={health?.nodes ?? []}
            lockState={lockState}
            resourceKey={resourceKey}
            onResourceKeyChange={setResourceKey}
            workerA={workerA}
            workerB={workerB}
            onWorkerChange={setWorkerState}
            busyAction={busyAction}
            backendOnline={backendOnline}
            onUpdateConfig={handleUpdateConfig}
            onTogglePartition={handleTogglePartition}
            onAcquire={handleAcquire}
            onRenew={handleRenew}
            onRelease={handleRelease}
            onWrite={handleWrite}
            traces={traces}
          />
        )}

        {activeTab === "inspector" && (
          <InspectorTab lockState={lockState} metrics={metrics} />
        )}

        {activeTab === "labs" && (
          <LabsTab
            config={config}
            resourceKey={resourceKey}
            backendOnline={backendOnline}
            onRunGcPause={handleRunGcPause}
            onRunContention={handleRunContention}
            onRunQuorumPartition={handleRunQuorumPartition}
          />
        )}

        {activeTab === "learn" && <LearnTab />}
      </main>
    </div>
  );
}
