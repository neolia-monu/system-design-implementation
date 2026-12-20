"use client";

import { useEffect, useState } from "react";
import { Award, BookOpen, CheckCircle2, Circle, Eye, RotateCcw } from "lucide-react";
import { LAB_CHECKLIST, TRIVIA_QUESTIONS } from "@/lib/constants";
import type { LabTab } from "@/lib/types";

const STORAGE_KEY = "sd-rl-lab-checklist-v1";

interface LearnTabProps {
  onJumpToTab: (tab: LabTab) => void;
}

export function LearnTab({ onJumpToTab }: LearnTabProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [reviewMode, setReviewMode] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setChecked(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleStep = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const completedCount = LAB_CHECKLIST.filter((item) => checked[item.id]).length;
  const answeredCount = Object.keys(answers).length;
  const score = TRIVIA_QUESTIONS.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="animate-fade-in grid gap-5 lg:grid-cols-12">
      {/* 6-step Lab Checklist */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Interactive Lab Checklist
            </h3>
          </div>
          <span className="font-mono text-xs text-emerald-400">
            {completedCount}/{LAB_CHECKLIST.length}
          </span>
        </div>

        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${(completedCount / LAB_CHECKLIST.length) * 100}%` }}
          />
        </div>

        <div className="space-y-2.5">
          {LAB_CHECKLIST.map((item, idx) => {
            const done = Boolean(checked[item.id]);
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3 transition ${
                  done
                    ? "border-emerald-500/30 bg-emerald-950/15"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleStep(item.id)}
                    className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-400"
                    aria-label={`Mark step ${idx + 1} complete`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <div className="flex-1">
                    <div
                      className={`text-xs font-medium ${done ? "text-emerald-200 line-through" : "text-slate-100"}`}
                    >
                      {idx + 1}. {item.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.detail}</p>
                    <button
                      type="button"
                      onClick={() => onJumpToTab(item.tab)}
                      className="mt-2 font-mono text-[10px] text-sky-400 hover:underline"
                    >
                      Open {item.tab} →
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10-question Technical Trivia Quiz */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" />
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Rate Limiting Trivia Quiz ({TRIVIA_QUESTIONS.length} Questions)
              </h3>
              <p className="text-[11px] text-slate-500">
                Score: <span className="font-mono text-emerald-400">{score}</span> /{" "}
                {TRIVIA_QUESTIONS.length} ({answeredCount} answered)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReviewMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                reviewMode
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                  : "border-slate-700 bg-slate-950 text-slate-300"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {reviewMode ? "Hide Answers" : "Review Mode"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setReviewMode(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-rose-500/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {TRIVIA_QUESTIONS.map((q, qIdx) => {
            const picked = answers[q.id];
            const showReveal = picked !== undefined || reviewMode;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="mb-2 text-xs font-medium text-slate-100">
                  {qIdx + 1}. {q.question}
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = picked === optIdx;
                    const isCorrect = optIdx === q.correctIndex;
                    let cls =
                      "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600";
                    if (showReveal && isCorrect) {
                      cls = "border-emerald-500/50 bg-emerald-500/15 text-emerald-200";
                    } else if (isPicked && !isCorrect) {
                      cls = "border-rose-500/50 bg-rose-500/15 text-rose-200";
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {showReveal && (
                  <p className="mt-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                    <span className="font-semibold text-sky-300">Why:</span> {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
