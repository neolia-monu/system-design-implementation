"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  RotateCcw,
  Trophy,
  XCircle,
} from "lucide-react";
import { LAB_CHECKLIST, TRIVIA_QUESTIONS } from "@/lib/constants";

const STORAGE_KEY = "sd-lb-lab-checklist-v1";

export function LearnTab() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCompleted(parsed.filter((x) => typeof x === "string"));
        }
      }
    } catch {
      // ignore localStorage read errors
    }
  }, []);

  const toggleStep = (id: string) => {
    setCompleted((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore write errors
      }
      return next;
    });
  };

  const score = TRIVIA_QUESTIONS.reduce((acc, q) => {
    return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);
  const answeredCount = Object.keys(answers).length;
  const pct = Math.round((completed.length / LAB_CHECKLIST.length) * 100);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 6-step checklist */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Hands-On Lab Checklist
            </h2>
          </div>
          <span className="font-mono text-xs text-emerald-300 tabular-nums">
            {completed.length}/{LAB_CHECKLIST.length} ({pct}%)
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-4 space-y-2.5">
          {LAB_CHECKLIST.map((step) => {
            const done = completed.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => toggleStep(step.id)}
                className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  done
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                )}
                <div>
                  <div
                    className={`text-xs font-semibold ${
                      done ? "text-emerald-200 line-through" : "text-slate-100"
                    }`}
                  >
                    {step.title}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{step.goal}</p>
                  <p className="mt-1 font-mono text-[10px] text-sky-300/80">
                    Verify: {step.howToVerify}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 10-question trivia quiz */}
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/70 p-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Load Balancing &amp; Circuit Breaker Quiz (10 Questions)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {submitted ? (
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                Score: {score} / {TRIVIA_QUESTIONS.length}
              </span>
            ) : (
              <span className="font-mono text-[11px] text-slate-500">
                {answeredCount}/{TRIVIA_QUESTIONS.length} answered
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-4 max-h-[620px] space-y-3 overflow-y-auto pr-1">
          {TRIVIA_QUESTIONS.map((q) => {
            const chosen = answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-100">
                    {q.id}. {q.question}
                  </p>
                  {submitted ? (
                    isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    )
                  ) : null}
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                  {q.options.map((opt, idx) => {
                    const selected = chosen === idx;
                    let cls =
                      "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700";
                    if (submitted) {
                      if (idx === q.correctIndex) {
                        cls =
                          "border-emerald-500/60 bg-emerald-500/15 text-emerald-200";
                      } else if (selected && idx !== q.correctIndex) {
                        cls =
                          "border-rose-500/60 bg-rose-500/15 text-rose-200";
                      }
                    } else if (selected) {
                      cls = "border-sky-500/60 bg-sky-500/15 text-sky-200";
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={`rounded-lg border px-3 py-1.5 text-left text-[11px] transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {submitted ? (
                  <p className="mt-2.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-[11px] leading-relaxed text-slate-300">
                    <span className="font-mono font-semibold text-sky-300">
                      Explanation:{" "}
                    </span>
                    {q.explanation}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        {!submitted ? (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setSubmitted(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Grade Quiz &amp; Review Explanations
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
