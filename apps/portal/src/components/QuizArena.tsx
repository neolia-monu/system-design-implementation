"use client";

import { useMemo, useState } from "react";
import {
  Brain,
  CheckCircle2,
  RotateCcw,
  XCircle,
  Sparkles,
  Filter,
} from "lucide-react";
import { QUIZ_QUESTIONS } from "@/data/quiz";
import { ACCENT_STYLES, TOPIC_MAP, TOPICS } from "@/data/topics";
import type { TopicId } from "@/types/portal";

interface QuizArenaProps {
  answers: Record<string, number>;
  onAnswer: (questionId: string, optionIndex: number) => void;
  onClearAnswers: (questionIds?: string[]) => void;
}

export function QuizArena({ answers, onAnswer, onClearAnswers }: QuizArenaProps) {
  const [domainFilter, setDomainFilter] = useState<"ALL" | TopicId>("ALL");
  const [missedOnly, setMissedOnly] = useState(false);

  const visibleQuestions = useMemo(() => {
    return QUIZ_QUESTIONS.filter((q) => {
      if (domainFilter !== "ALL" && q.topicId !== domainFilter) return false;
      if (missedOnly) {
        const chosen = answers[q.id];
        return chosen !== undefined && chosen !== q.correctIndex;
      }
      return true;
    });
  }, [domainFilter, missedOnly, answers]);

  const totalAnswered = QUIZ_QUESTIONS.filter((q) => answers[q.id] !== undefined).length;
  const totalCorrect = QUIZ_QUESTIONS.filter((q) => answers[q.id] === q.correctIndex).length;
  const missedIds = QUIZ_QUESTIONS.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== q.correctIndex
  ).map((q) => q.id);

  const handleRetryMissed = () => {
    if (missedIds.length === 0) return;
    onClearAnswers(missedIds);
    setMissedOnly(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Summary */}
      <section className="studio-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">
              <Brain className="h-3.5 w-3.5" />
              21 Deeply Technical Questions · 3 Per Topic
            </div>
            <h1 className="mt-2 text-2xl font-bold text-white">System Design Quiz Arena</h1>
            <p className="mt-1 text-xs text-slate-400">
              Validate your intuition on stampedes, Lua atomicity, circuit breakers, vnodes, DLQs, fencing tokens, and RYOW consistency.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#060911] px-4 py-2.5 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Progress
              </div>
              <div className="font-mono text-lg font-bold text-sky-400 tabular-nums">
                {totalAnswered}/{QUIZ_QUESTIONS.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#060911] px-4 py-2.5 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Score
              </div>
              <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {totalCorrect}/{QUIZ_QUESTIONS.length}
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetryMissed}
              disabled={missedIds.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-500/20 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Missed ({missedIds.length})
            </button>
            <button
              type="button"
              onClick={() => {
                onClearAnswers();
                setMissedOnly(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060911] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              Reset All
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-violet-500 to-emerald-400 transition-all duration-300"
            style={{ width: `${Math.round((totalAnswered / QUIZ_QUESTIONS.length) * 100)}%` }}
          />
        </div>

        {/* Per-Topic Breakdown */}
        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {TOPICS.map((t) => {
            const qs = QUIZ_QUESTIONS.filter((q) => q.topicId === t.id);
            const ok = qs.filter((q) => answers[q.id] === q.correctIndex).length;
            const accent = ACCENT_STYLES[t.accent];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDomainFilter(domainFilter === t.id ? "ALL" : t.id)}
                className={`rounded-xl border p-2.5 text-left transition-colors ${
                  domainFilter === t.id
                    ? `${accent.border} ${accent.softBg}`
                    : "border-slate-800/80 bg-[#060911] hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`font-mono text-[10px] font-semibold ${accent.text}`}>
                    {t.num}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                    {ok}/{qs.length}
                  </span>
                </div>
                <div className="mt-1 truncate text-[11px] text-slate-400">{t.shortTitle}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="mr-1 h-3.5 w-3.5 text-slate-500" />
          <button
            type="button"
            onClick={() => setDomainFilter("ALL")}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              domainFilter === "ALL"
                ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                : "border-slate-800 bg-[#0d1322] text-slate-400 hover:text-slate-200"
            }`}
          >
            All (21)
          </button>
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDomainFilter(t.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                domainFilter === t.id
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-800 bg-[#0d1322] text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.num} {t.shortTitle}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMissedOnly((v) => !v)}
          className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
            missedOnly
              ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
              : "border-slate-800 bg-[#0d1322] text-slate-400 hover:text-slate-200"
          }`}
        >
          Missed Only ({missedIds.length})
        </button>
      </div>

      {/* Question Cards */}
      <div className="space-y-4">
        {visibleQuestions.length === 0 ? (
          <div className="studio-card rounded-2xl p-10 text-center text-sm text-slate-400">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
            No questions match this filter.
          </div>
        ) : (
          visibleQuestions.map((q) => {
            const topic = TOPIC_MAP[q.topicId];
            const accent = ACCENT_STYLES[topic.accent];
            const selected = answers[q.id];
            const isAnswered = selected !== undefined;
            const isCorrect = selected === q.correctIndex;
            const globalNum = QUIZ_QUESTIONS.findIndex((item) => item.id === q.id) + 1;

            return (
              <article key={q.id} className="studio-card rounded-2xl p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    Q{String(globalNum).padStart(2, "0")}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${accent.badge}`}
                  >
                    {topic.num} · {topic.shortTitle}
                  </span>
                  <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                    {q.difficulty}
                  </span>
                  {isAnswered && (
                    <span
                      className={`ml-auto inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        isCorrect ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> CORRECT
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> REVIEW
                        </>
                      )}
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-sm font-semibold leading-relaxed text-slate-100 sm:text-base">
                  {q.question}
                </h3>

                <div className="mt-4 grid gap-2.5">
                  {q.options.map((opt, idx) => {
                    let cls =
                      "border-slate-800/90 bg-[#060911] text-slate-300 hover:border-sky-500/45 hover:bg-slate-900/70";
                    if (isAnswered) {
                      if (idx === q.correctIndex) {
                        cls =
                          "border-emerald-500/60 bg-emerald-500/12 text-emerald-100 ring-1 ring-emerald-500/25";
                      } else if (idx === selected && !isCorrect) {
                        cls =
                          "border-rose-500/60 bg-rose-500/12 text-rose-100 ring-1 ring-rose-500/25";
                      } else {
                        cls = "border-slate-800/50 bg-[#060911]/50 text-slate-500";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onAnswer(q.id, idx)}
                        className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors sm:text-sm ${cls}`}
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-[10px] font-semibold">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    className={`mt-4 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-100"
                    }`}
                  >
                    <span className="font-mono font-semibold uppercase tracking-wider">
                      Explanation:{" "}
                    </span>
                    {q.explanation}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
