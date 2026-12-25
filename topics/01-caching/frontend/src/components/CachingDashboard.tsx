"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DatabaseZap,
  Download,
  ExternalLink,
  FileText,
  Flame,
  FlaskConical,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Power,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  REDIS_INSIGHT_URL,
  SCENARIO_PRESETS,
  isPresetActive,
} from "@/lib/constants";
import {
  buildMarkdownReport,
  buildTelemetrySnapshot,
  downloadTelemetryJson,
} from "@/lib/export";
import type {
  ApiTraceResponse,
  BenchmarkExperimentResult,
  CacheConfig,
  CacheMetricsResponse,
  CreateProductInput,
  HealthResponse,
  PenetrationExperimentResult,
  Product,
  RedisKeyInfo,
  StampedeExperimentResult,
  UpdateProductInput,
} from "@/lib/types";
import { formatMs } from "@/lib/format";
import { Header, type PollIntervalOption } from "./Header";
import { CommandPalette, type CommandItem } from "./CommandPalette";
import { KpiStrip } from "./KpiStrip";
import { PlaygroundTab } from "./PlaygroundTab";
import { InspectorTab } from "./InspectorTab";
import { ExperimentsTab } from "./ExperimentsTab";
import { LearnTab } from "./LearnTab";
import { ProductModal } from "./ProductModal";
import { ToastStack, type ToastMessage, type ToastTone } from "./Toast";

type TabId = "playground" | "inspector" | "experiments" | "learn";

const PRESET_ICONS: Record<string, typeof ShoppingCart> = {
  "high-read-ecommerce": ShoppingCart,
  "write-heavy-inventory": DatabaseZap,
  "thundering-herd-shield": Shield,
  "penetration-guard": ShieldAlert,
};

const DEFAULT_CONFIG: CacheConfig = {
  cacheEnabled: true,
  strategy: "CACHE_ASIDE",
  ttlSeconds: 60,
  simulatedDbLatencyMs: 300,
  evictionPolicy: "allkeys-lru",
  maxMemoryMb: 64,
  stampedeProtection: false,
  nullCachingEnabled: false,
  writeBehindDelayMs: 2000,
};

const TABS: {
  id: TabId;
  label: string;
  Icon: typeof LayoutDashboard;
}[] = [
  { id: "playground", label: "Playground & Controls", Icon: LayoutDashboard },
  { id: "inspector", label: "Redis Inspector & Console", Icon: KeyRound },
  { id: "experiments", label: "Failure & Benchmark Labs", Icon: FlaskConical },
  { id: "learn", label: "Learn & Trivia", Icon: GraduationCap },
];

