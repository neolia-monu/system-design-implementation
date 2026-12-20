"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  GraduationCap,
  ListChecks,
  RotateCcw,
} from "lucide-react";
import { CHECKLIST_ITEMS, QUIZ_QUESTIONS } from "@/lib/learn-data";

const CHECKLIST_STORAGE_KEY = "sd-mq-lab-checklist-v1";

export function LearnTab() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        setChecked(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  const toggleItem = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setChecked({});
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
  };

  const completedCount = CHECKLIST_ITEMS.filter((i) => checked[i.id]).length;
  const answeredCount = Object.keys(answers).length;
  const scoreCount = QUIZ_QUESTIONS.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="grid gap-4 animate-fade-in lg:grid-cols-12">
      {/* 6-step checklist */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              <ListChecks className="h-4 w-4 text-emerald-400" />
              Hands-On Checklist
            </h3>
            <p className="text-xs text-slate-400">
              {completedCount}/{CHECKLIST_ITEMS.length} completed (saved in localStorage)
            </p>
          </div>
          <button
            type="button"
            onClick={resetChecklist}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{
              width: `${(completedCount / CHECKLIST_ITEMS.length) * 100}%`,
            }}
          />
        </div>

        <div className="space-y-2.5">
          {CHECKLIST_ITEMS.map((item) => {
            const done = Boolean(checked[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                className={`w-full cursor-pointer rounded-lg border p-3 text-left transition ${
                  done
                    ? "border-emerald-500/35 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div>
                    <div
                      className={`text-xs font-semibold ${
                        done
                          ? "text-emerald-200 line-through opacity-80"
                          : "text-slate-100"
                      }`}
                    >
                      Step {item.step}: {item.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                    <p className="mt-1 text-[10px] text-sky-300/80">
                      Tip: {item.hint}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 10-question quiz */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
              <GraduationCap className="h-4 w-4 text-sky-400" />
              Technical Trivia Quiz (10 Questions)
            </h3>
            <p className="text-xs text-slate-400">
              Score:{" "}
              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                {scoreCount}/{QUIZ_QUESTIONS.length}
              </span>{" "}
              · {answeredCount} answered
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Quiz
          </button>
        </div>

        <div className="max-h-[680px] space-y-3 overflow-y-auto pr-1">
          {QUIZ_QUESTIONS.map((q, idx) => {
            const chosen = answers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="text-xs font-semibold text-slate-100">
                  <span className="mr-1.5 font-mono text-sky-400">
                    Q{idx + 1}.
                  </span>
                  {q.question}
                </div>
                <div className="mt-2.5 space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    const correctOpt = optIdx === q.correctIndex;
                    let cls =
                      "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700";
                    if (isAnswered && correctOpt) {
                      cls =
                        "border-emerald-500/50 bg-emerald-500/15 text-emerald-200";
                    } else if (isAnswered && selected && !correctOpt) {
                      cls = "border-rose-500/50 bg-rose-500/15 text-rose-200";
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`w-full cursor-pointer rounded-md border px-2.5 py-1.5 text-left text-[11px] transition ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <p
                    className={`mt-2 text-[11px] leading-relaxed ${
                      isCorrect ? "text-emerald-300/90" : "text-amber-200/90"
                    }`}
                  >
                    {isCorrect ? "Correct — " : "Explanation — "}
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
