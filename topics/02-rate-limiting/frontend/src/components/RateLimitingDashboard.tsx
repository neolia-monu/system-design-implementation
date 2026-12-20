"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Code2, Flame, Gauge } from "lucide-react";
import { api } from "@/lib/api";
import { DEFAULT_CONFIG } from "@/lib/constants";
import type {
  BoundaryAttackResponse,
  BurstResponse,
  CompareResponse,
  HealthResponse,
  HttpSendResult,
  LabTab,
  LuaScriptMetadata,
  MetricsResponse,
  RateLimitConfig,
  RedisKeysResponse,
} from "@/lib/types";
import { Header } from "./Header";
import { InspectorTab } from "./InspectorTab";
import { KpiStrip } from "./KpiStrip";
import { LabsTab } from "./LabsTab";
import { LearnTab } from "./LearnTab";
import { PlaygroundTab } from "./PlaygroundTab";
import { Toast, type ToastItem } from "./Toast";

const TABS: { id: LabTab; label: string; icon: typeof Gauge }[] = [
  { id: "playground", label: "Playground & Controls", icon: Gauge },
  { id: "inspector", label: "Redis Lua Inspector & Console", icon: Code2 },
  { id: "labs", label: "Stress & Boundary Attack Labs", icon: Flame },
  { id: "learn", label: "Learn & Trivia", icon: BookOpen },
];

