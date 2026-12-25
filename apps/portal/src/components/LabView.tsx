"use client";

import { CheckCircle2, Circle, Lightbulb } from "lucide-react";
import { ACCENT_STYLES, TOPIC_MAP } from "@/data/topics";
import { LocalBackendConnector } from "@/components/LocalBackendConnector";
import { CachingSimulator } from "@/components/simulators/CachingSimulator";
import { RateLimitingSimulator } from "@/components/simulators/RateLimitingSimulator";
import { LoadBalancingSimulator } from "@/components/simulators/LoadBalancingSimulator";
import { ConsistentHashingSimulator } from "@/components/simulators/ConsistentHashingSimulator";
import { MessageQueuesSimulator } from "@/components/simulators/MessageQueuesSimulator";
import { DistributedLockingSimulator } from "@/components/simulators/DistributedLockingSimulator";
import { ShardingSimulator } from "@/components/simulators/ShardingSimulator";
import type { PendingScenario, TopicId } from "@/types/portal";

interface LabViewProps {
  topicId: TopicId;
  completed: boolean;
  onToggleComplete: (topicId: TopicId) => void;
  pendingScenario: PendingScenario | null;
}

export function LabView({
  topicId,
  completed,
  onToggleComplete,
  pendingScenario,
}: LabViewProps) {
  const topic = TOPIC_MAP[topicId];
  const accent = ACCENT_STYLES[topic.accent];
  const trigger =
    pendingScenario && pendingScenario.topicId === topicId
      ? { scenario: pendingScenario.scenario, nonce: pendingScenario.nonce }
      : null;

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

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Lab Header */}
      <header className="studio-card rounded-2xl p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${accent.badge}`}
              >
                LAB {topic.num}
              </span>
              <span className="rounded border border-slate-800 bg-[#060911] px-2 py-0.5 font-mono text-[10px] text-sky-300/90">
                Cloud Simulator
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {topic.springTech}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-white">{topic.title}</h1>
            <p className="mt-1 text-xs text-slate-400">{topic.tagline}</p>
          </div>

          <button
            type="button"
            onClick={() => onToggleComplete(topicId)}
            className={`inline-flex items-center gap-2 self-start rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              completed
                ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20"
                : "border-slate-700 bg-[#060911] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200"
            }`}
          >
            {completed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Circle className="h-4 w-4 text-slate-500" />
            )}
            {completed ? "Mastered" : "Mark Lab Complete"}
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-[#060911] px-3.5 py-2.5 text-xs text-slate-300">
          <Lightbulb className={`mt-0.5 h-4 w-4 shrink-0 ${accent.text}`} />
          <span>
            <strong className="text-slate-100">Key Takeaway:</strong> {topic.keyTakeaway}
          </span>
        </div>
      </header>

      {/* Interactive Simulator */}
      {renderSimulator()}

      {/* Local Backend Connector (Manual Probe ONLY — Zero Auto-Polling!) */}
      <LocalBackendConnector topic={topic} />
    </div>
  );
}
