"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, CheckCircle2, ExternalLink, Search } from "lucide-react";
import { ACCENT_STYLES, TOPICS } from "@/data/topics";
import type { TopicId } from "@/types/portal";

type SortKey = "num" | "title" | "consistencyRank" | "apiPort" | "complexityScore";

interface ArchitectureMatrixProps {
  completedTopics: TopicId[];
  onOpenTopic: (topicId: TopicId) => void;
  compact?: boolean;
}

export function ArchitectureMatrix({
  completedTopics,
  onOpenTopic,
  compact = false,
}: ArchitectureMatrixProps) {
  const [filter, setFilter] = useState("");
  const [infraFilter, setInfraFilter] = useState<"ALL" | "Redis" | "Postgres" | "Nginx" | "RabbitMQ">("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("num");
  const [sortAsc, setSortAsc] = useState(true);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return TOPICS.filter((t) => {
      if (infraFilter !== "ALL" && !t.backingInfra.toLowerCase().includes(infraFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return `${t.num} ${t.title} ${t.bottleneckSolved} ${t.coreAlgorithms.join(" ")} ${t.consistencyModel} ${t.backingInfra} ${t.springTech} ${t.failureModes.join(" ")}`
        .toLowerCase()
        .includes(q);
    }).sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      switch (sortKey) {
        case "num":
          return a.num.localeCompare(b.num) * dir;
        case "title":
          return a.title.localeCompare(b.title) * dir;
        case "consistencyRank":
          return (a.consistencyRank - b.consistencyRank) * dir;
        case "apiPort":
          return (a.apiPort - b.apiPort) * dir;
        case "complexityScore":
          return (a.complexityScore - b.complexityScore) * dir;
      }
    });
  }, [filter, infraFilter, sortKey, sortAsc]);

  const sortHeader = (label: string, key: SortKey) => (
    <button
      type="button"
      onClick={() => toggleSort(key)}
      className="inline-flex items-center gap-1 whitespace-nowrap text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 transition-colors hover:text-sky-300"
    >
      {label}
      <ArrowUpDown className={`h-3 w-3 ${sortKey === key ? "text-sky-400" : "text-slate-600"}`} />
    </button>
  );

  return (
    <section className="studio-card rounded-2xl overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-800/80 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            7-Topic Architecture Comparison Matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Compare bottlenecks, core algorithms, consistency guarantees, Spring Cloud stack, ports, and failure modes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter matrix..."
              className="w-full rounded-lg border border-slate-800 bg-[#060911] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-sky-500/50"
            />
          </div>
          {(["ALL", "Redis", "Postgres", "Nginx", "RabbitMQ"] as const).map((infra) => (
            <button
              key={infra}
              type="button"
              onClick={() => setInfraFilter(infra)}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                infraFilter === infra
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-800 bg-[#060911] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {infra}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-[11px]">
          <thead className="border-b border-slate-800/80 bg-[#060911]/60">
            <tr>
              <th className="px-3 py-2.5">{sortHeader("Topic", "num")}</th>
              <th className="px-2.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Bottleneck Solved
              </th>
              <th className="px-2.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Core Algorithms
              </th>
              <th className="px-2.5 py-2.5">{sortHeader("Consistency", "consistencyRank")}</th>
              <th className="px-2.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Backing Infra
              </th>
              <th className="px-2.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Spring Tech
              </th>
              <th className="px-2.5 py-2.5">{sortHeader("Local Ports", "apiPort")}</th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Failure Modes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rows.map((topic) => {
              const accent = ACCENT_STYLES[topic.accent];
              const done = completedTopics.includes(topic.id);
              return (
                <tr
                  key={topic.id}
                  onClick={() => onOpenTopic(topic.id)}
                  className="cursor-pointer transition-colors hover:bg-slate-800/35"
                >
                  <td className="px-3 py-3 align-top">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${accent.badge}`}
                      >
                        {topic.num}
                      </span>
                      <span className="font-medium text-slate-100 whitespace-nowrap">
                        {topic.shortTitle}
                      </span>
                      {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    {!compact && (
                      <div className="mt-1 flex items-center gap-1 font-mono text-[10px] text-slate-500">
                        <span>{topic.id}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-3 align-top text-slate-300 max-w-[155px] leading-snug">
                    {topic.bottleneckSolved}
                  </td>
                  <td className="px-2.5 py-3 align-top max-w-[165px]">
                    <div className="flex flex-wrap gap-1">
                      {topic.coreAlgorithms.slice(0, 3).map((alg) => (
                        <span
                          key={alg}
                          className="rounded border border-slate-700/80 bg-slate-900/70 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300"
                        >
                          {alg}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-2.5 py-3 align-top max-w-[140px]">
                    <span className="inline-block rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[9.5px] font-medium leading-tight text-violet-300">
                      {topic.consistencyModel}
                    </span>
                  </td>
                  <td className="px-2.5 py-3 align-top text-slate-300 max-w-[125px] leading-snug">
                    {topic.backingInfra}
                  </td>
                  <td className="px-2.5 py-3 align-top font-mono text-[10px] text-sky-300/90 max-w-[130px] leading-snug">
                    {topic.springTech}
                  </td>
                  <td className="px-2.5 py-3 align-top font-mono text-[10.5px] tabular-nums whitespace-nowrap">
                    <span className="text-emerald-400">:{topic.apiPort}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-sky-400">:{topic.uiPort}</span>
                  </td>
                  <td className="px-3 py-3 align-top max-w-[155px]">
                    <div className="flex flex-wrap gap-1">
                      {topic.failureModes.slice(0, 2).map((mode) => (
                        <span
                          key={mode}
                          className="rounded border border-rose-500/25 bg-rose-500/10 px-1.5 py-0.5 text-[9.5px] text-rose-300"
                        >
                          {mode}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <div className="py-8 text-center text-xs text-slate-500">
          No labs match your current filter.
        </div>
      )}
    </section>
  );
}
