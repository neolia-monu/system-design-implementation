"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CornerDownLeft,
  Search,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type CommandGroup = "Navigate" | "Actions" | "Scenario Presets";

export interface CommandItem {
  id: string;
  group: CommandGroup;
  title: string;
  subtitle?: string;
  keywords?: string[];
  icon: LucideIcon;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
  externalUrl?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: CommandItem[];
  onClose: () => void;
}

const GROUP_ORDER: CommandGroup[] = [
  "Navigate",
  "Actions",
  "Scenario Presets",
];

/**
 * Simple case-insensitive fuzzy scorer.
 * Prefers exact/prefix/substring matches, falls back to ordered subsequence matching.
 * Returns null if the query does not match.
 */
function fuzzyScore(query: string, target: string): number | null {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const t = target.toLowerCase();

  if (t === q) return 1000;
  if (t.startsWith(q)) return 800 - t.length * 0.1;

  const idx = t.indexOf(q);
  if (idx !== -1) {
    const boundaryBonus =
      idx === 0 || /[\s\-_:/·]/.test(t[idx - 1] ?? "") ? 120 : 0;
    return 500 + boundaryBonus - idx * 0.5 - t.length * 0.05;
  }

  // Ordered subsequence matching with consecutive-char bonus
  let qi = 0;
  let score = 100;
  let lastMatch = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += lastMatch === ti - 1 ? 15 : 4;
      if (ti === 0 || /[\s\-_:/·]/.test(t[ti - 1] ?? "")) {
        score += 10;
      }
      lastMatch = ti;
      qi++;
    }
  }

  return qi === q.length ? score - t.length * 0.05 : null;
}

function matchCommand(query: string, cmd: CommandItem): number | null {
  if (!query.trim()) return 0;
  const titleScore = fuzzyScore(query, cmd.title);
  const subScore = cmd.subtitle ? fuzzyScore(query, cmd.subtitle) : null;
  const groupScore = fuzzyScore(query, cmd.group);
  const kwScores = (cmd.keywords ?? []).map((kw) => fuzzyScore(query, kw));

  const candidates = [titleScore, subScore, groupScore, ...kwScores].filter(
    (s): s is number => s !== null
  );
  if (candidates.length === 0) return null;

  // Slightly weight title matches higher than keyword/subtitle matches
  const weighted = [
    titleScore !== null ? titleScore + 150 : null,
    subScore !== null ? subScore : null,
    groupScore !== null ? groupScore - 40 : null,
    ...kwScores.map((s) => (s !== null ? s + 40 : null)),
  ].filter((s): s is number => s !== null);

  return Math.max(...weighted);
}

export function CommandPalette({
  open,
  commands,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Reset state and focus input whenever the palette opens
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const filtered = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return commands;
    return commands
      .map((cmd, order) => ({
        cmd,
        score: matchCommand(trimmed, cmd),
        order,
      }))
      .filter((x): x is { cmd: CommandItem; score: number; order: number } => x.score !== null)
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .map((x) => x.cmd);
  }, [commands, query]);

  // Flat ordered list matching rendered visual groups
  const grouped = useMemo(() => {
    const isSearching = query.trim().length > 0;
    if (isSearching) {
      return filtered.length > 0
        ? [{ group: null as CommandGroup | null, items: filtered }]
        : [];
    }
    return GROUP_ORDER.map((group) => ({
      group: group as CommandGroup | null,
      items: filtered.filter((cmd) => cmd.group === group),
    })).filter((section) => section.items.length > 0);
  }, [filtered, query]);

  const flatItems = useMemo(
    () => grouped.flatMap((section) => section.items),
    [grouped]
  );

  const safeIndex =
    flatItems.length === 0 ? 0 : Math.min(selectedIndex, flatItems.length - 1);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keep selected row scrolled into view
  useEffect(() => {
    if (!open) return;
    const item = flatItems[safeIndex];
    if (!item) return;
    const el = itemRefs.current.get(item.id);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, flatItems, safeIndex]);

  const executeItem = (item: CommandItem) => {
    if (item.disabled) return;
    onClose();
    item.onSelect();
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (flatItems.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % flatItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex(
          (prev) => (prev - 1 + flatItems.length) % flatItems.length
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = flatItems[safeIndex];
        if (item && !item.disabled) {
          executeItem(item);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (!open) return null;

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1120] shadow-2xl shadow-black/60">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-slate-800/80 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-sky-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tab, run action, or apply scenario preset..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
            aria-label="Search commands"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-300 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              ESC
            </kbd>
          )}
        </div>

        {/* Results */}
        <div className="max-h-[380px] overflow-y-auto p-2">
          {flatItems.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-slate-400">
                No matching commands for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                Try searching for &ldquo;playground&rdquo;, &ldquo;flush&rdquo;,
                &ldquo;stampede&rdquo;, or &ldquo;export&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {grouped.map((section, sectionIdx) => (
                <div key={section.group ?? `results-${sectionIdx}`}>
                  {section.group ? (
                    <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {section.group}
                    </div>
                  ) : null}
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      runningIndex += 1;
                      const currentIdx = runningIndex;
                      const selected = currentIdx === safeIndex;
                      const Icon = item.icon;

                      return (
                        <button
                          key={item.id}
                          ref={(node) => {
                            if (node) {
                              itemRefs.current.set(item.id, node);
                            } else {
                              itemRefs.current.delete(item.id);
                            }
                          }}
                          type="button"
                          disabled={item.disabled}
                          onMouseEnter={() => setSelectedIndex(currentIdx)}
                          onClick={() => executeItem(item)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            item.disabled
                              ? "border-transparent opacity-45 cursor-not-allowed"
                              : selected
                                ? "border-sky-500/40 bg-sky-500/15 text-slate-100 cursor-pointer"
                                : "border-transparent text-slate-300 hover:bg-slate-800/60 cursor-pointer"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                                selected && !item.disabled
                                  ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                                  : "border-slate-800 bg-slate-900 text-slate-400"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-xs font-medium">
                                  {item.title}
                                </span>
                                {item.active ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.2 font-mono text-[9px] text-emerald-300">
                                    <Check className="h-2.5 w-2.5" />
                                    Active
                                  </span>
                                ) : null}
                                {item.disabled && item.disabledLabel ? (
                                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.2 font-mono text-[9px] text-amber-300">
                                    {item.disabledLabel}
                                  </span>
                                ) : null}
                              </div>
                              {item.subtitle ? (
                                <p className="truncate text-[10px] text-slate-500 font-mono">
                                  {item.subtitle}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.shortcut ? (
                              <kbd className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                                {item.shortcut}
                              </kbd>
                            ) : selected && !item.disabled ? (
                              <CornerDownLeft className="h-3.5 w-3.5 text-sky-400" />
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-950/60 px-4 py-2 font-mono text-[10px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-700/80 bg-slate-900 px-1 py-0.2 text-slate-400">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-700/80 bg-slate-900 px-1 py-0.2 text-slate-400">
                ↵
              </kbd>
              Select
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-700/80 bg-slate-900 px-1 py-0.2 text-slate-400">
                Esc
              </kbd>
              Close
            </span>
          </div>
          <span>{flatItems.length} command{flatItems.length === 1 ? "" : "s"}</span>
        </div>
      </div>
    </div>
  );
}
