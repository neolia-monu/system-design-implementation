"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Compass,
  Gauge,
  HelpCircle,
  Sparkles,
  Workflow,
  XCircle,
} from "lucide-react";
import { getTopicGuide } from "@/data/guides";
import { ACCENT_STYLES, TOPIC_MAP } from "@/data/topics";
import type { TopicId } from "@/types/portal";

interface ConceptGuideTabProps {
  topicId: TopicId;
}

export function ConceptGuideTab({ topicId }: ConceptGuideTabProps) {
  const topic = TOPIC_MAP[topicId];
  const guide = getTopicGuide(topicId);
  const accent = ACCENT_STYLES[topic.accent];

  // Open the first interview Q&A by default so learners immediately see depth.
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const toggleIndex = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  const allExpanded = openIndices.length === guide.interviewQA.length;

  const toggleAll = () => {
    if (allExpanded) {
      setOpenIndices([]);
    } else {
      setOpenIndices(guide.interviewQA.map((_, i) => i));
    }
  };

  return (
    <div className="space-y-8">
      {/* Mental Model Narrative */}
      <section className="studio-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${accent.badge}`}
          >
            <Compass className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Topic {topic.num} · Mental Model
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-100">
              How {topic.title} Works in Production
            </h2>
          </div>
        </div>

        <div className="mt-6 max-w-4xl space-y-4">
          {guide.overview.map((paragraph, idx) => (
            <p key={idx} className="text-base leading-7 text-slate-200">
              {paragraph}
            </p>
          ))}
        </div>

        <div className={`mt-6 rounded-xl border p-4 sm:p-5 ${accent.border} ${accent.softBg}`}>
          <div className="flex items-start gap-3">
            <Sparkles className={`mt-0.5 h-5 w-5 shrink-0 ${accent.text}`} />
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wider ${accent.text}`}>
                Core Engineering Principle
              </p>
              <p className="mt-1 text-base font-medium leading-7 text-slate-100">
                {topic.keyTakeaway}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Request Lifecycle Stepper */}
      <section className="studio-card rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80 text-sky-300">
            <Workflow className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Step-by-Step Trace
            </p>
            <h3 className="text-xl font-bold text-slate-100">Request Lifecycle</h3>
          </div>
        </div>

        <ol className="relative mt-6 space-y-4">
          {guide.requestFlow.map((step, idx) => {
            const isLast = idx === guide.requestFlow.length - 1;
            return (
              <li key={idx} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-sm font-bold ${accent.badge}`}
                  >
                    {idx + 1}
                  </span>
                  {!isLast && (
                    <span className="mt-1 h-full w-px bg-slate-700/80" aria-hidden="true" />
                  )}
                </div>
                <div className="flex-1 rounded-xl border border-slate-800/80 bg-slate-900/60 px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Stage {idx + 1}
                  </p>
                  <p className="mt-1 text-base leading-7 text-slate-200">{step}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Rules of Thumb Metric Cards */}
      <section className="space-y-4">
        <div className="flex items-center gap-3 px-1">
          <Gauge className={`h-5 w-5 ${accent.text}`} />
          <div>
            <h3 className="text-xl font-bold text-slate-100">Production Rules of Thumb</h3>
            <p className="text-sm leading-6 text-slate-400">
              Practical numbers senior engineers keep in mind during design reviews and capacity math.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {guide.rulesOfThumb.map((rule) => (
            <div
              key={rule.metric}
              className="studio-card flex flex-col rounded-2xl p-5 transition-colors hover:border-slate-600/80"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {rule.metric}
              </p>
              <p className={`mt-2 font-mono text-xl font-bold tracking-tight ${accent.text}`}>
                {rule.value}
              </p>
              <p className="mt-2.5 text-sm leading-6 text-slate-300">{rule.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Real-World Case Study Highlight */}
      <section className="rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-950/50 via-slate-900/80 to-slate-950/90 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-300">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-sky-300">
                Real-World Case Study
              </span>
              <span className="text-xs font-semibold text-slate-300">
                {guide.caseStudy.company}
              </span>
            </div>
            <h3 className="mt-1 text-xl font-bold text-slate-100">{guide.caseStudy.title}</h3>
          </div>
        </div>
        <p className="mt-4 max-w-4xl text-base leading-7 text-slate-200">
          {guide.caseStudy.summary}
        </p>
      </section>

      {/* When to Use vs When NOT to Use */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="studio-card rounded-2xl border-emerald-500/25 p-6">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-100">When to Use</h3>
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            Strong signals that this pattern earns its operational complexity.
          </p>
          <ul className="mt-5 space-y-3">
            {guide.whenToUse.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" />
                <span className="text-base leading-7 text-slate-200">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="studio-card rounded-2xl border-rose-500/25 p-6">
          <div className="flex items-center gap-2.5">
            <XCircle className="h-5 w-5 text-rose-400" />
            <h3 className="text-lg font-bold text-slate-100">When NOT to Use</h3>
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            Anti-patterns and trade-offs where a simpler tool fits better.
          </p>
          <ul className="mt-5 space-y-3">
            {guide.whenNotToUse.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-rose-400" />
                <span className="text-base leading-7 text-slate-200">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Senior Interview Q&A Accordion */}
      <section className="studio-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/15 text-violet-300">
              <HelpCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {guide.interviewQA.length} Deep-Dive Questions
              </p>
              <h3 className="text-xl font-bold text-slate-100">Senior Interview Q&amp;A</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white"
          >
            {allExpanded ? "Collapse All" : "Expand All"}
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {guide.interviewQA.map((qa, idx) => {
            const isOpen = openIndices.includes(idx);
            return (
              <div
                key={idx}
                className={`overflow-hidden rounded-xl border transition-colors ${
                  isOpen
                    ? "border-slate-600/90 bg-slate-900/90"
                    : "border-slate-800/90 bg-slate-900/50 hover:border-slate-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleIndex(idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-slate-700 bg-slate-800 px-1.5 font-mono text-xs font-semibold text-slate-300">
                      Q{idx + 1}
                    </span>
                    <span className="text-base font-semibold leading-6 text-slate-100">
                      {qa.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`mt-1 h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-sky-300" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800/80 px-5 pb-5 pt-4 sm:pl-14">
                    <p className="text-base leading-7 text-slate-200">{qa.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
