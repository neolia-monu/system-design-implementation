"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { LAB_STEPS, TRIVIA_QUESTIONS } from "@/lib/learnData";

const CHECKLIST_STORAGE_KEY = "sd-06-locking-lab-checklist";

export function LearnTab() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        setChecked(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleStep = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setChecked({});
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const completedCount = LAB_STEPS.filter((s) => checked[s.id]).length;
  const answeredCount = Object.keys(answers).length;
  const score = TRIVIA_QUESTIONS.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const resetQuiz = () => {
    setAnswers({});
    setSubmitted(false);
    setReviewMode(false);
  };

  const displayedQuestions =
    submitted && reviewMode
      ? TRIVIA_QUESTIONS.filter((q) => answers[q.id] !== q.correctIndex)
      : TRIVIA_QUESTIONS;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* 6-Step Interactive Lab Checklist */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <BookOpen className="h-4 w-4 text-sky-400" />
              6-Step Hands-On Distributed Locking Lab Checklist
            </h3>
            <p className="text-xs text-slate-400">
              Progress persists automatically in browser{" "}
              <code className="text-slate-300">localStorage</code>.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-emerald-300 tabular-nums">
              {completedCount}/{LAB_STEPS.length} done
            </span>
            <button
              type="button"
              onClick={resetChecklist}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
            style={{
              width: `${(completedCount / LAB_STEPS.length) * 100}%`,
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {LAB_STEPS.map((step) => {
            const done = Boolean(checked[step.id]);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleStep(step.id)}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition ${
                  done
                    ? "border-emerald-500/35 bg-emerald-950/20"
                    : "border-slate-800 bg-[#090d16] hover:border-slate-700"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                )}
                <div className="space-y-1">
                  <div
                    className={`text-xs font-semibold ${
                      done ? "text-emerald-200" : "text-slate-100"
                    }`}
                  >
                    {step.title}
                  </div>
                  <div className="text-[11px] font-medium text-sky-300/90">
                    {step.goal}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {step.instructions}
                  </p>
                  <p className="rounded bg-slate-900/90 px-2 py-1 text-[10.5px] text-slate-300/90">
                    <strong className="text-slate-200">Key insight:</strong>{" "}
                    {step.insight}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 10-Question Trivia Quiz */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Award className="h-4 w-4 text-amber-400" />
              Distributed Locking Trivia Quiz (10 Questions)
            </h3>
            <p className="text-xs text-slate-400">
              Test your grasp of Redlock quorums, Lua compare-and-delete,
              clock drift, and Kleppmann fencing tokens.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {submitted ? (
              <>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-200 tabular-nums">
                  Score: {score}/{TRIVIA_QUESTIONS.length} (
                  {Math.round((score / TRIVIA_QUESTIONS.length) * 100)}%)
                </span>
                {score < TRIVIA_QUESTIONS.length && (
                  <button
                    type="button"
                    onClick={() => setReviewMode((r) => !r)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      reviewMode
                        ? "border-sky-500/40 bg-sky-500/20 text-sky-200"
                        : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {reviewMode ? "Show All" : "Review Missed"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retake
                </button>
              </>
            ) : (
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                Answered: {answeredCount}/{TRIVIA_QUESTIONS.length}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {displayedQuestions.map((q) => {
            const chosen = answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-100">
                    <span className="mr-1.5 font-mono text-sky-400">
                      Q{q.id}.
                    </span>
                    {q.question}
                  </p>
                  {submitted &&
                    (isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    ))}
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    const selected = chosen === idx;
                    const rightOpt = idx === q.correctIndex;
                    let cls =
                      "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600";
                    if (submitted) {
                      if (rightOpt) {
                        cls =
                          "border-emerald-500/50 bg-emerald-500/15 text-emerald-200";
                      } else if (selected && !rightOpt) {
                        cls =
                          "border-rose-500/50 bg-rose-500/15 text-rose-200";
                      } else {
                        cls =
                          "border-slate-800/60 bg-slate-900/30 text-slate-500";
                      }
                    } else if (selected) {
                      cls =
                        "border-sky-500/50 bg-sky-500/15 text-sky-100 ring-1 ring-sky-500/30";
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={`cursor-pointer rounded-md border px-2.5 py-2 text-left text-[11.5px] transition disabled:cursor-default ${cls}`}
                      >
                        <span className="mr-1.5 font-mono text-[10px] opacity-70">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div className="mt-2.5 rounded-md border border-slate-800 bg-slate-900/90 px-3 py-2 text-[11px] text-slate-300">
                    <strong
                      className={
                        isCorrect ? "text-emerald-300" : "text-amber-300"
                      }
                    >
                      {isCorrect ? "Correct — " : "Explanation — "}
                    </strong>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!submitted && (
          <div className="mt-4 flex items-center justify-end gap-3">
            <span className="text-[11px] text-slate-500">
              {answeredCount < TRIVIA_QUESTIONS.length
                ? `Answer remaining ${TRIVIA_QUESTIONS.length - answeredCount} question(s) or submit now.`
                : "Ready to grade!"}
            </span>
            <button
              type="button"
              onClick={() => setSubmitted(true)}
              disabled={answeredCount === 0}
              className="cursor-pointer rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Submit &amp; Score Quiz
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
