"use client";

import { useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Circle,
  FlaskConical,
  Lightbulb,
} from "lucide-react";
import { ACCENT_STYLES, TOPIC_MAP } from "@/data/topics";
import { LEARNING_RESOURCES } from "@/data/resources";
import { LocalBackendConnector } from "@/components/LocalBackendConnector";
import { ConceptGuideTab } from "@/components/ConceptGuideTab";
import { ResourcesSection } from "@/components/ResourcesSection";
import { CachingSimulator } from "@/components/simulators/CachingSimulator";
import { RateLimitingSimulator } from "@/components/simulators/RateLimitingSimulator";
import { LoadBalancingSimulator } from "@/components/simulators/LoadBalancingSimulator";
import { ConsistentHashingSimulator } from "@/components/simulators/ConsistentHashingSimulator";
import { MessageQueuesSimulator } from "@/components/simulators/MessageQueuesSimulator";
import { DistributedLockingSimulator } from "@/components/simulators/DistributedLockingSimulator";
import { ShardingSimulator } from "@/components/simulators/ShardingSimulator";
import type { PendingScenario, TopicId } from "@/types/portal";

type LabTab = "simulator" | "guide" | "resources";

interface LabViewProps {
  topicId: TopicId;
  completed: boolean;
  onToggleComplete: (topicId: TopicId) => void;
  completedResources: string[];
  bookmarkedResources: string[];
  onToggleResourceComplete: (id: string) => void;
  onToggleResourceBookmark: (id: string) => void;
  pendingScenario: PendingScenario | null;
}

export function LabView({
  topicId,
  completed,
  onToggleComplete,
  completedResources,
  bookmarkedResources,
  onToggleResourceComplete,
  onToggleResourceBookmark,
  pendingScenario,
}: LabViewProps) {
  const [activeTab, setActiveTab] = useState<LabTab>("simulator");
  const topic = TOPIC_MAP[topicId];
  const accent = ACCENT_STYLES[topic.accent];
  const topicResourceCount = LEARNING_RESOURCES.filter((r) => r.topicId === topicId).length;

  const trigger =
    pendingScenario && pendingScenario.topicId === topicId
      ? { scenario: pendingScenario.scenario, nonce: pendingScenario.nonce }
      : null;

  // Reset to simulator tab when launching a specific scenario or switching topics
  useEffect(() => {
    setActiveTab("simulator");
  }, [topicId, pendingScenario?.nonce]);

  const renderSimulator = () => {
    switch (topicId) {
      case "01-caching":
        return <CachingSimulator scenarioTrigger={trigger} />;
      case "02-rate-limiting":
        return <RateLimitingSimulator scenarioTrigger={trigger} />;
      case "03-load-balancing":
        return <LoadBalancingSimulator scenarioTrigger={trigger} />;
      case "04-consistent-hashing":
        return <ConsistentHashingSimulator scenarioTrigger={trigger} />;
      case "05-message-queues":
        return <MessageQueuesSimulator scenarioTrigger={trigger} />;
      case "06-distributed-locking":
        return <DistributedLockingSimulator scenarioTrigger={trigger} />;
      case "07-sharding":
        return <ShardingSimulator scenarioTrigger={trigger} />;
    }
  };

  const tabs: { id: LabTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: "simulator", label: "Interactive Simulator", icon: FlaskConical },
    { id: "guide", label: "Concept Guide & Interview Prep", icon: BookOpen },
    { id: "resources", label: "Readings & Videos", icon: BookMarked, badge: topicResourceCount },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Lab Header */}
      <header className="studio-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-semibold ${accent.badge}`}
              >
                LAB {topic.num}
              </span>
              <span className="rounded-md border border-slate-700 bg-[#060911] px-2.5 py-0.5 font-mono text-xs text-sky-300">
                Cloud Simulator
              </span>
              <span className="font-mono text-xs text-slate-300">{topic.springTech}</span>
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">{topic.title}</h1>
            <p className="mt-2 text-base leading-relaxed text-slate-300">{topic.tagline}</p>
          </div>

          <button
            type="button"
            onClick={() => onToggleComplete(topicId)}
            className={`inline-flex shrink-0 items-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
              completed
                ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20"
                : "border-slate-700 bg-[#060911] text-slate-200 hover:border-emerald-500/40 hover:text-emerald-200"
            }`}
          >
            {completed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Circle className="h-4 w-4 text-slate-400" />
            )}
            {completed ? "Mastered" : "Mark Lab Complete"}
          </button>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-800/80 bg-[#060911] px-4 py-3 text-sm leading-relaxed text-slate-200 sm:text-base">
          <Lightbulb className={`mt-1 h-4 w-4 shrink-0 ${accent.text}`} />
          <span>
            <strong className="text-white">Key Takeaway:</strong> {topic.keyTakeaway}
          </span>
        </div>

        {/* 3 Lab Tabs */}
        <div
          className="mt-5 flex flex-wrap gap-2 border-t border-slate-800/80 pt-4"
          role="tablist"
          aria-label="Lab study views"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-100"
                    : "border-slate-800 bg-[#060911] text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-sky-400" : "text-slate-400"}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                      active ? "bg-sky-500/25 text-sky-200" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Tab Body */}
      {activeTab === "simulator" && (
        <div className="space-y-5">
          {renderSimulator()}
          <LocalBackendConnector topic={topic} />
        </div>
      )}

      {activeTab === "guide" && <ConceptGuideTab topicId={topicId} />}

      {activeTab === "resources" && (
        <ResourcesSection
          topicId={topicId}
          completedResources={completedResources}
          bookmarkedResources={bookmarkedResources}
          onToggleComplete={onToggleResourceComplete}
          onToggleBookmark={onToggleResourceBookmark}
        />
      )}
    </div>
  );
}
