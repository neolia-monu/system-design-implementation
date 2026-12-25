"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  BookMarked,
  CheckCircle2,
  RotateCcw,
  Search,
} from "lucide-react";
import { LEARNING_RESOURCES } from "@/data/resources";
import { TOPICS, TOPIC_MAP } from "@/data/topics";
import { RESOURCE_TYPE_META, ResourceCard } from "@/components/ResourcesSection";
import type { ResourceDifficulty, ResourceType, TopicId } from "@/types/portal";

const TYPE_FILTERS: Array<"ALL" | ResourceType> = [
  "ALL",
  "VIDEO",
  "PAPER",
  "BLOG",
  "DOCS",
  "BOOK",
];

interface ResourcesViewProps {
  completedResources: string[];
  bookmarkedResources: string[];
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenTopic: (topicId: TopicId) => void;
}

export function ResourcesView({
  completedResources,
  bookmarkedResources,
  onToggleComplete,
  onToggleBookmark,
  onOpenTopic,
}: ResourcesViewProps) {
  const [query, setQuery] = useState("");
  const [topicFilter, setTopicFilter] = useState<"ALL" | TopicId>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ResourceType>("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<"ALL" | ResourceDifficulty>("ALL");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "REMAINING">("ALL");

  const completedSet = useMemo(() => new Set(completedResources), [completedResources]);
  const bookmarkedSet = useMemo(() => new Set(bookmarkedResources), [bookmarkedResources]);

  const totalCount = LEARNING_RESOURCES.length;
  const completedCount = LEARNING_RESOURCES.filter((r) => completedSet.has(r.id)).length;
  const bookmarkedCount = LEARNING_RESOURCES.filter((r) => bookmarkedSet.has(r.id)).length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const typeCounts = useMemo(() => {
    const counts: Record<ResourceType, number> = {
      VIDEO: 0,
      PAPER: 0,
      BLOG: 0,
      DOCS: 0,
      BOOK: 0,
    };
    for (const r of LEARNING_RESOURCES) {
      counts[r.type] += 1;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LEARNING_RESOURCES.filter((r) => {
      if (topicFilter !== "ALL" && r.topicId !== topicFilter) return false;
      if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
      if (difficultyFilter !== "ALL" && r.difficulty !== difficultyFilter) return false;
      if (onlyBookmarked && !bookmarkedSet.has(r.id)) return false;
      if (statusFilter === "COMPLETED" && !completedSet.has(r.id)) return false;
      if (statusFilter === "REMAINING" && completedSet.has(r.id)) return false;
      if (!q) return true;
      const topic = TOPIC_MAP[r.topicId];
      return `${r.title} ${r.author} ${r.summary} ${r.keyTakeaway} ${r.type} ${r.difficulty} ${topic.title} ${topic.shortTitle}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, topicFilter, typeFilter, difficultyFilter, onlyBookmarked, statusFilter, bookmarkedSet, completedSet]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    topicFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    difficultyFilter !== "ALL" ||
    onlyBookmarked ||
    statusFilter !== "ALL";

  const resetFilters = () => {
    setQuery("");
    setTopicFilter("ALL");
    setTypeFilter("ALL");
    setDifficultyFilter("ALL");
    setOnlyBookmarked(false);
    setStatusFilter("ALL");
  };

  return (
    <div className="space-y-6">
      {/* Header & Global Study Progress */}
      <section className="studio-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <BookMarked className="h-3.5 w-3.5" />
              Curated Study Library
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-100">
              Readings, Videos &amp; Seminal Papers
            </h1>
            <p className="mt-2 text-base leading-7 text-slate-300">
              {totalCount} verified references across all 7 studios—classic systems papers, official docs, engineering blogs, video deep dives, and core book chapters.
            </p>
          </div>

          <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/75 p-5 lg:w-80">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-300">Library Progress</span>
              <span className="font-mono text-lg font-bold text-slate-100">
                {completedCount} / {totalCount} completed
              </span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>{completionPct}% mastered</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Bookmark className="h-3.5 w-3.5 fill-amber-300" />
                {bookmarkedCount} bookmarked
              </span>
            </div>
          </div>
        </div>

        {/* Type Summary Pills */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(Object.keys(typeCounts) as ResourceType[]).map((type) => {
            const meta = RESOURCE_TYPE_META[type];
            const Icon = meta.icon;
            return (
              <span
                key={type}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {meta.label}: {typeCounts[type]}
              </span>
            );
          })}
        </div>
      </section>

      {/* Filters Toolbar */}
      <section className="studio-card space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, topic, or key takeaway..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {/* Quick Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyBookmarked((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                onlyBookmarked
                  ? "border-amber-500/45 bg-amber-500/15 text-amber-300"
                  : "border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              <Bookmark className={`h-4 w-4 ${onlyBookmarked ? "fill-amber-300" : ""}`} />
              Saved Bookmarks ({bookmarkedCount})
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === "COMPLETED" ? "ALL" : "COMPLETED"))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                statusFilter === "COMPLETED"
                  ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              Completed ({completedCount})
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === "REMAINING" ? "ALL" : "REMAINING"))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                statusFilter === "REMAINING"
                  ? "border-sky-500/45 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              Remaining ({totalCount - completedCount})
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Topic Pills */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Filter by Topic
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTopicFilter("ALL")}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                topicFilter === "ALL"
                  ? "border-sky-500/50 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white"
              }`}
            >
              All Topics
            </button>
            {TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => setTopicFilter(topic.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  topicFilter === topic.id
                    ? "border-sky-500/50 bg-sky-500/20 text-sky-200"
                    : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white"
                }`}
              >
                {topic.num} · {topic.shortTitle}
              </button>
            ))}
          </div>
        </div>

        {/* Type + Difficulty Filters */}
        <div className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Format Type
            </p>
            <div className="flex flex-wrap gap-2">
              {TYPE_FILTERS.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    typeFilter === type
                      ? "border-sky-500/50 bg-sky-500/20 text-sky-200"
                      : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white"
                  }`}
                >
                  {type === "ALL" ? "All Types" : RESOURCE_TYPE_META[type].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Difficulty
            </p>
            <div className="flex flex-wrap gap-2">
              {(["ALL", "CORE", "DEEP_DIVE"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficultyFilter(level)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    difficultyFilter === level
                      ? "border-indigo-500/50 bg-indigo-500/20 text-indigo-200"
                      : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500 hover:text-white"
                  }`}
                >
                  {level === "ALL" ? "All Levels" : level === "CORE" ? "Core" : "Deep Dive"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-slate-300">
          Showing <span className="font-semibold text-slate-100">{filtered.length}</span> of{" "}
          <span className="font-semibold text-slate-100">{totalCount}</span> resources
        </p>
      </div>

      {/* Results Grid */}
      {filtered.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              isCompleted={completedSet.has(resource.id)}
              isBookmarked={bookmarkedSet.has(resource.id)}
              onToggleComplete={onToggleComplete}
              onToggleBookmark={onToggleBookmark}
              showTopicBadge
              onOpenTopic={onOpenTopic}
            />
          ))}
        </div>
      ) : (
        <div className="studio-card rounded-2xl p-10 text-center">
          <BookMarked className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-4 text-lg font-semibold text-slate-100">
            No matching resources
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Try clearing your search query or adjusting the topic, format, or bookmark filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-sm font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
          >
            <RotateCcw className="h-4 w-4" />
            Reset All Filters
          </button>
        </div>
      )}
    </div>
  );
}