export function RateLimitingDashboard() {
  const [activeTab, setActiveTab] = useState<LabTab>("playground");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [config, setConfig] = useState<RateLimitConfig>(DEFAULT_CONFIG);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [redisKeys, setRedisKeys] = useState<RedisKeysResponse | null>(null);
  const [scripts, setScripts] = useState<LuaScriptMetadata[]>([]);

  const [clientId, setClientId] = useState("demo-client");
  const [apiKey, setApiKey] = useState("sk_live_9876543210abcdef");
  const [ipAddress, setIpAddress] = useState("203.0.113.42");
  const [cost, setCost] = useState(1);

  const [lastResult, setLastResult] = useState<HttpSendResult | null>(null);
  const [recentResults, setRecentResults] = useState<HttpSendResult[]>([]);
  const [burstResult, setBurstResult] = useState<BurstResponse | null>(null);
  const [boundaryResult, setBoundaryResult] = useState<BoundaryAttackResponse | null>(null);
  const [compareResult, setCompareResult] = useState<CompareResponse | null>(null);

  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  const pushToast = useCallback((kind: ToastItem["kind"], message: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshTelemetry = useCallback(async () => {
    try {
      const [h, m, k] = await Promise.all([
        api.getHealth(),
        api.getMetrics(),
        api.getRedisKeys(),
      ]);
      setHealth(h);
      setMetrics(m);
      setRedisKeys(k);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const [h, cfg, m, k, sc] = await Promise.all([
          api.getHealth(),
          api.getConfig(),
          api.getMetrics(),
          api.getRedisKeys(),
          api.getLuaScripts(),
        ]);
        if (!active) return;
        setHealth(h);
        setConfig(cfg);
        setMetrics(m);
        setRedisKeys(k);
        setScripts(sc);
        setBackendOnline(true);
      } catch {
        if (!active) return;
        setBackendOnline(false);
      }
    };
    bootstrap();
    const timer = setInterval(refreshTelemetry, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refreshTelemetry]);

  const updateConfig = async (next: RateLimitConfig) => {
    setConfig(next);
    if (!backendOnline) return;
    try {
      const saved = await api.updateConfig(next);
      setConfig(saved);
    } catch (err) {
      pushToast("error", `Config update failed: ${String(err)}`);
    }
  };

  const toggleEnabled = async () => {
    const next = { ...config, enabled: !config.enabled };
    setBusy(true);
    try {
      const saved = await api.updateConfig(next);
      setConfig(saved);
      pushToast("info", saved.enabled ? "Rate limiter enabled" : "Rate limiter disabled (bypass mode)");
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const buildPayload = () => ({ clientId, apiKey, ipAddress, cost });

  const sendSingle = async () => {
    setBusy(true);
    try {
      const res = await api.sendRequest(buildPayload());
      setLastResult(res);
      setRecentResults((prev) => [res, ...prev].slice(0, 18));
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const sendBatch = async (count: number) => {
    setBusy(true);
    try {
      const collected: HttpSendResult[] = [];
      for (let i = 0; i < count; i++) {
        const res = await api.sendRequest(buildPayload());
        collected.push(res);
      }
      if (collected.length > 0) {
        setLastResult(collected[collected.length - 1]);
        setRecentResults((prev) => [...collected.reverse(), ...prev].slice(0, 18));
      }
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const sendPlaygroundBurst = async () => {
    setBusy(true);
    try {
      const burst = await api.runBurst(Math.max(12, config.capacity + 6), clientId);
      setBurstResult(burst);
      pushToast(
        "success",
        `Burst complete: ${burst.allowed} allowed, ${burst.rejected} rejected (429)`
      );
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const runBurstLab = async (count: number, cid: string) => {
    setBusy(true);
    try {
      const res = await api.runBurst(count, cid);
      setBurstResult(res);
      pushToast("success", `Burst (${count}): ${res.allowed} allowed / ${res.rejected} rejected`);
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const runBoundaryLab = async (limit: number, windowSeconds: number) => {
    setBusy(true);
    try {
      const res = await api.runBoundaryAttack(limit, windowSeconds);
      setBoundaryResult(res);
      pushToast("info", "Boundary spike attack complete across 4 algorithms");
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const runCompareLab = async (burstCount: number, limit: number, windowSeconds: number) => {
    setBusy(true);
    try {
      const res = await api.runCompare(burstCount, limit, windowSeconds);
      setCompareResult(res);
      pushToast("success", "5-algorithm comparison complete");
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const flushRedis = async () => {
    setBusy(true);
    try {
      const res = await api.flushRedis();
      pushToast("info", `Flushed ${res.deletedKeys} Redis lab keys`);
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  const resetMetrics = async () => {
    setBusy(true);
    try {
      await api.resetMetrics();
      setLastResult(null);
      setRecentResults([]);
      pushToast("info", "Metrics cleared");
      await refreshTelemetry();
    } catch (err) {
      pushToast("error", String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200">
      <Header
        health={health}
        backendOnline={backendOnline}
        config={config}
        busy={busy}
        onToggleEnabled={toggleEnabled}
        onFlushRedis={flushRedis}
        onResetMetrics={resetMetrics}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {!backendOnline && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
            Backend API unreachable at <code className="font-mono">{api.baseUrl}</code>. Start Redis (
            <code className="font-mono">docker compose up -d</code>) and Spring Boot (
            <code className="font-mono">mvn spring-boot:run</code>) to run live Lua experiments.
          </div>
        )}

        <KpiStrip metrics={metrics} />

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                    : "border-transparent bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {activeTab === "playground" && (
          <PlaygroundTab
            config={config}
            clientId={clientId}
            apiKey={apiKey}
            ipAddress={ipAddress}
            cost={cost}
            busy={busy}
            backendOnline={backendOnline}
            lastResult={lastResult}
            recentResults={recentResults}
            onChangeConfig={updateConfig}
            onChangeClientId={setClientId}
            onChangeApiKey={setApiKey}
            onChangeIpAddress={setIpAddress}
            onChangeCost={setCost}
            onSendSingle={sendSingle}
            onSendBatch={sendBatch}
            onSendBurst={sendPlaygroundBurst}
          />
        )}

        {activeTab === "inspector" && (
          <InspectorTab
            redisKeys={redisKeys}
            scripts={scripts}
            metrics={metrics}
            busy={busy}
            onRefresh={refreshTelemetry}
          />
        )}

        {activeTab === "labs" && (
          <LabsTab
            busy={busy}
            backendOnline={backendOnline}
            burstResult={burstResult}
            boundaryResult={boundaryResult}
            compareResult={compareResult}
            onRunBurst={runBurstLab}
            onRunBoundary={runBoundaryLab}
            onRunCompare={runCompareLab}
          />
        )}

        {activeTab === "learn" && <LearnTab onJumpToTab={setActiveTab} />}
      </main>

      <Toast items={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}
