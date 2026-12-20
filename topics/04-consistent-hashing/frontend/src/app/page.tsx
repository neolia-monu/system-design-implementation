"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Database,
  FlaskConical,
  X,
} from "lucide-react";
import { Header } from "@/components/Header";
import { KpiBar } from "@/components/KpiBar";
import { RingControlsTab } from "@/components/RingControlsTab";
import { KeyspaceTab } from "@/components/KeyspaceTab";
import { LabsTab } from "@/components/LabsTab";
import { LearnTab } from "@/components/LearnTab";
import { api, API_BASE } from "@/lib/api";
import type {
  CompareRebalanceResponse,
  HealthResponse,
  HotKeyDemoResponse,
  LabConfig,
  MetricsResponse,
  NodeActionResult,
  RingLookupTrace,
  RingStateResponse,
  VNodeSweepResponse,
} from "@/lib/types";

type TabId = "ring" | "keyspace" | "labs" | "learn";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("ring");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [ring, setRing] = useState<RingStateResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [lastTrace, setLastTrace] = useState<RingLookupTrace | null>(null);
  const [lastNodeAction, setLastNodeAction] = useState<NodeActionResult | null>(null);
  const [compareResult, setCompareResult] = useState<CompareRebalanceResponse | null>(null);
  const [sweepResult, setSweepResult] = useState<VNodeSweepResponse | null>(null);
  const [hotKeyResult, setHotKeyResult] = useState<HotKeyDemoResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const showToast = useCallback((kind: "ok" | "error", text: string) => {
    setToast({ kind, text });
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, r, m] = await Promise.all([
        api.health(),
        api.getRingState(),
        api.getMetrics(),
      ]);
      setHealth(h);
      setRing(r);
      setMetrics(m);
      if (r.lastLookupTrace) {
        setLastTrace((prev) => prev ?? r.lastLookupTrace);
      }
      setLoading(false);
    } catch (err) {
      setLoading(false);
      showToast(
        "error",
        err instanceof Error ? err.message : `Failed to reach API at ${API_BASE}`
      );
    }
  }, [showToast]);

  useEffect(() => {
    void refreshAll();
    const timer = window.setInterval(() => {
      void Promise.all([api.health(), api.getRingState(), api.getMetrics()])
        .then(([h, r, m]) => {
          setHealth(h);
          setRing(r);
          setMetrics(m);
        })
        .catch(() => {
          // Silent background poll failure
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [refreshAll]);

  const runAction = useCallback(
    async (name: string, fn: () => Promise<string | void>) => {
      setBusyAction(name);
      try {
        const msg = await fn();
        await refreshAll();
        if (msg) showToast("ok", msg);
      } catch (err) {
        showToast("error", err instanceof Error ? err.message : "Operation failed");
      } finally {
        setBusyAction(null);
      }
    },
    [refreshAll, showToast]
  );

  const handleUpdateConfig = (next: LabConfig) =>
    runAction("config", async () => {
      const res = await api.updateConfig(next);
      return `${res.note}${res.keysMigrated > 0 ? ` (${res.keysMigrated} keys migrated)` : ""}`;
    });

  const handleJoinNode = (nodeId: string) =>
    runAction(`join-${nodeId}`, async () => {
      const res = await api.joinNode(nodeId);
      setLastNodeAction(res);
      return `Joined ${nodeId}: moved ${res.keysMoved} keys (${res.movementPercent.toFixed(1)}%)`;
    });

  const handleLeaveNode = (nodeId: string) =>
    runAction(`leave-${nodeId}`, async () => {
      const res = await api.leaveNode(nodeId);
      setLastNodeAction(res);
      return `Left ${nodeId}: moved ${res.keysMoved} keys (${res.movementPercent.toFixed(1)}%)`;
    });

  const handlePutKey = (key: string, value: string) =>
    runAction("put", async () => {
      const res = await api.putKey({ key, value });
      setLastTrace(res.trace);
      return `Stored "${res.trace.effectiveKey}" on ${res.trace.targetNode} (${res.trace.angleDegrees.toFixed(1)}°)`;
    });

  const handleGetKey = (key: string) =>
    runAction("get", async () => {
      const res = await api.getKey(key);
      setLastTrace(res.trace);
      return res.found
        ? `HIT "${res.trace.effectiveKey}" on ${res.trace.targetNode} (${res.trace.latencyMs.toFixed(2)}ms)`
        : `MISS "${res.trace.effectiveKey}" on ${res.trace.targetNode}`;
    });

  const handleSeedKeys = (count: number, prefix: string) =>
    runAction("seed", async () => {
      const res = await api.seedKeys({ count, prefix });
      return `Seeded ${res.keysStored}/${res.keysRequested} keys (StdDev ${res.stdDev.toFixed(1)}, Skew ${res.skewRatio.toFixed(2)}×)`;
    });

  const handleFlush = () =>
    runAction("flush", async () => {
      const res = await api.flushKeys();
      setLastTrace(null);
      setLastNodeAction(null);
      return `Flushed ${res.keysDeleted} keys across ${res.shardsFlushed} shards (${res.durationMs.toFixed(1)}ms)`;
    });

  const handleResetMetrics = () =>
    runAction("reset", async () => {
      const m = await api.resetMetrics();
      setMetrics(m);
      return "Metrics and logs reset";
    });

  const handleCompareRebalance = (keyCount: number, vnodes: number) =>
    runAction("compare", async () => {
      const res = await api.compareRebalance({ keyCount, vnodes });
      setCompareResult(res);
      return `Rebalance comparison ready (${res.keyCount} keys, ${res.vnodes} vnodes)`;
    });

  const handleVnodeSweep = (keyCount: number) =>
    runAction("sweep", async () => {
      const res = await api.vnodeSweep({ keyCount });
      setSweepResult(res);
      return `VNode sweep complete (${res.points.length} data points)`;
    });

  const handleHotKeyDemo = (key: string, requests: number, saltBuckets: number) =>
    runAction("hotkey", async () => {
      const res = await api.hotKeyDemo({ key, requests, saltBuckets });
      setHotKeyResult(res);
      return `Hot-key peak reduced by ${res.reductionFactor.toFixed(2)}× with ${res.saltBuckets} buckets`;
    });

  const tabs: { id: TabId; label: string; icon: typeof Compass }[] = [
    { id: "ring", label: "Hash Ring & Controls", icon: Compass },
    { id: "keyspace", label: "Shard Keyspace & Migrations", icon: Database },
    { id: "labs", label: "Rebalance & VNode Sweep Labs", icon: FlaskConical },
    { id: "learn", label: "Learn & Trivia", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        loading={loading}
        busyAction={busyAction}
        onRefresh={() => void runAction("refresh", async () => {})}
        onFlush={() => void handleFlush()}
        onResetMetrics={() => void handleResetMetrics()}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {toast && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              toast.kind === "error"
                ? "border-rose-500/40 bg-rose-950/40 text-rose-200"
                : "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.kind === "error" && <AlertTriangle className="h-4 w-4 shrink-0" />}
              <span>{toast.text}</span>
            </div>
            <button
              onClick={() => setToast(null)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <KpiBar ring={ring} metrics={metrics} />

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                    : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab Content */}
        {activeTab === "learn" ? (
          <LearnTab />
        ) : ring ? (
          <>
            {activeTab === "ring" && (
              <RingControlsTab
                ring={ring}
                lastTrace={lastTrace}
                lastNodeAction={lastNodeAction}
                busyAction={busyAction}
                onUpdateConfig={handleUpdateConfig}
                onJoinNode={handleJoinNode}
                onLeaveNode={handleLeaveNode}
                onPutKey={handlePutKey}
                onGetKey={handleGetKey}
                onSeedKeys={handleSeedKeys}
              />
            )}
            {activeTab === "keyspace" && <KeyspaceTab ring={ring} metrics={metrics} />}
            {activeTab === "labs" && (
              <LabsTab
                defaultVnodes={ring.config.virtualNodesPerNode}
                defaultSaltBuckets={ring.config.saltBuckets}
                busyAction={busyAction}
                compareResult={compareResult}
                sweepResult={sweepResult}
                hotKeyResult={hotKeyResult}
                onCompareRebalance={handleCompareRebalance}
                onVnodeSweep={handleVnodeSweep}
                onHotKeyDemo={handleHotKeyDemo}
              />
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
            <Compass className="mx-auto h-8 w-8 animate-spin text-sky-400" />
            <h2 className="mt-3 text-sm font-semibold text-slate-100">
              {loading ? "Loading Consistent Hashing Ring…" : "Backend API Unreachable"}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-400">{API_BASE}</p>
            {!loading && (
              <button
                onClick={() => void refreshAll()}
                className="mt-4 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Retry Connection
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
