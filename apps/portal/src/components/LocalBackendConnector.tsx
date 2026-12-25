"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderGit2,
  Loader2,
  Server,
  Terminal,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { TopicMeta } from "@/types/portal";

type ProbeStatus = "idle" | "checking" | "online" | "offline";
type ShellSyntax = "bash" | "powershell";

interface LocalBackendConnectorProps {
  topic: TopicMeta;
}

const GITHUB_REPO_URL = "https://github.com/neolia-monu/system-design-implementation";

export function LocalBackendConnector({ topic }: LocalBackendConnectorProps) {
  const [isLocalHost, setIsLocalHost] = useState(false);
  const [runtimeHost, setRuntimeHost] = useState<string>("");
  const [backendUrl, setBackendUrl] = useState<string>("");
  const [status, setStatus] = useState<ProbeStatus>("idle");
  const [detail, setDetail] = useState<string>(
    "Running in 100% client-side Cloud Simulator mode. Optionally connect a deployed HTTPS backend (or local API) below."
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shellSyntax, setShellSyntax] = useState<ShellSyntax>("bash");
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const storageKey = `sd-portal-backend-url:${topic.id}`;
  const githubLabUrl = `${GITHUB_REPO_URL}/tree/main/topics/${topic.id}`;

  // Detect local vs cloud runtime safely after mount (default false for SSR/production)
  useEffect(() => {
    const host = window.location.hostname;
    const local = host === "localhost" || host === "127.0.0.1";
    setIsLocalHost(local);
    setRuntimeHost(host);

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        setBackendUrl(saved);
      } else {
        setBackendUrl("");
      }
    } catch {
      // Ignore storage errors
    }
    setStatus("idle");
    setDetail(
      local
        ? `No auto-polling active. Enter a custom HTTPS/local backend URL (or leave blank to probe port ${topic.apiPort}).`
        : "Running in 100% client-side Cloud Simulator mode. Optionally connect a deployed HTTPS backend below."
    );
  }, [storageKey, topic.apiPort]);

  const handleBackendUrlChange = (value: string) => {
    setBackendUrl(value);
    try {
      if (value.trim()) {
        window.localStorage.setItem(storageKey, value.trim());
      } else {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const probeHealth = async () => {
    const trimmed = backendUrl.trim().replace(/\/+$/, "");
    const base = trimmed || (isLocalHost ? `http://${runtimeHost}:${topic.apiPort}` : "");

    if (!base) {
      setStatus("idle");
      setDetail(
        "Enter an HTTPS backend URL (e.g. https://your-api.example.com) to probe its /api/v1/health endpoint."
      );
      return;
    }

    const healthUrl = `${base}/api/v1/health`;
    setStatus("checking");
    setDetail(`Probing ${healthUrl} ...`);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    const start = performance.now();
    try {
      const res = await fetch(healthUrl, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
      });
      const elapsed = Math.round(performance.now() - start);
      if (res.ok) {
        setStatus("online");
        setDetail(`HTTP ${res.status} OK in ${elapsed}ms · Connected to ${base}.`);
      } else {
        setStatus("offline");
        setDetail(`Responded with HTTP ${res.status} in ${elapsed}ms from ${base}.`);
      }
    } catch {
      setStatus("offline");
      setDetail(
        `Unreachable at ${healthUrl}. Confirm the backend is running, uses HTTPS when accessed from Vercel, and allows CORS.`
      );
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const copyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(id);
      window.setTimeout(() => setCopiedCmd(null), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const sep = shellSyntax === "powershell" ? "; " : " && ";
  const commands = [
    {
      id: "infra",
      label: "1. Start Infra",
      cmd: `cd topics/${topic.id}${sep}docker-compose up -d`,
    },
    {
      id: "api",
      label: "2. Run Backend",
      cmd: `cd topics/${topic.id}/backend${sep}mvn spring-boot:run`,
    },
    {
      id: "ui",
      label: "3. Standalone UI",
      cmd: `cd topics/${topic.id}/frontend${sep}pnpm dev`,
    },
  ];

  const badge = (() => {
    switch (status) {
      case "online":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
            <Wifi className="h-3 w-3" /> CONNECTED
          </span>
        );
      case "offline":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-300">
            <WifiOff className="h-3 w-3" /> UNREACHABLE
          </span>
        );
      case "checking":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-sky-300">
            <Loader2 className="h-3 w-3 animate-spin" /> PROBING
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300">
            <Activity className="h-3 w-3 text-sky-400" /> CLOUD SIMULATOR MODE
          </span>
        );
    }
  })();

  return (
    <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-[#060911] text-sky-400">
            <Server className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Backend Connector & Lab Source
              </h3>
              {badge}
            </div>
            <p className="mt-1 text-xs text-slate-400">{detail}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={githubLabUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#060911] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/45 hover:text-sky-200"
          >
            <FolderGit2 className="h-3.5 w-3.5 text-sky-400" />
            Lab Source & Guide (GitHub)
            <ExternalLink className="h-3 w-3" />
          </a>

          {isLocalHost && runtimeHost && (
            <a
              href={`http://${runtimeHost}:${topic.uiPort}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              Local UI :{topic.uiPort}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Optional Custom Backend URL input */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex-1">
          <label htmlFor={`backend-url-${topic.id}`} className="sr-only">
            Custom Backend URL
          </label>
          <input
            id={`backend-url-${topic.id}`}
            type="url"
            value={backendUrl}
            onChange={(e) => handleBackendUrlChange(e.target.value)}
            placeholder={
              isLocalHost && runtimeHost
                ? `Optional custom URL (blank probes ${runtimeHost}:${topic.apiPort})`
                : "https://your-api.example.com"
            }
            className="w-full rounded-lg border border-slate-800 bg-[#060911] px-3 py-2 font-mono text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-sky-500/60"
          />
        </div>
        <button
          type="button"
          onClick={probeHealth}
          disabled={status === "checking"}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-60 shrink-0"
        >
          {status === "checking" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Activity className="h-3.5 w-3.5" />
          )}
          Probe Health
        </button>
      </div>

      {/* Collapsible Run Locally Drawer */}
      <div className="rounded-xl border border-slate-800/80 bg-[#060911]/80">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            className="inline-flex items-center gap-2 text-left text-xs font-semibold text-slate-200 hover:text-white"
          >
            {drawerOpen ? (
              <ChevronDown className="h-4 w-4 text-sky-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-500" />
            )}
            Run Full Docker + Spring Boot Stack Locally
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
              API :{topic.apiPort} · UI :{topic.uiPort} · {topic.infraPorts}
            </span>
            {drawerOpen && (
              <div className="inline-flex rounded-lg border border-slate-800 bg-[#0d1322] p-0.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setShellSyntax("bash")}
                  className={`rounded-md px-2 py-0.5 transition-colors ${
                    shellSyntax === "bash"
                      ? "bg-sky-500/20 text-sky-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Bash (&amp;&amp;)
                </button>
                <button
                  type="button"
                  onClick={() => setShellSyntax("powershell")}
                  className={`rounded-md px-2 py-0.5 transition-colors ${
                    shellSyntax === "powershell"
                      ? "bg-sky-500/20 text-sky-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  PowerShell (;)
                </button>
              </div>
            )}
          </div>
        </div>

        {drawerOpen && (
          <div className="grid gap-2 border-t border-slate-800/80 p-3 md:grid-cols-3">
            {commands.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#0d1322] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <Terminal className="h-2.5 w-2.5" />
                    {item.label}
                  </div>
                  <code className="mt-0.5 block truncate font-mono text-[11px] text-slate-300">
                    {item.cmd}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => copyCommand(item.id, item.cmd)}
                  className="rounded-md border border-slate-800 bg-[#060911] p-1.5 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 shrink-0"
                  aria-label={`Copy ${item.label} command`}
                  title="Copy command"
                >
                  {copiedCmd === item.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
