"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Download,
  FlaskConical,
  Layers,
  RotateCcw,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";
import { ACCENT_STYLES, TOPICS } from "@/data/topics";
import { QUIZ_QUESTIONS } from "@/data/quiz";
import { ArchitectureMatrix } from "@/components/ArchitectureMatrix";
import type { MasteryProgress, ScenarioId, TopicId, ViewId } from "@/types/portal";

interface OverviewViewProps {
  progress: MasteryProgress;
  onNavigate: (view: ViewId) => void;
  onLaunchScenario: (topicId: TopicId, scenario: ScenarioId) => void;
  onToggleComplete: (topicId: TopicId) => void;
  onExportProgress: () => void;
  onImportProgress: (raw: string) => { ok: boolean; error?: string };
  onResetProgress: () => void;
}

export function OverviewView({
  progress,
  onNavigate,
  onLaunchScenario,
  onToggleComplete,
  onExportProgress,
  onImportProgress,
  onResetProgress,
}: OverviewViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const completedCount = progress.completedTopics.length;
  const correctQuizCount = QUIZ_QUESTIONS.filter(
    (q) => progress.quizAnswers[q.id] === q.correctIndex
  ).length;
  const totalMasteryPoints = TOPICS.length + QUIZ_QUESTIONS.length;
  const earnedPoints = completedCount + correctQuizCount;
  const masteryPct = Math.round((earnedPoints / totalMasteryPoints) * 100);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportProgress(String(reader.result ?? ""));
      setImportFeedback(res.ok ? "Imported mastery progress successfully." : res.error ?? "Import failed.");
      window.setTimeout(() => setImportFeedback(null), 3000);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero */}
      <section className="studio-card relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              100% Client-Side Simulators · Zero Backend Required
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              System Design Labs Portal
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Experiment with all 7 production-grade distributed systems labs directly in your browser—from{" "}
              <span className="text-emerald-300">Cache Stampede mutexes</span> and{" "}
              <span className="text-amber-300">2× boundary spike attacks</span> to{" "}
              <span className="text-rose-300">Redlock GC-pause split-brains</span>. Connect any lab to your local Spring Boot backend with one click.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-mono">
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                Spring Boot 4.2.1
              </span>
              <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-sky-300">
                Spring Cloud 2026.0.1
              </span>
              <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-violet-300">
                Next.js 16.5.3
              </span>
              <span className="rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-slate-300">
                React 19.3.1 · Tailwind 4.3.5
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("01-caching")}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <FlaskConical className="h-4 w-4" />
                Launch Lab 01: Caching
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("quiz")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#060911] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-violet-200"
              >
                <Brain className="h-4 w-4 text-violet-400" />
                Quiz Arena ({correctQuizCount}/{QUIZ_QUESTIONS.length})
              </button>
            </div>
          </div>

          {/* Mastery Card */}
          <div className="w-full max-w-sm rounded-2xl border border-slate-800/90 bg-[#060911]/90 p-5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                Mastery Progress
              </span>
              <span className="font-mono text-lg font-bold text-white tabular-nums">
                {masteryPct}%
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-violet-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${masteryPct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-800/80 bg-[#0d1322] p-3">
                <div className="text-slate-400">Labs Completed</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-400 tabular-nums">
                  {completedCount} / {TOPICS.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-[#0d1322] p-3">
                <div className="text-slate-400">Quiz Mastered</div>
                <div className="mt-1 font-mono text-base font-bold text-violet-400 tabular-nums">
                  {correctQuizCount} / {QUIZ_QUESTIONS.length}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportProgress}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0d1322] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:text-sky-200"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0d1322] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-200"
              >
                <Upload className="h-3.5 w-3.5" /> Import JSON
              </button>
              <button
                type="button"
                onClick={onResetProgress}
                title="Reset mastery progress"
                className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-[#0d1322] p-1.5 text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {importFeedback && (
              <p className="mt-2 font-mono text-[11px] text-sky-300">{importFeedback}</p>
            )}
          </div>
        </div>
      </section>

      {/* Quick Jump Cards */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Interactive Simulator Studio (7 Labs)
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            Click any card to launch · Checkmark to record mastery
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {TOPICS.map((topic) => {
            const accent = ACCENT_STYLES[topic.accent];
            const done = progress.completedTopics.includes(topic.id);
            const topicQuiz = QUIZ_QUESTIONS.filter((q) => q.topicId === topic.id);
            const topicScore = topicQuiz.filter(
              (q) => progress.quizAnswers[q.id] === q.correctIndex
            ).length;

            return (
              <div
                key={topic.id}
                className="studio-card-hover group flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(topic.id)}
                      className="flex items-center gap-2 text-left"
                    >
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${accent.badge}`}
                      >
                        {topic.num}
                      </span>
                      <span className="rounded border border-slate-800 bg-[#060911] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        Cloud Simulator
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleComplete(topic.id)}
                      aria-label={`Mark ${topic.title} as ${done ? "incomplete" : "complete"}`}
                      className={`rounded-full p-1 transition-colors ${
                        done
                          ? "text-emerald-400 hover:text-emerald-300"
                          : "text-slate-600 hover:text-slate-300"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(topic.id)}
                    className="mt-3 block w-full text-left"
                  >
                    <h3 className="text-base font-semibold text-slate-100 group-hover:text-white">
                      {topic.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {topic.tagline}
                    </p>
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    Quiz: {topicScore}/{topicQuiz.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {topic.defaultScenario && (
                      <button
                        type="button"
                        onClick={() => onLaunchScenario(topic.id, topic.defaultScenario!.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#060911] px-2 py-1 text-[10px] font-medium text-amber-300 transition-colors hover:border-amber-500/40 hover:bg-amber-500/10"
                      >
                        <Zap className="h-2.5 w-2.5" />
                        {topic.defaultScenario.label}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate(topic.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-200"
                    >
                      Open
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Architecture Matrix */}
      <ArchitectureMatrix
        completedTopics={progress.completedTopics}
        onOpenTopic={(id) => onNavigate(id)}
        compact
      />
    </div>
  );
}
