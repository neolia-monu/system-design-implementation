"use client";

import { useState } from "react";
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  Server,
  Terminal,
  Wifi,
  WifiOff,
  Loader2,
} from "lucide-react";
import type { TopicMeta } from "@/types/portal";

type ProbeStatus = "idle" | "checking" | "online" | "offline";

interface LocalBackendConnectorProps {
  topic: TopicMeta;
}

export function LocalBackendConnector({ topic }: LocalBackendConnectorProps) {
  const [status, setStatus] = useState<ProbeStatus>("idle");
  const [detail, setDetail] = useState<string>(
    "No auto-polling active. Click to probe your local Spring Boot lab."
  );
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const healthUrl = `http://localhost:${topic.apiPort}/api/v1/health`;
  const standaloneUiUrl = `http://localhost:${topic.uiPort}`;

  const checkHealth = async () => {
    setStatus("checking");
    setDetail(`Probing ${healthUrl} ...`);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3000);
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
        setDetail(`HTTP ${res.status} OK in ${elapsed}ms · Local backend is live and reachable.`);
      } else {
        setStatus("offline");
        setDetail(`Responded with HTTP ${res.status} in ${elapsed}ms.`);
      }
    } catch {
      setStatus("offline");
      setDetail(
        `Unreachable at ${healthUrl}. Start the lab locally (or allow localhost CORS) and retry.`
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

  const commands = [
    {
      id: "infra",
      label: "1. Start Infra",
      cmd: `cd topics/${topic.id} && docker-compose up -d`,
    },
    {
      id: "api",
      label: "2. Run Backend",
      cmd: `cd topics/${topic.id}/backend && mvn spring-boot:run`,
    },
    {
      id: "ui",
      label: "3. Standalone UI",
      cmd: `cd topics/${topic.id}/frontend && pnpm dev`,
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
            <WifiOff className="h-3 w-3" /> OFFLINE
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-400">
            <Activity className="h-3 w-3" /> CLOUD SIMULATOR MODE
          </span>
        );
    }
  })();

  return (
    <section className="studio-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-[#060911] text-sky-400">
            <Server className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Local Backend Connector
              </h3>
              {badge}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {detail}{" "}
              <span className="font-mono text-slate-500">({topic.infraPorts})</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={checkHealth}
            disabled={status === "checking"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-60"
          >
            {status === "checking" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Activity className="h-3.5 w-3.5" />
            )}
            Check Local Backend
          </button>
          <a
            href={standaloneUiUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#060911] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-white"
          >
            Standalone UI :{topic.uiPort}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="mt-4 grid gap-2 md:grid-cols-3">
        {commands.map((item) => (
          <div
            key={item.id}
            className="group flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#060911] px-3 py-2"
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
              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-100 shrink-0"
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
    </section>
  );
}