export function CachingDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("playground");
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [config, setConfig] = useState<CacheConfig>(DEFAULT_CONFIG);
  const [configSaving, setConfigSaving] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [keys, setKeys] = useState<RedisKeyInfo[]>([]);
  const [metrics, setMetrics] = useState<CacheMetricsResponse | null>(null);
  const [lastResponse, setLastResponse] =
    useState<ApiTraceResponse<unknown> | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Real-time 1s TTL ticker synced to server poll snapshots
  const [ttlOverrides, setTtlOverrides] = useState<Map<string, number>>(
    () => new Map()
  );
  const [initialTtls, setInitialTtls] = useState<Map<string, number>>(
    () => new Map()
  );

  // Modal & Command Palette state
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [modalSaving, setModalSaving] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Telemetry polling interval (null = Paused)
  const [pollIntervalMs, setPollIntervalMs] = useState<PollIntervalOption>(2000);

  // Toasts
  const toastCounterRef = useRef(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const onlineRef = useRef(false);
  const productsLoadedRef = useRef(false);

  const pushToast = useCallback(
    (tone: ToastTone, title: string, description?: string) => {
      const id = ++toastCounterRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncKeys = useCallback((nextKeys: RedisKeyInfo[]) => {
    setKeys(nextKeys);
    setTtlOverrides(() => {
      const m = new Map<string, number>();
      nextKeys.forEach((k) => m.set(k.key, k.ttlSeconds));
      return m;
    });
    setInitialTtls((prev) => {
      const m = new Map<string, number>();
      nextKeys.forEach((k) => {
        const prevMax = prev.get(k.key) ?? 0;
        m.set(k.key, Math.max(prevMax, k.ttlSeconds));
      });
      return m;
    });
  }, []);

  const refreshTelemetry = useCallback(
    async (includeConfigAndProducts = false) => {
      try {
        const h = await api.getHealth();
        setHealth(h);
        const justCameOnline = !onlineRef.current;
        onlineRef.current = true;
        setApiOnline(true);

        const [mRes, kRes] = await Promise.allSettled([
          api.getMetrics(),
          api.getCacheKeys(),
        ]);

        if (mRes.status === "fulfilled") {
          setMetrics(mRes.value);
        }
        if (kRes.status === "fulfilled") {
          syncKeys(kRes.value);
        }

        if (includeConfigAndProducts || justCameOnline) {
          try {
            const cfg = await api.getConfig();
            setConfig(cfg);
          } catch {
            // keep existing config
          }
        }

        if (
          (includeConfigAndProducts || justCameOnline) &&
          !productsLoadedRef.current
        ) {
          try {
            const prodRes = await api.getProducts(false);
            if (Array.isArray(prodRes.data)) {
              setProducts(prodRes.data);
              productsLoadedRef.current = true;
            }
          } catch {
            // ignore initial product fetch failure
          }
        }
      } catch {
        onlineRef.current = false;
        setApiOnline(false);
        setHealth(null);
      }
    },
    [syncKeys]
  );

  // Initial load on mount
  useEffect(() => {
    refreshTelemetry(true);
  }, [refreshTelemetry]);

  // Configurable telemetry polling (graceful when offline or paused)
  useEffect(() => {
    if (pollIntervalMs === null) return;
    const id = window.setInterval(() => {
      refreshTelemetry(false);
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [pollIntervalMs, refreshTelemetry]);

  // Global keyboard shortcuts: Ctrl/Cmd+K palette toggle, 1-4 tab switching
  useEffect(() => {
    const tabByKey: Record<string, TabId> = {
      "1": "playground",
      "2": "inspector",
      "3": "experiments",
      "4": "learn",
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (paletteOpen || modalMode !== null) return;

      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      const nextTab = tabByKey[e.key];
      if (nextTab) {
        setActiveTab(nextTab);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [paletteOpen, modalMode]);

  // 1-second local TTL countdown ticker between polls
  useEffect(() => {
    const id = window.setInterval(() => {
      setTtlOverrides((prev) => {
        if (prev.size === 0) return prev;
        const next = new Map<string, number>();
        prev.forEach((ttl, key) => {
          if (ttl > 0) {
            next.set(key, ttl - 1);
          } else {
            next.set(key, ttl);
          }
        });
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const keysMap = useMemo(() => {
    const m = new Map<string, RedisKeyInfo>();
    keys.forEach((k) => m.set(k.key, k));
    return m;
  }, [keys]);

  const handleUpdateConfig = useCallback(
    async (patch: Partial<CacheConfig>, label?: string) => {
      const next: CacheConfig = { ...config, ...patch };
      setConfig(next);
      setConfigSaving(true);
      try {
        const saved = await api.updateConfig(next);
        setConfig(saved);
        pushToast("success", label ?? "Configuration applied");
        await refreshTelemetry(false);
      } catch (err) {
        pushToast(
          "error",
          "Failed to update config",
          err instanceof Error ? err.message : "Backend request failed"
        );
        try {
          const rollback = await api.getConfig();
          setConfig(rollback);
        } catch {
          // ignore rollback error
        }
      } finally {
        setConfigSaving(false);
      }
    },
    [config, pushToast, refreshTelemetry]
  );

  const handleToggleCache = useCallback(async () => {
    setBusyAction("toggle-cache");
    try {
      await handleUpdateConfig(
        { cacheEnabled: !config.cacheEnabled },
        `Cache ${!config.cacheEnabled ? "ENABLED" : "DISABLED (Bypass mode)"}`
      );
    } finally {
      setBusyAction(null);
    }
  }, [config.cacheEnabled, handleUpdateConfig]);

  const handleWarmCache = useCallback(async () => {
    setBusyAction("warm");
    try {
      const res = await api.warmCache();
      pushToast(
        "success",
        "Cache warmed",
        `${res.warmedKeys} keys loaded in ${formatMs(res.latencyMs)}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Warm cache failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setBusyAction(null);
    }
  }, [pushToast, refreshTelemetry]);

  const handleFlushCache = useCallback(async () => {
    setBusyAction("flush");
    try {
      const res = await api.flushCache();
      pushToast("warning", "Redis cache flushed", `${res.flushedKeys} keys removed`);
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Flush failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setBusyAction(null);
    }
  }, [pushToast, refreshTelemetry]);

  const handleResetMetrics = useCallback(async () => {
    setBusyAction("reset");
    try {
      await api.resetMetrics();
      pushToast("info", "Telemetry metrics reset");
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Reset failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setBusyAction(null);
    }
  }, [pushToast, refreshTelemetry]);

  const handleExportJson = useCallback(() => {
    const snapshot = buildTelemetrySnapshot(config, metrics, keys);
    const filename = downloadTelemetryJson(snapshot);
    pushToast("success", "Telemetry JSON exported", filename);
  }, [config, metrics, keys, pushToast]);

  const handleCopyMarkdown = useCallback(async () => {
    const snapshot = buildTelemetrySnapshot(config, metrics, keys);
    const markdown = buildMarkdownReport(snapshot);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(markdown);
      } else {
        const ta = document.createElement("textarea");
        ta.value = markdown;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      pushToast("success", "Markdown report copied", "Ready to paste");
    } catch (err) {
      pushToast(
        "error",
        "Clipboard copy failed",
        err instanceof Error ? err.message : "Permission denied"
      );
    }
  }, [config, metrics, keys, pushToast]);

  const handlePollIntervalChange = useCallback(
    (interval: PollIntervalOption) => {
      setPollIntervalMs(interval);
      pushToast(
        interval === null ? "warning" : "info",
        interval === null
          ? "Telemetry polling paused"
          : `Polling interval → ${interval / 1000}s`
      );
    },
    [pushToast]
  );

  const handleGetAll = async (bypassCache: boolean) => {
    setBusyAction(bypassCache ? "get-all-bypass" : "get-all");
    try {
      const res = await api.getProducts(bypassCache);
      setLastResponse(res);
      if (Array.isArray(res.data)) {
        setProducts(res.data);
        productsLoadedRef.current = true;
      }
      pushToast(
        res.trace.cacheStatus === "HIT" ? "success" : "info",
        `GET /products → ${res.trace.cacheStatus}`,
        `${formatMs(res.trace.totalLatencyMs)} · dbQueried=${String(res.trace.dbQueried)}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "GET /products failed",
        err instanceof Error ? err.message : "Request failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleGetOne = async (id: number, bypassCache: boolean) => {
    setBusyAction(`get-${id}`);
    try {
      const res = await api.getProduct(id, bypassCache);
      setLastResponse(res);
      const st = res.trace.cacheStatus;
      const tone: ToastTone =
        st === "HIT"
          ? "success"
          : st === "NULL_HIT"
            ? "info"
            : st === "BYPASSED"
              ? "warning"
              : res.httpStatus === 404
                ? "warning"
                : "info";
      pushToast(
        tone,
        `GET /products/${id} → ${st}${res.httpStatus === 404 ? " (404)" : ""}`,
        `${formatMs(res.trace.totalLatencyMs)} · Redis ${formatMs(res.trace.redisLatencyMs)} · DB ${formatMs(res.trace.dbLatencyMs)}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        `GET /products/${id} failed`,
        err instanceof Error ? err.message : "Request failed"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateProduct = async (input: CreateProductInput) => {
    setModalSaving(true);
    try {
      const res = await api.createProduct(input);
      setLastResponse(res);
      if (res.data) {
        setProducts((prev) => [res.data!, ...prev]);
      }
      setModalMode(null);
      setEditingProduct(null);
      pushToast(
        "success",
        `POST /products → ${res.trace.cacheStatus}`,
        `Created #${res.data?.id ?? ""} in ${formatMs(res.trace.totalLatencyMs)}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Create product failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setModalSaving(false);
    }
  };

  const handleUpdateProduct = async (id: number, input: UpdateProductInput) => {
    setModalSaving(true);
    try {
      const res = await api.updateProduct(id, input);
      setLastResponse(res);
      if (res.data) {
        setProducts((prev) => prev.map((p) => (p.id === id ? res.data! : p)));
      }
      setModalMode(null);
      setEditingProduct(null);
      pushToast(
        "info",
        `PUT /products/${id} → ${res.trace.cacheStatus}`,
        `${formatMs(res.trace.totalLatencyMs)} · ${res.trace.strategy}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Update product failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setModalSaving(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyAction(`del-${product.id}`);
    try {
      const res = await api.deleteProduct(product.id);
      setLastResponse(res);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      pushToast(
        "warning",
        `DELETE /products/${product.id} → ${res.trace.cacheStatus}`,
        `Removed "${product.name}" in ${formatMs(res.trace.totalLatencyMs)}`
      );
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "Delete failed",
        err instanceof Error ? err.message : "Backend error"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSetKeyTtl = async (key: string, ttlSeconds: number) => {
    try {
      await api.updateKeyTtl(key, ttlSeconds);
      setInitialTtls((prev) => {
        const m = new Map(prev);
        m.set(key, ttlSeconds);
        return m;
      });
      setTtlOverrides((prev) => {
        const m = new Map(prev);
        m.set(key, ttlSeconds);
        return m;
      });
      pushToast("success", `EXPIRE ${key} ${ttlSeconds}s`);
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "EXPIRE failed",
        err instanceof Error ? err.message : "Backend error"
      );
    }
  };

  const handleDeleteKey = async (key: string) => {
    try {
      await api.deleteKey(key);
      pushToast("warning", `DEL ${key}`);
      await refreshTelemetry(false);
    } catch (err) {
      pushToast(
        "error",
        "DEL failed",
        err instanceof Error ? err.message : "Backend error"
      );
    }
  };

  const handleRunStampede = async (
    productId: number,
    concurrency: number
  ): Promise<StampedeExperimentResult | null> => {
    try {
      const res = await api.runStampede(productId, concurrency);
      pushToast(
        res.dbQueriesExecuted > 1 ? "warning" : "success",
        `Stampede complete (${concurrency} reqs)`,
        `${res.dbQueriesExecuted} DB queries · ${res.coalescedRequests} coalesced`
      );
      await refreshTelemetry(false);
      return res;
    } catch (err) {
      pushToast(
        "error",
        "Stampede experiment failed",
        err instanceof Error ? err.message : "Backend error"
      );
      return null;
    }
  };

  const handleRunPenetration = async (
    missingId: number,
    requests: number
  ): Promise<PenetrationExperimentResult | null> => {
    try {
      const res = await api.runPenetration(missingId, requests);
      pushToast(
        res.dbQueriesExecuted > 1 ? "warning" : "success",
        `Penetration complete (ID ${missingId})`,
        `${res.dbQueriesExecuted} DB queries · ${res.nullCacheHits} NULL hits`
      );
      await refreshTelemetry(false);
      return res;
    } catch (err) {
      pushToast(
        "error",
        "Penetration experiment failed",
        err instanceof Error ? err.message : "Backend error"
      );
      return null;
    }
  };

  const handleRunBenchmark = async (
    productId: number,
    iterations: number
  ): Promise<BenchmarkExperimentResult | null> => {
    try {
      const res = await api.runBenchmark(productId, iterations);
      pushToast(
        "success",
        `Benchmark complete: ${res.speedupFactor.toFixed(1)}x faster`,
        `DB ${formatMs(res.dbAvgMs)} vs Cache ${formatMs(res.cacheAvgMs)}`
      );
      await refreshTelemetry(false);
      return res;
    } catch (err) {
      pushToast(
        "error",
        "Benchmark failed",
        err instanceof Error ? err.message : "Backend error"
      );
      return null;
    }
  };

  const commands = useMemo<CommandItem[]>(() => {
    const tabCommands: CommandItem[] = [
      {
        id: "tab-playground",
        group: "Navigate",
        title: "Playground",
        subtitle: "Controls, presets, architecture & product catalog",
        keywords: ["playground", "controls", "home", "catalog", "strategy"],
        icon: LayoutDashboard,
        shortcut: "1",
        active: activeTab === "playground",
        onSelect: () => setActiveTab("playground"),
      },
      {
        id: "tab-inspector",
        group: "Navigate",
        title: "Redis Inspector",
        subtitle: "Inspect live keys, TTL bars & command console",
        keywords: ["redis", "inspector", "keys", "ttl", "console"],
        icon: KeyRound,
        shortcut: "2",
        active: activeTab === "inspector",
        onSelect: () => setActiveTab("inspector"),
      },
      {
        id: "tab-experiments",
        group: "Navigate",
        title: "Failure & Benchmark Labs",
        subtitle: "Stampede, penetration & latency benchmark simulators",
        keywords: ["experiments", "failure", "benchmark", "stampede", "penetration"],
        icon: FlaskConical,
        shortcut: "3",
        active: activeTab === "experiments",
        onSelect: () => setActiveTab("experiments"),
      },
      {
        id: "tab-learn",
        group: "Navigate",
        title: "Learn & Trivia",
        subtitle: "Guided lab steps & interactive caching quiz",
        keywords: ["learn", "trivia", "quiz", "guide", "docs"],
        icon: GraduationCap,
        shortcut: "4",
        active: activeTab === "learn",
        onSelect: () => setActiveTab("learn"),
      },
    ];

    const actionCommands: CommandItem[] = [
      {
        id: "action-toggle-cache",
        group: "Actions",
        title: config.cacheEnabled
          ? "Toggle Cache OFF (Bypass Mode)"
          : "Toggle Cache ON",
        subtitle: config.cacheEnabled
          ? "Currently enabled — switch requests to bypass Redis"
          : "Currently disabled — re-enable Redis caching",
        keywords: ["toggle", "cache", "enable", "disable", "bypass", "on", "off"],
        icon: Power,
        disabled: !apiOnline || busyAction === "toggle-cache",
        disabledLabel: !apiOnline ? "Offline" : undefined,
        onSelect: () => {
          void handleToggleCache();
        },
      },
      {
        id: "action-warm-cache",
        group: "Actions",
        title: "Warm Cache",
        subtitle: "Preload product records into Redis",
        keywords: ["warm", "preload", "populate", "redis"],
        icon: Flame,
        disabled: !apiOnline || busyAction === "warm",
        disabledLabel: !apiOnline ? "Offline" : undefined,
        onSelect: () => {
          void handleWarmCache();
        },
      },
      {
        id: "action-flush-cache",
        group: "Actions",
        title: "Flush Cache",
        subtitle: "Delete all cached keys from Redis",
        keywords: ["flush", "clear", "delete", "purge", "redis"],
        icon: Trash2,
        disabled: !apiOnline || busyAction === "flush",
        disabledLabel: !apiOnline ? "Offline" : undefined,
        onSelect: () => {
          void handleFlushCache();
        },
      },
      {
        id: "action-reset-metrics",
        group: "Actions",
        title: "Reset Metrics",
        subtitle: "Zero out hit/miss counters and latency series",
        keywords: ["reset", "metrics", "stats", "telemetry", "clear"],
        icon: RotateCcw,
        disabled: !apiOnline || busyAction === "reset",
        disabledLabel: !apiOnline ? "Offline" : undefined,
        onSelect: () => {
          void handleResetMetrics();
        },
      },
      {
        id: "action-export-json",
        group: "Actions",
        title: "Export Telemetry JSON",
        subtitle: "Download snapshot of metrics, config, keys & timestamp",
        keywords: ["export", "download", "json", "snapshot", "telemetry", "report"],
        icon: Download,
        onSelect: handleExportJson,
      },
      {
        id: "action-copy-markdown",
        group: "Actions",
        title: "Copy Markdown Report",
        subtitle: "Copy formatted telemetry summary to clipboard",
        keywords: ["copy", "markdown", "report", "summary", "clipboard", "export"],
        icon: FileText,
        onSelect: () => {
          void handleCopyMarkdown();
        },
      },
      {
        id: "action-open-redisinsight",
        group: "Actions",
        title: "Open RedisInsight",
        subtitle: REDIS_INSIGHT_URL,
        keywords: ["redisinsight", "redis", "gui", "external", "5540", "open"],
        icon: ExternalLink,
        externalUrl: REDIS_INSIGHT_URL,
        onSelect: () => {
          window.open(REDIS_INSIGHT_URL, "_blank", "noopener,noreferrer");
        },
      },
    ];

    const presetCommands: CommandItem[] = SCENARIO_PRESETS.map((preset) => ({
      id: `preset-${preset.id}`,
      group: "Scenario Presets",
      title: preset.name,
      subtitle: preset.tags.join(" · "),
      keywords: ["preset", "scenario", ...preset.tags, preset.description],
      icon: PRESET_ICONS[preset.id] ?? Shield,
      active: isPresetActive(config, preset),
      disabled: !apiOnline || configSaving,
      disabledLabel: !apiOnline ? "Offline" : undefined,
      onSelect: () => {
        void handleUpdateConfig(preset.config, `Preset → ${preset.name}`);
      },
    }));

    return [...tabCommands, ...actionCommands, ...presetCommands];
  }, [
    activeTab,
    apiOnline,
    busyAction,
    config,
    configSaving,
    handleCopyMarkdown,
    handleExportJson,
    handleFlushCache,
    handleResetMetrics,
    handleToggleCache,
    handleUpdateConfig,
    handleWarmCache,
  ]);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-200 flex flex-col">
      <Header
        health={health}
        apiOnline={apiOnline}
        cacheEnabled={config.cacheEnabled}
        busyAction={busyAction}
        pollIntervalMs={pollIntervalMs}
        onPollIntervalChange={handlePollIntervalChange}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onExportJson={handleExportJson}
        onCopyMarkdown={() => {
          void handleCopyMarkdown();
        }}
        onToggleCache={handleToggleCache}
        onWarmCache={handleWarmCache}
        onFlushCache={handleFlushCache}
        onResetMetrics={handleResetMetrics}
        onRetryConnection={() => refreshTelemetry(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 space-y-5">
        <KpiStrip
          config={config}
          metrics={metrics}
          keyCount={keys.length}
        />

        {/* Navigation Tabs */}
        <nav
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-1.5"
          aria-label="Dashboard sections"
        >
          {TABS.map(({ id, label, Icon }, idx) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? "bg-sky-500/15 text-sky-200 border border-sky-500/35 shadow-sm"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? "text-sky-400" : "text-slate-500"
                  }`}
                />
                <span>{label}</span>
                {id === "inspector" && keys.length > 0 ? (
                  <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 font-mono text-[10px] text-emerald-300 tabular-nums">
                    {keys.length}
                  </span>
                ) : null}
                <kbd
                  className={`hidden sm:inline rounded border px-1 py-0.2 font-mono text-[9px] ${
                    active
                      ? "border-sky-500/30 bg-sky-500/10 text-sky-300/80"
                      : "border-slate-700/70 bg-slate-950/60 text-slate-500"
                  }`}
                >
                  {idx + 1}
                </kbd>
              </button>
            );
          })}
        </nav>

        {/* Active Tab Content */}
        <div className="animate-fade-in">
          {activeTab === "playground" ? (
            <PlaygroundTab
              config={config}
              configSaving={configSaving}
              products={products}
              keysMap={keysMap}
              keyTtlOverride={ttlOverrides}
              lastResponse={lastResponse}
              apiOnline={apiOnline}
              busyAction={busyAction}
              onUpdateConfig={handleUpdateConfig}
              onGetAll={handleGetAll}
              onGetOne={handleGetOne}
              onDeleteOne={handleDeleteProduct}
              onOpenCreate={() => {
                setEditingProduct(null);
                setModalMode("create");
              }}
              onOpenEdit={(p) => {
                setEditingProduct(p);
                setModalMode("edit");
              }}
            />
          ) : null}

          {activeTab === "inspector" ? (
            <InspectorTab
              keys={keys}
              keyTtlOverride={ttlOverrides}
              keyInitialTtl={initialTtls}
              metrics={metrics}
              apiOnline={apiOnline}
              busyAction={busyAction}
              onRefresh={() => refreshTelemetry(false)}
              onWarmCache={handleWarmCache}
              onFlushCache={handleFlushCache}
              onSetKeyTtl={handleSetKeyTtl}
              onDeleteKey={handleDeleteKey}
            />
          ) : null}

          {activeTab === "experiments" ? (
            <ExperimentsTab
              config={config}
              products={products}
              apiOnline={apiOnline}
              configSaving={configSaving}
              onUpdateConfig={handleUpdateConfig}
              onRunStampede={handleRunStampede}
              onRunPenetration={handleRunPenetration}
              onRunBenchmark={handleRunBenchmark}
            />
          ) : null}

          {activeTab === "learn" ? (
            <LearnTab onNavigateTab={(t) => setActiveTab(t)} />
          ) : null}
        </div>
      </main>

      <footer className="border-t border-slate-800/60 py-3.5 text-center font-mono text-[10px] text-slate-600">
        System Design Lab · 01-Caching · Next.js 16 + React 19 + Tailwind CSS 4 · Live Redis & PostgreSQL Telemetry
      </footer>

      {modalMode ? (
        <ProductModal
          mode={modalMode}
          product={editingProduct}
          activeStrategy={config.strategy}
          saving={modalSaving}
          onClose={() => {
            setModalMode(null);
            setEditingProduct(null);
          }}
          onCreate={handleCreateProduct}
          onUpdate={handleUpdateProduct}
        />
      ) : null}

      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
