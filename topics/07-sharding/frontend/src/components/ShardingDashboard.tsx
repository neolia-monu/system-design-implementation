"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, BarChart3, BookOpen, Flame, Network } from "lucide-react";
import { api, API_BASE } from "@/lib/api";
import type {
  DiagramHighlight,
  HealthResponse,
  LabConfig,
  MetricsResponse,
  ShardsOverviewResponse,
  SkewPattern,
} from "@/lib/types";
import { DistributionTab } from "./DistributionTab";
import { ExperimentsTab } from "./ExperimentsTab";
import { Header } from "./Header";
import { KpiStrip } from "./KpiStrip";
import { LearnTab } from "./LearnTab";
import { RouterTab } from "./RouterTab";
import { Toast, type ToastMessage } from "./Toast";

type TabId = "router" | "distribution" | "experiments" | "learn";

const DEFAULT_CONFIG: LabConfig = {
  strategy: "HASH_MODULO",
  replicationLagMs: 1200,
  readFromReplica: false,
  readYourWritesEnabled: true,
};

const TABS: { id: TabId; label: string; icon: typeof Network }[] = [
  { id: "router", label: "Shard Router & Controls", icon: Network },
  { id: "distribution", label: "Distribution & SQL Console", icon: BarChart3 },
  { id: "experiments", label: "Skew & Replication Lag Labs", icon: Flame },
  { id: "learn", label: "Learn", icon: BookOpen },
];

