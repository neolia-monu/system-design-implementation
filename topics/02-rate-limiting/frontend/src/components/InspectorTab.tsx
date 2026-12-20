"use client";

import { useState } from "react";
import { Check, Code2, Copy, Database, RefreshCw, Terminal } from "lucide-react";
import type { LuaScriptMetadata, MetricsResponse, RedisKeysResponse } from "@/lib/types";

interface InspectorTabProps {
  redisKeys: RedisKeysResponse | null;
  scripts: LuaScriptMetadata[];
  metrics: MetricsResponse | null;
  busy: boolean;
  onRefresh: () => void;
}

export function InspectorTab({ redisKeys, scripts, metrics, busy, onRefresh }: InspectorTabProps) {
  const [selectedScriptAlgo, setSelectedScriptAlgo] = useState<string>(
    scripts[0]?.algorithm ?? "TOKEN_BUCKET"
  );
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const activeScript =
    scripts.find((s) => s.algorithm === selectedScriptAlgo) ?? scripts[0] ?? null;

  const timeline = metrics?.timeline ?? [];
  const maxTotal = Math.max(
    1,
    ...timeline.map((b) => b.allowed + b.rejected + b.bypassed)
  );

  const copyText = async (value: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSha(tag);
      setTimeout(() => setCopiedSha(null), 1500);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  return (
    <div className="animate-fade-in space-y-5">
      {/* Live Redis keys table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-sky-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Live Redis Keyspace
            </h3>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              {redisKeys?.keyCount ?? 0} keys · {redisKeys?.usedMemoryHuman ?? "0B"}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-sky-500/50 hover:text-sky-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">Key</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">TTL</th>
                <th className="py-2 pr-3">Size</th>
                <th className="py-2">Preview</th>
              </tr>
            </thead>
            <tbody className="font-mono text-[11px]">
              {(redisKeys?.keys ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center font-sans text-xs text-slate-500">
                    No active <code className="text-slate-300">rl:*</code> or{" "}
                    <code className="text-slate-300">exp:*</code> keys in Redis.
                  </td>
                </tr>
              ) : (
                (redisKeys?.keys ?? []).map((k) => (
                  <tr key={k.key} className="border-b border-slate-800/60 hover:bg-slate-800/30">
                    <td className="py-2 pr-3 text-sky-300">{k.key}</td>
                    <td className="py-2 pr-3">
                      <span className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] uppercase text-emerald-300">
                        {k.type}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-300">
                      {k.ttlSeconds >= 0 ? `${k.ttlSeconds}s` : "none"}
                    </td>
                    <td className="py-2 pr-3 text-slate-400">{k.size}</td>
                    <td className="max-w-xs truncate py-2 text-slate-400" title={k.valuePreview}>
                      {k.valuePreview}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lua Script Drawer */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-violet-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Atomic Lua Scripts ({scripts.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {scripts.map((s) => (
              <button
                key={s.algorithm}
                type="button"
                onClick={() => setSelectedScriptAlgo(s.algorithm)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  activeScript?.algorithm === s.algorithm
                    ? "border-violet-500/50 bg-violet-500/15 text-violet-200"
                    : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                }`}
              >
                {s.displayName}
              </button>
            ))}
          </div>
        </div>

        {activeScript ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span className="text-slate-300">{activeScript.fileName}</span>
                <span className="text-emerald-400">{activeScript.redisDataType}</span>
                <span className="text-slate-400">
                  {activeScript.timeComplexity} / {activeScript.spaceComplexity}
                </span>
                <span className="text-sky-300">{activeScript.keyPattern}</span>
              </div>
              <button
                type="button"
                onClick={() => copyText(activeScript.source, activeScript.algorithm)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:border-sky-500/50"
              >
                {copiedSha === activeScript.algorithm ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy Lua
                  </>
                )}
              </button>
            </div>
            <div className="font-mono text-[10px] text-slate-500">
              SHA-1: <span className="text-slate-300">{activeScript.sha1}</span>
            </div>
            <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#060911] p-3 font-mono text-[11px] leading-relaxed text-sky-200">
              {activeScript.source}
            </pre>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500">
            Lua scripts load when the backend is online.
          </div>
        )}
      </div>

      {/* SVG Allowed vs Rejected Timeline + Command Console */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-200">
            Allowed vs Rejected Timeline
          </h3>
          {timeline.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
              Traffic buckets appear as requests arrive.
            </div>
          ) : (
            <svg viewBox="0 0 420 180" className="h-48 w-full" role="img" aria-label="Allowed vs rejected chart">
              <line x1="28" y1="146" x2="404" y2="146" stroke="#334155" strokeWidth="1" />
              {timeline.map((bucket, idx) => {
                const slotW = 376 / timeline.length;
                const barW = Math.max(4, slotW - 4);
                const x = 28 + idx * slotW + 2;
                const allowH = (bucket.allowed / maxTotal) * 124;
                const rejH = (bucket.rejected / maxTotal) * 124;
                const bypH = (bucket.bypassed / maxTotal) * 124;
                return (
                  <g key={bucket.label}>
                    <rect x={x} y={146 - allowH} width={barW} height={allowH} rx="2" fill="#10b981" />
                    <rect
                      x={x}
                      y={146 - allowH - rejH}
                      width={barW}
                      height={rejH}
                      rx="2"
                      fill="#f43f5e"
                    />
                    <rect
                      x={x}
                      y={146 - allowH - rejH - bypH}
                      width={barW}
                      height={bypH}
                      rx="2"
                      fill="#f59e0b"
                    />
                    {(idx === 0 || idx === timeline.length - 1 || idx % 5 === 0) && (
                      <text
                        x={x + barW / 2}
                        y="162"
                        textAnchor="middle"
                        fill="#64748b"
                        fontSize="8"
                        fontFamily="monospace"
                      >
                        {bucket.label.slice(3)}
                      </text>
                    )}
                  </g>
                );
              })}
              <rect x="28" y="6" width="8" height="8" rx="1.5" fill="#10b981" />
              <text x="40" y="13" fill="#94a3b8" fontSize="9" fontFamily="monospace">Allowed</text>
              <rect x="94" y="6" width="8" height="8" rx="1.5" fill="#f43f5e" />
              <text x="106" y="13" fill="#94a3b8" fontSize="9" fontFamily="monospace">Rejected</text>
              <rect x="164" y="6" width="8" height="8" rx="1.5" fill="#f59e0b" />
              <text x="176" y="13" fill="#94a3b8" fontSize="9" fontFamily="monospace">Bypassed</text>
            </svg>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Redis Command Console
            </h3>
          </div>
          <div className="max-h-48 space-y-1.5 overflow-auto rounded-lg border border-slate-800 bg-[#060911] p-2.5 font-mono text-[11px]">
            {(metrics?.commandLog ?? []).length === 0 ? (
              <div className="py-12 text-center text-slate-600">Waiting for Redis commands...</div>
            ) : (
              (metrics?.commandLog ?? []).map((entry) => (
                <div key={entry.seq} className="border-b border-slate-900 pb-1 last:border-b-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sky-300">{entry.command}</span>
                    <span className="shrink-0 text-slate-500">{entry.durationMs.toFixed(2)} ms</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="truncate text-slate-500">{entry.key}</span>
                    <span
                      className={
                        entry.result.includes("429") || entry.result.includes("CLOSED")
                          ? "text-rose-400"
                          : "text-emerald-400"
                      }
                    >
                      {entry.result}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
