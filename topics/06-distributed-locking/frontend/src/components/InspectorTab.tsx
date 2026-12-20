"use client";

import {
  Database,
  History,
  Server,
  Terminal,
  WifiOff,
} from "lucide-react";
import type { LockStateResponse, MetricsResponse } from "@/lib/types";

interface InspectorTabProps {
  lockState: LockStateResponse | null;
  metrics: MetricsResponse | null;
}

export function InspectorTab({ lockState, metrics }: InspectorTabProps) {
  const nodes = lockState?.nodes ?? [];
  const resources = lockState?.resources ?? [];
  const history = lockState?.writeHistory ?? [];
  const events = metrics?.recentEvents ?? [];

  // Build unique lock keys across all 3 Redis nodes for matrix view
  const allLockKeys = Array.from(
    new Set(nodes.flatMap((n) => n.locks.map((l) => l.key)))
  ).sort();

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Per-Node Redis Key/TTL Matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Server className="h-3.5 w-3.5 text-emerald-400" />
              Redis Lock Key / TTL Matrix (redis-1..3)
            </h3>
            <p className="text-[11px] text-slate-500">
              Live snapshot of <span className="font-mono">lock:*</span> keys
              and remaining PTTL across every quorum node
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400 tabular-nums">
            <span>
              Active keys:{" "}
              <strong className="text-slate-100">
                {lockState?.activeLockKeyCount ?? 0}
              </strong>
            </span>
            <span>
              Next token:{" "}
              <strong className="text-sky-300">
                #{lockState?.nextFencingToken ?? 1}
              </strong>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
          <table className="w-full min-w-[640px] border-collapse text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] text-slate-400">
                <th className="px-3 py-2.5 font-medium">Redis Key</th>
                {[1, 2, 3].map((idx) => {
                  const n = nodes.find((item) => item.index === idx);
                  return (
                    <th key={idx} className="px-3 py-2.5 font-medium">
                      <div className="flex items-center gap-1.5">
                        {n?.partitioned ? (
                          <WifiOff className="h-3 w-3 text-amber-400" />
                        ) : (
                          <span
                            className={`h-2 w-2 rounded-full ${
                              n?.reachable ? "bg-emerald-400" : "bg-rose-400"
                            }`}
                          />
                        )}
                        <span>{n?.name ?? `redis-${idx}`}</span>
                        {n?.partitioned && (
                          <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-300">
                            PART
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {allLockKeys.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center font-sans text-xs text-slate-500"
                  >
                    No active lock keys currently held on any Redis node. Acquire
                    a lock in the Playground tab to watch live TTL countdowns.
                  </td>
                </tr>
              ) : (
                allLockKeys.map((key) => (
                  <tr key={key} className="hover:bg-slate-900/40">
                    <td className="px-3 py-2.5 font-semibold text-sky-300">
                      {key}
                    </td>
                    {[1, 2, 3].map((idx) => {
                      const n = nodes.find((item) => item.index === idx);
                      const entry = n?.locks.find((l) => l.key === key);
                      if (n?.partitioned) {
                        return (
                          <td key={idx} className="px-3 py-2.5 text-amber-400/90">
                            PARTITIONED
                          </td>
                        );
                      }
                      if (!n?.reachable) {
                        return (
                          <td key={idx} className="px-3 py-2.5 text-rose-400/90">
                            UNREACHABLE
                          </td>
                        );
                      }
                      if (!entry) {
                        return (
                          <td key={idx} className="px-3 py-2.5 text-slate-600">
                            — (absent)
                          </td>
                        );
                      }
                      return (
                        <td key={idx} className="px-3 py-2.5">
                          <div className="text-emerald-300">{entry.value}</div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            PTTL: {entry.pttlMs} ms
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PostgreSQL protected_resources + Write Audit History */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* protected_resources */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 xl:col-span-5">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Database className="h-3.5 w-3.5 text-sky-400" />
            PostgreSQL · protected_resources
          </h3>
          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
            <table className="w-full border-collapse text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 text-slate-400">
                  <th className="px-3 py-2 font-medium">resource_key</th>
                  <th className="px-3 py-2 font-medium">value</th>
                  <th className="px-3 py-2 font-medium">owner</th>
                  <th className="px-3 py-2 text-right font-medium">token</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {resources.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-6 text-center font-sans text-xs text-slate-500"
                    >
                      No committed resource rows yet.
                    </td>
                  </tr>
                ) : (
                  resources.map((res) => (
                    <tr key={res.resourceKey} className="hover:bg-slate-900/40">
                      <td className="px-3 py-2 text-sky-300">
                        {res.resourceKey}
                      </td>
                      <td className="max-w-[140px] truncate px-3 py-2 text-slate-200">
                        {res.value}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {res.lastOwner}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-300 tabular-nums">
                        #{res.lastFencingToken}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Write Audit History */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <History className="h-3.5 w-3.5 text-violet-400" />
              Write Audit History (Fencing Token Progression)
            </h3>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums">
              {history.length} row{history.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="max-h-[340px] overflow-auto rounded-lg border border-slate-800 bg-[#090d16]">
            <table className="w-full min-w-[540px] border-collapse text-left font-mono text-[11px]">
              <thead className="sticky top-0 bg-slate-900 text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="px-3 py-2 font-medium">Resource</th>
                  <th className="px-3 py-2 font-medium">Owner</th>
                  <th className="px-3 py-2 font-medium">Token</th>
                  <th className="px-3 py-2 font-medium">Fence</th>
                  <th className="px-3 py-2 font-medium">Outcome</th>
                  <th className="px-3 py-2 font-medium">Attempted Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {history.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-6 text-center font-sans text-xs text-slate-500"
                    >
                      No write attempts recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => {
                    const isStaleAccepted =
                      h.accepted && h.fencingToken < h.previousToken;
                    return (
                      <tr key={h.id} className="hover:bg-slate-900/40">
                        <td className="px-3 py-2 text-slate-300">
                          {h.resourceKey}
                        </td>
                        <td className="px-3 py-2 text-slate-200">{h.owner}</td>
                        <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                          <span className="text-slate-500">
                            {h.previousToken} →{" "}
                          </span>
                          <span
                            className={
                              isStaleAccepted || !h.accepted
                                ? "font-semibold text-rose-300"
                                : "font-semibold text-sky-300"
                            }
                          >
                            {h.fencingToken}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] ${
                              h.fencingEnabled
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {h.fencingEnabled ? "ON" : "OFF"}
                          </span>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {h.accepted ? (
                            isStaleAccepted ? (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-rose-300">
                                CORRUPTED
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300">
                                ACCEPTED
                              </span>
                            )
                          ) : (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-300">
                              BLOCKED 409
                            </span>
                          )}
                        </td>
                        <td
                          className="max-w-[170px] truncate px-3 py-2 text-slate-400"
                          title={h.reason}
                        >
                          {h.attemptedValue}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Live Event Console */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            Live Event Console
          </h3>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            {events.length} event{events.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="max-h-[280px] space-y-1.5 overflow-y-auto rounded-lg border border-slate-800 bg-[#090d16] p-3 font-mono text-[11px]">
          {events.length === 0 ? (
            <div className="py-4 text-center font-sans text-xs text-slate-500">
              Events appear here as locks, partitions, writes, and labs execute.
            </div>
          ) : (
            events.map((ev, i) => {
              const badgeColor =
                ev.status === "OK"
                  ? "text-emerald-400"
                  : ev.status === "WARN" || ev.status === "BLOCKED"
                    ? "text-amber-400"
                    : "text-rose-400";
              return (
                <div
                  key={`${ev.timestamp}-${i}`}
                  className="flex flex-wrap items-baseline gap-2 border-b border-slate-900 pb-1.5 last:border-b-0"
                >
                  <span className="text-slate-600 tabular-nums">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-300">
                    {ev.category}
                  </span>
                  <span className={`font-semibold ${badgeColor}`}>
                    [{ev.status}]
                  </span>
                  <span className="text-slate-200">{ev.summary}</span>
                  <span className="text-slate-500">— {ev.detail}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
