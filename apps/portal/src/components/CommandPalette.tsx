"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Brain,
  Command,
  CornerDownLeft,
  Download,
  ExternalLink,
  FlaskConical,
  LayoutGrid,
  RotateCcw,
  Search,
  Table2,
  Type,
  X,
  Zap,
} from "lucide-react";
import { ACCENT_STYLES, TOPICS } from "@/data/topics";
import { LEARNING_RESOURCES } from "@/data/resources";
import type { ScenarioId, TextScale, TopicId, ViewId } from "@/types/portal";

interface CommandItem {
  id: string;
  group:
    | "Navigation"
    | "Lab Simulators"
    | "Failure Scenarios"
    | "Featured Readings & Videos"
    | "Text Size"
    | "Actions";
  title: string;
  subtitle: string;
  keywords: string;
  accent?: string;
  icon:
    | "overview"
    | "matrix"
    | "library"
    | "quiz"
    | "lab"
    | "scenario"
    | "resource"
    | "textsize"
    | "export"
    | "reset";
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: ViewId) => void;
  onLaunchScenario: (topicId: TopicId, scenario: ScenarioId) => void;
  onSetTextScale: (scale: TextScale) => void;
  onExportProgress: () => void;
  onResetProgress: () => void;
}

function fuzzyScore(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const target = text.toLowerCase();
  if (target.includes(q)) return 100 - target.indexOf(q);
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  for (let i = 0; i < target.length && qi < q.length; i++) {
    if (target[i] === q[qi]) {
      qi++;
      consecutive++;
      score += 2 + consecutive;
    } else {
      consecutive = 0;
    }
  }
  return qi === q.length ? score : 0;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onLaunchScenario,
  onSetTextScale,
  onExportProgress,
  onResetProgress,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      {
        id: "nav-overview",
        group: "Navigation",
        title: "Overview Dashboard",
        subtitle: "Hero, mastery progress, quick jump cards & featured resources",
        keywords: "home landing overview dashboard start",
        icon: "overview",
        run: () => onNavigate("overview"),
      },
      {
        id: "nav-matrix",
        group: "Navigation",
        title: "Architecture Comparison Matrix",
        subtitle: "Sortable 7-topic comparison of algorithms, consistency, infra & ports",
        keywords: "matrix table compare architecture ports spring",
        icon: "matrix",
        run: () => onNavigate("matrix"),
      },
      {
        id: "nav-library",
        group: "Navigation",
        title: "Study Library (Readings & Videos)",
        subtitle: "Browse, bookmark, and track curated papers, videos, blogs & books",
        keywords: "library study readings videos papers books bookmarks ddia mit kleppmann",
        accent: "text-sky-400",
        icon: "library",
        run: () => onNavigate("library"),
      },
      {
        id: "nav-quiz",
        group: "Navigation",
        title: "System Design Quiz Arena",
        subtitle: "21 technical questions across all 7 domains with explanations",
        keywords: "quiz test interview questions mastery arena",
        icon: "quiz",
        run: () => onNavigate("quiz"),
      },
    ];

    const labItems: CommandItem[] = TOPICS.map((t) => ({
      id: `lab-${t.id}`,
      group: "Lab Simulators",
      title: `${t.num} · ${t.title}`,
      subtitle: `${t.coreAlgorithms.slice(0, 3).join(", ")} · ${t.springTech}`,
      keywords: `${t.id} ${t.title} ${t.coreAlgorithms.join(" ")} ${t.backingInfra} ${t.springTech} ${t.failureModes.join(" ")}`,
      accent: ACCENT_STYLES[t.accent].text,
      icon: "lab",
      run: () => onNavigate(t.id),
    }));

    const scenarioItems: CommandItem[] = [
      {
        id: "sc-stampede",
        group: "Failure Scenarios",
        title: "Cache Stampede (Thundering Herd)",
        subtitle: "01-caching · Simulate 12 concurrent misses with/without mutex",
        keywords: "stampede thundering herd mutex redis caching 01",
        accent: "text-emerald-400",
        icon: "scenario",
        run: () => onLaunchScenario("01-caching", "stampede"),
      },
      {
        id: "sc-penetration",
        group: "Failure Scenarios",
        title: "Cache Penetration (Ghost Keys)",
        subtitle: "01-caching · Non-existent key flood with/without Null Caching",
        keywords: "penetration null cache bloom filter ghost keys 01",
        accent: "text-emerald-400",
        icon: "scenario",
        run: () => onLaunchScenario("01-caching", "penetration"),
      },
      {
        id: "sc-boundary",
        group: "Failure Scenarios",
        title: "2x Boundary Spike Attack",
        subtitle: "02-rate-limiting · Fixed Window vs Sliding Window Counter",
        keywords: "boundary spike 2x fixed window sliding rate limit 429 02",
        accent: "text-amber-400",
        icon: "scenario",
        run: () => onLaunchScenario("02-rate-limiting", "boundary-spike"),
      },
      {
        id: "sc-failover",
        group: "Failure Scenarios",
        title: "Node Failover & Circuit Breaker",
        subtitle: "03-load-balancing · Crash node-1 & observe Resilience4j routing",
        keywords: "failover crash circuit breaker resilience4j load balancing 03",
        accent: "text-sky-400",
        icon: "scenario",
        run: () => onLaunchScenario("03-load-balancing", "failover"),
      },
      {
        id: "sc-join",
        group: "Failure Scenarios",
        title: "Join shard-4 Key Migration",
        subtitle: "04-consistent-hashing · Ring migration % vs Modulo hash % N",
        keywords: "join shard-4 migration consistent hashing ring modulo 04",
        accent: "text-violet-400",
        icon: "scenario",
        run: () => onLaunchScenario("04-consistent-hashing", "join-shard4"),
      },
      {
        id: "sc-poison",
        group: "Failure Scenarios",
        title: "Poison Pill -> Retry -> DLQ",
        subtitle: "05-message-queues · Watch failed message route to Dead Letter Queue",
        keywords: "poison pill dlq retry rabbitmq queue backpressure 05",
        accent: "text-cyan-400",
        icon: "scenario",
        run: () => onLaunchScenario("05-message-queues", "poison-pill"),
      },
      {
        id: "sc-splitbrain",
        group: "Failure Scenarios",
        title: "Kleppmann GC-Pause Split-Brain",
        subtitle: "06-distributed-locking · Compare fencing OFF corruption vs ON 409",
        keywords: "gc pause split brain kleppmann redlock fencing token 409 06",
        accent: "text-rose-400",
        icon: "scenario",
        run: () => onLaunchScenario("06-distributed-locking", "gc-split-brain"),
      },
      {
        id: "sc-lag",
        group: "Failure Scenarios",
        title: "Replication Lag Stale-Read Demo",
        subtitle: "07-sharding · Async replica lag vs Read-Your-Writes guard",
        keywords: "replication lag stale read ryow sharding postgres 07",
        accent: "text-indigo-400",
        icon: "scenario",
        run: () => onLaunchScenario("07-sharding", "replication-lag"),
      },
    ];

    const resourceItems: CommandItem[] = LEARNING_RESOURCES.filter((r) => r.featured && r.url).map(
      (r) => ({
        id: `res-${r.id}`,
        group: "Featured Readings & Videos",
        title: r.title,
        subtitle: `${r.type} · ${r.author} · ${r.duration}`,
        keywords: `${r.title} ${r.author} ${r.type} ${r.topicId} ${r.summary}`,
        accent: "text-sky-400",
        icon: "resource",
        run: () => {
          if (r.url) window.open(r.url, "_blank", "noopener,noreferrer");
        },
      })
    );

    const textScaleItems: CommandItem[] = [
      {
        id: "ts-md",
        group: "Text Size",
        title: "Text Size: Standard (16px)",
        subtitle: "Default comfortable developer typography scale",
        keywords: "font text size standard medium default a 16px",
        icon: "textsize",
        run: () => onSetTextScale("md"),
      },
      {
        id: "ts-lg",
        group: "Text Size",
        title: "Text Size: Large (17.5px)",
        subtitle: "Roomier reading scale for long concept guides",
        keywords: "font text size large big zoom a+",
        icon: "textsize",
        run: () => onSetTextScale("lg"),
      },
      {
        id: "ts-xl",
        group: "Text Size",
        title: "Text Size: Extra Large (19px)",
        subtitle: "Maximum comfort scale for presentations & deep reading",
        keywords: "font text size xl extra large huge zoom a++",
        icon: "textsize",
        run: () => onSetTextScale("xl"),
      },
    ];

    const actionItems: CommandItem[] = [
      {
        id: "act-export",
        group: "Actions",
        title: "Export Mastery Progress JSON",
        subtitle: "Download your completed labs, resources, and quiz answers",
        keywords: "export download json backup progress",
        icon: "export",
        run: onExportProgress,
      },
      {
        id: "act-reset",
        group: "Actions",
        title: "Reset All Progress",
        subtitle: "Clear localStorage mastery, bookmarks & quiz score history",
        keywords: "reset clear delete wipe progress",
        icon: "reset",
        run: onResetProgress,
      },
    ];

    return [
      ...navItems,
      ...labItems,
      ...scenarioItems,
      ...resourceItems,
      ...textScaleItems,
      ...actionItems,
    ];
  }, [onNavigate, onLaunchScenario, onSetTextScale, onExportProgress, onResetProgress]);

  const filtered = useMemo(() => {
    if (!query.trim()) return items;
    return items
      .map((item) => ({
        item,
        score: fuzzyScore(query, `${item.title} ${item.subtitle} ${item.keywords} ${item.group}`),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 10);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  const grouped: { group: string; entries: { item: CommandItem; flatIndex: number }[] }[] = [];
  filtered.forEach((item, flatIndex) => {
    const existing = grouped.find((g) => g.group === item.group);
    if (existing) {
      existing.entries.push({ item, flatIndex });
    } else {
      grouped.push({ group: item.group, entries: [{ item, flatIndex }] });
    }
  });

  const renderIcon = (icon: CommandItem["icon"], accent?: string) => {
    const cls = `h-4 w-4 shrink-0 ${accent ?? "text-slate-300"}`;
    switch (icon) {
      case "overview":
        return <LayoutGrid className={cls} />;
      case "matrix":
        return <Table2 className={cls} />;
      case "library":
        return <BookMarked className={cls} />;
      case "quiz":
        return <Brain className={cls} />;
      case "lab":
        return <FlaskConical className={cls} />;
      case "scenario":
        return <Zap className={cls} />;
      case "resource":
        return <ExternalLink className={cls} />;
      case "textsize":
        return <Type className={cls} />;
      case "export":
        return <Download className={cls} />;
      case "reset":
        return <RotateCcw className="h-4 w-4 shrink-0 text-rose-400" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1322] shadow-2xl shadow-black/70 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-800/80 px-4 py-4">
          <Search className="h-5 w-5 shrink-0 text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to lab, concept guide, paper, video, or text size..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div ref={listRef} className="max-h-[58vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No matches for <span className="font-mono text-slate-200">&ldquo;{query}&rdquo;</span>
            </div>
          ) : (
            grouped.map((g) => (
              <div key={g.group} className="mb-2 last:mb-0">
                <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {g.group}
                </div>
                {g.entries.map(({ item, flatIndex }) => {
                  const isActive = flatIndex === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-idx={flatIndex}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? "bg-sky-500/15 text-white ring-1 ring-sky-500/35"
                          : "text-slate-200 hover:bg-slate-800/60"
                      }`}
                    >
                      {renderIcon(item.icon, item.accent)}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{item.title}</div>
                        <div className="truncate text-xs text-slate-400">{item.subtitle}</div>
                      </div>
                      {isActive && <CornerDownLeft className="h-4 w-4 shrink-0 text-sky-400" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-[#060911]/85 px-4 py-2.5 text-xs text-slate-400">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <ArrowUp className="h-3.5 w-3.5" />
              <ArrowDown className="h-3.5 w-3.5" /> navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3.5 w-3.5" /> run
            </span>
            <span className="inline-flex items-center gap-1 font-mono">ESC close</span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-slate-300">
            <Command className="h-3.5 w-3.5" /> K
          </span>
        </div>
      </div>
    </div>
  );
}
