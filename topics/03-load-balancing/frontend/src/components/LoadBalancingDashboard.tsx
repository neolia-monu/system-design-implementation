"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, BookOpen, Flame, GitFork } from "lucide-react";
import { api } from "@/lib/api";
import type {
  FailoverExperimentResponse,
  HealthResponse,
  LabConfig,
  LoadBalancingAlgorithm,
  MetricsResponse,
  NodeDto,
  ProxyTraceResponse,
  SkewDemoResponse,
  TrafficBurstResponse,
  UpdateNodeRequest,
} from "@/lib/types";
import { ChaosLabsTab } from "./ChaosLabsTab";
import { DistributionConsoleTab } from "./DistributionConsoleTab";
import { Header } from "./Header";
import { KpiStrip } from "./KpiStrip";
import { LearnTab } from "./LearnTab";
import { Toast, type ToastMessage } from "./Toast";
import { TopologyControlsTab } from "./TopologyControlsTab";

type TabId = "topology" | "distribution" | "chaos" | "learn";

export function LoadBalancingDashboard() {
  const [tab, setTab] = useState<TabId>("topology");
  const [apiOnline, setApiOnline] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [config, setConfig] = useState<LabConfig | null>(null);
  const [nodes, setNodes] = useState<NodeDto[]>([]);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [lastTrace, setLastTrace] = useState<ProxyTraceResponse | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [burstResult, setBurstResult] = useState<TrafficBurstResponse | null>(null);
  const [failoverResult, setFailoverResult] =
    useState<FailoverExperimentResponse | null>(null);
  const [skewResult, setSkewResult] = useState<SkewDemoResponse | null>(null);

  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((kind: ToastMessage["kind"], text: string) => {
    setToast({ id: Date.now(), kind, text });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, c, m] = await Promise.all([
        api.getHealth(),
        api.getConfig(),
        api.getMetrics(),
      ]);
      setHealth(h);
      setConfig(c);
      setMetrics(m);
      setNodes(m.nodes);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
    const id = window.setInterval(() => {
      void refreshAll();
    }, 2500);
    return () => window.clearInterval(id);
  }, [refreshAll]);

  const handleToggleHealthChecks = async () => {
    if (!config) return;
    setBusyAction("toggle-hc");
    try {
      const updated = await api.updateConfig({
        activeHealthChecks: !config.activeHealthChecks,
      });
      setConfig(updated);
      showToast(
        "info",
        `Active health checks ${updated.activeHealthChecks ? "enabled" : "paused"}`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleCircuitBreaker = async () => {
    if (!config) return;
    setBusyAction("toggle-cb");
    try {
      const updated = await api.updateConfig({
        circuitBreakerEnabled: !config.circuitBreakerEnabled,
      });
      setConfig(updated);
      showToast(
        "info",
        `Resilience4j circuit breakers ${
          updated.circuitBreakerEnabled ? "enabled" : "bypassed"
        }`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleSticky = async () => {
    if (!config) return;
    setBusyAction("toggle-sticky");
    try {
      const updated = await api.updateConfig({
        stickySessionsEnabled: !config.stickySessionsEnabled,
      });
      setConfig(updated);
      showToast(
        "info",
        `Redis sticky sessions ${
          updated.stickySessionsEnabled ? "enabled" : "disabled"
        }`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectAlgorithm = async (algo: LoadBalancingAlgorithm) => {
    try {
      const updated = await api.updateConfig({ algorithm: algo });
      setConfig(updated);
      showToast("success", `Switched algorithm to ${algo}`);
      void refreshAll();
    } catch (err) {
      showToast("error", (err as Error).message);
    }
  };

  const handleUpdateNode = async (id: string, patch: UpdateNodeRequest) => {
    try {
      const updated = await api.updateNode(id, patch);
      setNodes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      if (patch.resetCircuitBreaker) {
        showToast("success", `Circuit breaker reset to CLOSED on ${id}`);
      } else if (patch.simulatedDown !== undefined) {
        showToast(
          patch.simulatedDown ? "info" : "success",
          `${id} marked ${patch.simulatedDown ? "SIMULATED DOWN" : "UP"}`
        );
      }
      void refreshAll();
    } catch (err) {
      showToast("error", (err as Error).message);
    }
  };

  const handleResetMetrics = async () => {
    setBusyAction("reset");
    try {
      await api.resetMetrics();
      setLastTrace(null);
      setActiveNodeId(null);
      await refreshAll();
      showToast("success", "Metrics, logs, and circuit breakers reset");
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendSingle = async (clientIp: string, path: string) => {
    setBusyAction("send-one");
    try {
      const trace = await api.sendProxyRequest(clientIp, path);
      setLastTrace(trace);
      setActiveNodeId(trace.selectedNode !== "none" ? trace.selectedNode : null);
      await refreshAll();
      showToast(
        trace.statusCode < 400 ? "success" : "error",
        `${trace.selectedNode} returned HTTP ${trace.statusCode} in ${trace.latencyMs}ms`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendQuickBurst = async (
    count: number,
    clientIpMode: "RANDOM" | "FIXED",
    fixedClientIp: string
  ) => {
    setBusyAction("send-burst");
    try {
      const res = await api.runTrafficBurst({
        count,
        concurrency: 4,
        clientIpMode,
        fixedClientIp,
      });
      setBurstResult(res);
      const last = res.timeline[res.timeline.length - 1];
      if (last) setActiveNodeId(last.nodeId);
      await refreshAll();
      showToast(
        "success",
        `Burst complete: ${res.succeeded}/${res.totalRequests} OK (avg ${res.avgLatencyMs}ms)`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunBurst = async (payload: {
    count: number;
    concurrency: number;
    clientIpMode: "RANDOM" | "FIXED";
    fixedClientIp: string;
  }) => {
    setBusyAction("lab-burst");
    try {
      const res = await api.runTrafficBurst(payload);
      setBurstResult(res);
      await refreshAll();
      showToast(
        "success",
        `Traffic Burst (${payload.clientIpMode}): ${res.succeeded}/${res.totalRequests} succeeded`
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunFailover = async (payload: {
    downNodeId: string;
    requestCount: number;
    restoreAfter: boolean;
    triggerViaErrorRate: boolean;
  }) => {
    setBusyAction("lab-failover");
    try {
      const res = await api.runFailover(payload);
      setFailoverResult(res);
      await refreshAll();
      showToast(
        res.circuitBreakerTripped ? "info" : "success",
        res.summary
      );
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSkewDemo = async (payload: {
    mode: "WEIGHTED" | "LEAST_CONNECTIONS";
    count: number;
    concurrency: number;
  }) => {
    setBusyAction(
      payload.mode === "WEIGHTED" ? "lab-skew-wrr" : "lab-skew-lc"
    );
    try {
      const res = await api.runSkewDemo(payload);
      setSkewResult(res);
      await refreshAll();
      showToast("success", `${payload.mode} skew demo completed`);
    } catch (err) {
      showToast("error", (err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: { id: TabId; label: string; icon: typeof GitFork }[] = [
    { id: "topology", label: "Topology & Node Controls", icon: GitFork },
    { id: "distribution", label: "Distribution & Console", icon: BarChart3 },
    { id: "chaos", label: "Chaos & Failover Labs", icon: Flame },
    { id: "learn", label: "Learn & Trivia", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        config={config}
        nodes={nodes}
        apiOnline={apiOnline}
        busyAction={busyAction}
        onToggleHealthChecks={handleToggleHealthChecks}
        onToggleCircuitBreaker={handleToggleCircuitBreaker}
        onResetMetrics={handleResetMetrics}
        onRetryConnection={() => void refreshAll()}
      />

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
        <KpiStrip config={config} metrics={metrics} />

        {/* Tab Bar */}
        <nav className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-1.5">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "border border-sky-500/40 bg-sky-500/15 text-sky-200 shadow-sm"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="animate-fade-in">
          {tab === "topology" ? (
            <TopologyControlsTab
              apiOnline={apiOnline}
              config={config}
              nodes={nodes}
              lastTrace={lastTrace}
              activeNodeId={activeNodeId}
              busyAction={busyAction}
              onSelectAlgorithm={handleSelectAlgorithm}
              onToggleSticky={handleToggleSticky}
              onUpdateNode={handleUpdateNode}
              onSendSingle={handleSendSingle}
              onSendQuickBurst={handleSendQuickBurst}
            />
          ) : null}

          {tab === "distribution" ? (
            <DistributionConsoleTab metrics={metrics} />
          ) : null}

          {tab === "chaos" ? (
            <ChaosLabsTab
              apiOnline={apiOnline}
              nodes={nodes}
              busyAction={busyAction}
              burstResult={burstResult}
              failoverResult={failoverResult}
              skewResult={skewResult}
              onRunBurst={handleRunBurst}
              onRunFailover={handleRunFailover}
              onRunSkewDemo={handleRunSkewDemo}
            />
          ) : null}

          {tab === "learn" ? <LearnTab /> : null}
        </div>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
