"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  GraduationCap,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { LAB_STEPS, TRIVIA_QUESTIONS } from "@/lib/constants";

const STORAGE_KEY = "caching-lab-01-checklist-v1";

interface LearnTabProps {
  onNavigateTab: (tab: "playground" | "inspector" | "experiments") => void;
}

export function LearnTab({ onNavigateTab }: LearnTabProps) {
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Trivia state
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [reviewMode, setReviewMode] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompletedSteps(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completedSteps));
    } catch {
      // ignore storage errors
    }
  }, [completedSteps, hydrated]);

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const resetChecklist = () => {
    setCompletedSteps([]);
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = TRIVIA_QUESTIONS.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );
  const allAnswered = answeredCount === TRIVIA_QUESTIONS.length;
  const labPct = (completedSteps.length / LAB_STEPS.length) * 100;
  const quizPct = (answeredCount / TRIVIA_QUESTIONS.length) * 100;

  const currentQuestion = TRIVIA_QUESTIONS[currentIdx];
  const currentSelected = answers[currentQuestion.id];

  const handleSelectAnswer = (qId: number, optIdx: number) => {
    if (answers[qId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const resetQuiz = () => {
    setAnswers({});
    setCurrentIdx(0);
    setReviewMode(false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: 6-Step Hands-On Lab Checklist */}
      <section className="xl:col-span-5 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Hands-On Lab Checklist
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Complete these 6 experiments against the live Redis + PostgreSQL
              stack. Progress saves automatically in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={resetChecklist}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1 text-[10px] font-medium text-slate-300 transition-colors hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between font-mono text-[11px]">
          <span className="text-slate-400">
            {completedSteps.length} / {LAB_STEPS.length} completed
          </span>
          <span className="text-emerald-400 font-semibold">
            {Math.round(labPct)}%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
            style={{ width: `${labPct}%` }}
          />
        </div>

        <div className="mt-4 space-y-2.5">
          {LAB_STEPS.map((step) => {
            const done = completedSteps.includes(step.id);
            return (
              <div
                key={step.id}
                className={`rounded-lg border p-3 transition-all ${
                  done
                    ? "border-emerald-500/35 bg-emerald-500/5"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="mt-0.5 shrink-0 cursor-pointer"
                    aria-label={`Mark step ${step.number} ${done ? "incomplete" : "complete"}`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                    ) : (
                      <Circle className="h-4.5 w-4.5 text-slate-600 hover:text-slate-400" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          done
                            ? "text-emerald-200 line-through decoration-emerald-500/50"
                            : "text-slate-100"
                        }`}
                      >
                        <span className="mr-1.5 font-mono text-slate-500">
                          0{step.number}
                        </span>
                        {step.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateTab(step.targetTab)}
                        className="inline-flex items-center gap-0.5 font-mono text-[10px] text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Go
                        <ArrowRight className="h-2.5 w-2.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                      {step.instructions}
                    </p>
                    <p className="mt-1.5 rounded bg-slate-900/90 px-2 py-1 font-mono text-[10px] text-slate-300 border border-slate-800/80">
                      <span className="text-emerald-400">Look for:</span>{" "}
                      {step.expectedObservation}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Right: 10-Question Deeply Technical Caching Trivia Quiz */}
      <section className="xl:col-span-7 rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 sm:p-5 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-violet-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Caching Architecture Trivia (10 Questions)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Deep-dive questions on read/write patterns, Redis eviction,
              stampede/penetration/avalanche defenses, dual-write races, and
              internals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-violet-300 tabular-nums">
              Score: {correctCount}/{answeredCount}
            </span>
            <button
              type="button"
              onClick={resetQuiz}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/60 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-slate-500">
          <span>
            Progress: {answeredCount} / {TRIVIA_QUESTIONS.length} answered
          </span>
          <button
            type="button"
            onClick={() => setReviewMode((v) => !v)}
            className="text-sky-400 hover:text-sky-300 cursor-pointer"
          >
            {reviewMode ? "Back to Single View" : "View All / Review"}
          </button>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
            style={{ width: `${quizPct}%` }}
          />
        </div>

        {/* Final Summary Banner */}
        {allAnswered ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Award className="h-6 w-6 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-200">
                  Quiz Complete — {correctCount} / {TRIVIA_QUESTIONS.length} (
                  {Math.round((correctCount / TRIVIA_QUESTIONS.length) * 100)}%)
                </p>
                <p className="text-[11px] text-emerald-300/80">
                  {correctCount >= 9
                    ? "Staff-engineer level caching instincts!"
                    : correctCount >= 7
                      ? "Strong command of distributed caching patterns."
                      : "Great practice — switch to Review mode to revisit missed trade-offs."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetQuiz}
              className="rounded-md border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
            >
              Retake Quiz
            </button>
          </div>
        ) : null}

        {reviewMode ? (
          /* Full Review Mode */
          <div className="mt-4 space-y-3 max-h-[640px] overflow-y-auto pr-1">
            {TRIVIA_QUESTIONS.map((q) => {
              const chosen = answers[q.id];
              const isCorrect = chosen === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                      Q{q.id} · {q.topic}
                    </span>
                    {chosen !== undefined ? (
                      isCorrect ? (
                        <span className="font-mono text-[10px] text-emerald-400 font-semibold">
                          ✓ Correct
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-rose-400 font-semibold">
                          ✗ Incorrect
                        </span>
                      )
                    ) : (
                      <span className="font-mono text-[10px] text-slate-500">
                        Unanswered
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-100">
                    {q.question}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {q.options.map((opt, idx) => {
                      const isRightOpt = idx === q.correctIndex;
                      const isChosenOpt = idx === chosen;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectAnswer(q.id, idx)}
                          className={`w-full rounded-md border px-3 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                            chosen !== undefined && isRightOpt
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                              : isChosenOpt && !isRightOpt
                                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                                : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {chosen !== undefined ? (
                    <p className="mt-2 rounded border border-slate-800 bg-slate-900/80 px-2.5 py-2 text-[11px] leading-relaxed text-slate-300">
                      <span className="font-semibold text-sky-400">
                        Why:
                      </span>{" "}
                      {q.explanation}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          /* Single Question Focused Mode */
          <div className="mt-4 flex flex-1 flex-col">
            {/* Number pills */}
            <div className="flex flex-wrap gap-1.5">
              {TRIVIA_QUESTIONS.map((q, idx) => {
                const chosen = answers[q.id];
                const isActive = idx === currentIdx;
                const isCorrect = chosen === q.correctIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-7 w-7 rounded-md border font-mono text-[11px] font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "border-sky-400 bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40"
                        : chosen === undefined
                          ? "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          : isCorrect
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {q.id}
                  </button>
                );
              })}
            </div>

            {/* Active Question Card */}
            <div className="mt-4 flex-1 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                  {currentQuestion.topic}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  Question {currentIdx + 1} of {TRIVIA_QUESTIONS.length}
                </span>
              </div>

              <h3 className="mt-3 text-sm sm:text-[15px] font-semibold leading-snug text-slate-100">
                {currentQuestion.question}
              </h3>

              <div className="mt-4 space-y-2">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = currentSelected !== undefined;
                  const isCorrectOpt = idx === currentQuestion.correctIndex;
                  const isPicked = idx === currentSelected;

                  let style =
                    "border-slate-800 bg-slate-900/70 text-slate-200 hover:border-sky-500/40 hover:bg-slate-800/60";
                  if (answered) {
                    if (isCorrectOpt) {
                      style =
                        "border-emerald-500/50 bg-emerald-500/15 text-emerald-100";
                    } else if (isPicked) {
                      style = "border-rose-500/50 bg-rose-500/15 text-rose-100";
                    } else {
                      style =
                        "border-slate-800/60 bg-slate-900/40 text-slate-500";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() =>
                        handleSelectAnswer(currentQuestion.id, idx)
                      }
                      className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-all ${
                        answered ? "cursor-default" : "cursor-pointer"
                      } ${style}`}
                    >
                      <span className="mt-0.5 font-mono text-[10px] font-bold opacity-70">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      <span className="flex-1 leading-relaxed">{opt}</span>
                      {answered && isCorrectOpt ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : null}
                      {answered && isPicked && !isCorrectOpt ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {currentSelected !== undefined ? (
                <div className="mt-4 animate-fade-in rounded-lg border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs leading-relaxed text-slate-200">
                  <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    {currentSelected === currentQuestion.correctIndex
                      ? "Correct — Technical Breakdown"
                      : "Not quite — Technical Breakdown"}
                  </p>
                  {currentQuestion.explanation}
                </div>
              ) : null}
            </div>

            {/* Navigation Footer */}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentIdx === TRIVIA_QUESTIONS.length - 1}
                onClick={() =>
                  setCurrentIdx((i) =>
                    Math.min(TRIVIA_QUESTIONS.length - 1, i + 1)
                  )
                }
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next Question
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
