"use client";

import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  ExternalLink,
  FileText,
  Library,
  PlayCircle,
  Star,
} from "lucide-react";
import { getResourcesForTopic } from "@/data/resources";
import { ACCENT_STYLES, TOPIC_MAP } from "@/data/topics";
import type { LearningResource, ResourceType, TopicId } from "@/types/portal";

export const RESOURCE_TYPE_META: Record<
  ResourceType,
  {
    label: string;
    icon: typeof PlayCircle;
    badgeClass: string;
    iconWrapClass: string;
    actionVerb: string;
  }
> = {
  VIDEO: {
    label: "Video",
    icon: PlayCircle,
    badgeClass: "border-rose-500/35 bg-rose-500/15 text-rose-300",
    iconWrapClass: "border-rose-500/30 bg-rose-500/15 text-rose-300",
    actionVerb: "Watched",
  },
  PAPER: {
    label: "Paper",
    icon: FileText,
    badgeClass: "border-violet-500/35 bg-violet-500/15 text-violet-300",
    iconWrapClass: "border-violet-500/30 bg-violet-500/15 text-violet-300",
    actionVerb: "Read",
  },
  BLOG: {
    label: "Blog",
    icon: BookOpen,
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
    iconWrapClass: "border-amber-500/30 bg-amber-500/15 text-amber-300",
    actionVerb: "Read",
  },
  DOCS: {
    label: "Docs",
    icon: Code2,
    badgeClass: "border-sky-500/35 bg-sky-500/15 text-sky-300",
    iconWrapClass: "border-sky-500/30 bg-sky-500/15 text-sky-300",
    actionVerb: "Read",
  },
  BOOK: {
    label: "Book",
    icon: BookOpen,
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    iconWrapClass: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
    actionVerb: "Read",
  },
};

export interface ResourceCardProps {
  resource: LearningResource;
  isCompleted: boolean;
  isBookmarked: boolean;
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  showTopicBadge?: boolean;
  onOpenTopic?: (topicId: TopicId) => void;
}

export function ResourceCard({
  resource,
  isCompleted,
  isBookmarked,
  onToggleComplete,
  onToggleBookmark,
  showTopicBadge = false,
  onOpenTopic,
}: ResourceCardProps) {
  const typeMeta = RESOURCE_TYPE_META[resource.type];
  const TypeIcon = typeMeta.icon;
  const topic = TOPIC_MAP[resource.topicId];
  const topicAccent = ACCENT_STYLES[topic.accent];

  return (
    <article
      className={`studio-card flex flex-col justify-between rounded-2xl p-5 sm:p-6 transition-all ${
        isCompleted
          ? "border-emerald-500/35 bg-emerald-950/10"
          : "hover:border-slate-600/80"
      }`}
    >
      <div>
        {/* Top Metadata Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${typeMeta.badgeClass}`}
            >
              <TypeIcon className="h-3.5 w-3.5" />
              {typeMeta.label}
            </span>

            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                resource.difficulty === "CORE"
                  ? "border-slate-600 bg-slate-800/80 text-slate-200"
                  : "border-indigo-500/35 bg-indigo-500/15 text-indigo-300"
              }`}
            >
              {resource.difficulty === "CORE" ? "Core" : "Deep Dive"}
            </span>

            {resource.featured && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                Featured
              </span>
            )}

            {showTopicBadge && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${topicAccent.badge}`}
              >
                {topic.num} · {topic.shortTitle}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(resource.id)}
            aria-label={isBookmarked ? "Remove bookmark" : "Save bookmark"}
            title={isBookmarked ? "Remove bookmark" : "Save bookmark"}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              isBookmarked
                ? "border-amber-500/45 bg-amber-500/15 text-amber-300"
                : "border-slate-700/80 bg-slate-800/60 text-slate-400 hover:border-slate-500 hover:text-slate-200"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-amber-300" : ""}`} />
          </button>
        </div>

        {/* Title & Author */}
        <div className="mt-4">
          <h4 className="text-lg font-bold leading-snug text-slate-100">
            {resource.title}
          </h4>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
            <span className="font-medium text-slate-300">{resource.author}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {resource.duration}
            </span>
          </div>
        </div>

        {/* Summary */}
        <p className="mt-3.5 text-base leading-7 text-slate-200">
          {resource.summary}
        </p>

        {/* Key Takeaway Callout */}
        <div className="mt-4 rounded-xl border border-slate-700/70 bg-slate-900/75 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Key Takeaway
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-200">
            {resource.keyTakeaway}
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800/80 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleComplete(resource.id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
              isCompleted
                ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                : "border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500 hover:text-white"
            }`}
          >
            {isCompleted ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Circle className="h-4 w-4 text-slate-400" />
            )}
            {isCompleted ? typeMeta.actionVerb : `Mark ${typeMeta.actionVerb}`}
          </button>

          {onOpenTopic && (
            <button
              type="button"
              onClick={() => onOpenTopic(resource.topicId)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-sky-500/40 hover:text-sky-300"
            >
              Open Lab
              <ArrowUpRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {resource.url ? (
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-sm font-semibold text-sky-300 transition-colors hover:border-sky-400 hover:bg-sky-500/25 hover:text-sky-200"
          >
            Open Resource
            <ExternalLink className="h-4 w-4" />
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
            <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
            Book Reference
          </span>
        )}
      </div>
    </article>
  );
}

interface ResourcesSectionProps {
  topicId: TopicId;
  completedResources: string[];
  bookmarkedResources: string[];
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}

export function ResourcesSection({
  topicId,
  completedResources,
  bookmarkedResources,
  onToggleComplete,
  onToggleBookmark,
}: ResourcesSectionProps) {
  const topic = TOPIC_MAP[topicId];
  const accent = ACCENT_STYLES[topic.accent];
  const resources = getResourcesForTopic(topicId);

  const completedSet = new Set(completedResources);
  const bookmarkedSet = new Set(bookmarkedResources);
  const doneCount = resources.filter((r) => completedSet.has(r.id)).length;
  const pct = resources.length > 0 ? Math.round((doneCount / resources.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Topic Reading Progress */}
      <div className="studio-card flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accent.badge}`}
          >
            <Library className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Curated Readings &amp; Videos · {topic.title}
            </p>
            <h3 className="text-xl font-bold text-slate-100">
              Recommended Study Materials ({resources.length})
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-400">
              Hand-picked papers, engineering blogs, official docs, videos, and book chapters for this studio.
            </p>
          </div>
        </div>

        <div className="w-full sm:w-56">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-300">Progress</span>
            <span className="font-mono font-semibold text-slate-100">
              {doneCount} / {resources.length}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-400">{pct}% completed for this topic</p>
        </div>
      </div>

      {/* Card Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {resources.map((resource) => (
          <ResourceCard
            key={resource.id}
            resource={resource}
            isCompleted={completedSet.has(resource.id)}
            isBookmarked={bookmarkedSet.has(resource.id)}
            onToggleComplete={onToggleComplete}
            onToggleBookmark={onToggleBookmark}
          />
        ))}
      </div>
    </div>
  );
}
