"use client";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Circle, HelpCircle, RotateCcw } from "lucide-react";
import { LEARN_CHECKLIST, LEARN_QUIZ } from "@/lib/constants";

const CHECKLIST_STORAGE_KEY = "sd-07-sharding-checklist-v1";

interface LearnTabProps {
  onJumpToTab: (tab: "router" | "distribution" | "experiments") => void;
}

export function LearnTab({ onJumpToTab }: LearnTabProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        setChecked(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleStep(id: string) {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function resetChecklist() {
    setChecked({});
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  const completedSteps = LEARN_CHECKLIST.filter((s) => checked[s.id]).length;
  const answeredCount = Object.keys(answers).length;
  const correctCount = LEARN_QUIZ.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* 6-step Checklist */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Hands-On Sharding Checklist
            </h2>
            <p className="text-[11px] text-slate-400">
              Progress persists locally in your browser (localStorage).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300 tabular-nums">
              {completedSteps} / {LEARN_CHECKLIST.length} complete
            </span>
            <button
              type="button"
              onClick={resetChecklist}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              Clear
            </button>
          </div>
        </div>

        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${(completedSteps / LEARN_CHECKLIST.length) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {LEARN_CHECKLIST.map((step, idx) => {
            const done = Boolean(checked[step.id]);
            return (
              <div
                key={step.id}
                className={`flex items-start gap-2.5 rounded-lg border p-3 transition ${
                  done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className="mt-0.5 shrink-0 text-emerald-400"
                  aria-label={`Toggle step ${idx + 1}`}
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500 hover:text-slate-300" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-semibold ${
                      done ? "text-emerald-200 line-through opacity-80" : "text-slate-100"
                    }`}
                  >
                    {idx + 1}. {step.title}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{step.detail}</p>
                  <button
                    type="button"
                    onClick={() => onJumpToTab(step.tab)}
                    className="mt-1.5 text-[10px] font-medium text-sky-400 hover:text-sky-300"
                  >
                    Open {step.tab === "router" ? "Shard Router" : step.tab === "distribution" ? "Distribution & SQL" : "Skew & Lag Labs"} →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 10-question Technical Trivia Quiz */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <HelpCircle className="h-4 w-4 text-sky-400" />
              Sharding &amp; Replication Trivia Quiz (10 Questions)
            </h2>
            <p className="text-[11px] text-slate-400">
              Test your mastery of routing strategies, scatter-gather tail latency, skew, and RYOW.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-300 tabular-nums">
              <Award className="h-3.5 w-3.5" />
              Score: {correctCount} / {LEARN_QUIZ.length} ({answeredCount} answered)
            </span>
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                Reset Quiz
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {LEARN_QUIZ.map((q, qIdx) => {
            const picked = answers[q.id];
            const answered = picked !== undefined;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <p className="text-xs font-semibold leading-snug text-slate-100">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {q.options.map((opt, oIdx) => {
                    const isPicked = picked === oIdx;
                    const isRight = oIdx === q.correctIndex;
                    let cls =
                      "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600";
                    if (answered) {
                      if (isRight) {
                        cls = "border-emerald-500/50 bg-emerald-500/15 text-emerald-200";
                      } else if (isPicked && !isRight) {
                        cls = "border-rose-500/50 bg-rose-500/15 text-rose-200";
                      } else {
                        cls = "border-slate-800/60 bg-slate-900/40 text-slate-500";
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`w-full rounded-md border px-2.5 py-1.5 text-left text-[11px] transition ${cls}`}
                      >
                        <span className="mr-1.5 font-mono opacity-65">
                          {String.fromCharCode(65 + oIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p className="mt-2.5 rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-300">
                    <span className={picked === q.correctIndex ? "font-semibold text-emerald-400" : "font-semibold text-rose-400"}>
                      {picked === q.correctIndex ? "Correct — " : "Not quite — "}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