export function ShardingDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("router");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [config, setConfig] = useState<LabConfig>(DEFAULT_CONFIG);
  const [overview, setOverview] = useState<ShardsOverviewResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [highlight, setHighlight] = useState<DiagramHighlight>({ mode: "idle" });

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((kind: "success" | "error", text: string) => {
    setToast({ id: Date.now(), kind, text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshAll = useCallback(async (withConfig = false) => {
    try {
      const [h, ov, m] = await Promise.all([
        api.getHealth(),
        api.getOverview(),
        api.getMetrics(),
      ]);
      setHealth(h);
      setOverview(ov);
      setMetrics(m);
      if (withConfig) {
        const cfg = await api.getConfig();
        setConfig(cfg);
      }
      setBackendError(null);
    } catch (err) {
      setBackendError(
        err instanceof Error ? err.message : `Unable to reach backend at ${API_BASE}`
      );
    }
  }, []);

  useEffect(() => {
    void refreshAll(true);
    const id = setInterval(() => {
      void refreshAll(false);
    }, 2500);
    return () => {
      clearInterval(id);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [refreshAll]);

  async function handleUpdateConfig(next: LabConfig) {
    setSavingConfig(true);
    try {
      const saved = await api.updateConfig(next);
      setConfig(saved);
      showToast("success", `Updated config: ${saved.strategy}, lag=${saved.replicationLagMs}ms`);
      await refreshAll(false);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to update config");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleResetShards() {
    setBusyAction("resetShards");
    try {
      await api.resetShards();
      setHighlight({ mode: "idle" });
      showToast("success", "Truncated orders on all 4 Postgres nodes and cleared lag queue.");
      await refreshAll(false);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to reset shards");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetMetrics() {
    setBusyAction("resetMetrics");
    try {
      await api.resetMetrics();
      showToast("success", "Metrics and SQL query log reset.");
      await refreshAll(false);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to reset metrics");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRefresh() {
    setBusyAction("refresh");
    await refreshAll(true);
    setBusyAction(null);
  }

  async function handleCreateOrder(payload: {
    orderId: string;
    userId: number;
    region: string;
    amount: number;
    status: string;
  }) {
    try {
      const res = await api.createOrder(payload);
      setHighlight({
        mode: "write",
        targetShard: res.targetShard,
        label: `WRITE ${res.order.orderId} → ${res.targetShard}`,
        replicationActive: res.replicationQueued,
      });
      showToast(
        "success",
        `Wrote ${res.order.orderId} to ${res.targetShard} (async lag ${res.replicationLagMs}ms)`
      );
      await refreshAll(false);
      return res;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Create order failed");
      return null;
    }
  }

  async function handleLookupOrder(params: { orderId: string; userId: number; region: string }) {
    try {
      const res = await api.lookupOrder(params);
      if (res.staleReadDetected) {
        setHighlight({
          mode: "lookup_stale",
          targetShard: res.expectedPrimaryShard,
          label: `STALE READ on ${res.servedBy} (primary ${res.expectedPrimaryShard})`,
        });
        showToast("error", `Stale read detected on ${res.servedBy} for ${res.orderId}!`);
      } else if (res.readYourWritesSticky) {
        setHighlight({
          mode: "lookup_ryow",
          targetShard: res.servedBy,
          label: `RYOW PINNED → ${res.servedBy}`,
        });
        showToast("success", `RYOW pinned lookup to primary ${res.servedBy}`);
      } else if (res.servedBy === "replica-0") {
        setHighlight({
          mode: "lookup_replica",
          targetShard: res.expectedPrimaryShard,
          label: `READ replica-0 (${res.order ? "HIT" : "MISS"})`,
        });
      } else {
        setHighlight({
          mode: "lookup_primary",
          targetShard: res.servedBy,
          label: `READ ${res.servedBy} (${res.order ? "HIT" : "MISS"})`,
        });
      }
      await refreshAll(false);
      return res;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Lookup failed");
      return null;
    }
  }

  async function handleScatterGather(params: { region: string; limit: number }) {
    try {
      const res = await api.scatterGather(params);
      setHighlight({
        mode: "scatter",
        label: `SCATTER-GATHER (${res.shardsQueried} shards · ${res.rowsReturned} rows)`,
      });
      await refreshAll(false);
      return res;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Scatter-gather failed");
      return null;
    }
  }

  async function handleSkewTest(payload: { count: number; pattern: SkewPattern }) {
    try {
      const res = await api.runSkewTest(payload);
      setHighlight({
        mode: "write",
        targetShard: res.hotShard,
        label: `SKEW ${res.pattern} (${res.activeSkewRatio.toFixed(2)}× on ${res.hotShard})`,
        replicationActive: true,
      });
      showToast("success", `Inserted ${res.ordersInserted} orders · skew ${res.activeSkewRatio.toFixed(2)}×`);
      await refreshAll(false);
      return res;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Skew test failed");
      return null;
    }
  }

  async function handleLagTest(payload: {
    userId: number;
    region: string;
    amount: number;
    lagMs: number;
  }) {
    try {
      const res = await api.runReplicationLagTest(payload);
      setHighlight({
        mode: res.immediateReadWithoutRyow.staleReadDetected ? "lookup_stale" : "lookup_ryow",
        targetShard: res.primaryShard,
        label: `LAG LAB ${res.orderId} · catch-up ${res.catchUpObservedMs}ms`,
      });
      showToast("success", `Lag lab complete: replica caught up in ${res.catchUpObservedMs}ms`);
      await refreshAll(false);
      return res;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Replication lag test failed");
      return null;
    }
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        busyAction={busyAction}
        onRefresh={handleRefresh}
        onResetShards={handleResetShards}
        onResetMetrics={handleResetMetrics}
      />

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
        {backendError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <span className="font-semibold">Backend unreachable:</span> {backendError}
              <span className="ml-2 font-mono text-[11px] text-rose-300/80">({API_BASE})</span>
            </div>
          </div>
        )}

        <KpiStrip overview={overview} metrics={metrics} />

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition sm:flex-none ${
                  active
                    ? "bg-sky-500/15 text-sky-200 ring-1 ring-inset ring-sky-500/40"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {activeTab === "router" && (
          <RouterTab
            config={config}
            overview={overview}
            highlight={highlight}
            savingConfig={savingConfig}
            onUpdateConfig={handleUpdateConfig}
            onCreateOrder={handleCreateOrder}
            onLookupOrder={handleLookupOrder}
            onScatterGather={handleScatterGather}
          />
        )}

        {activeTab === "distribution" && <DistributionTab overview={overview} />}

        {activeTab === "experiments" && (
          <ExperimentsTab
            config={config}
            onRunSkewTest={handleSkewTest}
            onRunLagTest={handleLagTest}
            onCreateOrder={handleCreateOrder}
            onLookupOrder={handleLookupOrder}
            onScatterGather={handleScatterGather}
          />
        )}

        {activeTab === "learn" && <LearnTab onJumpToTab={(t) => setActiveTab(t)} />}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
