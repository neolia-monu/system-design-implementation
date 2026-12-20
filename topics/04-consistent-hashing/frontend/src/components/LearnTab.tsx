"use client";

import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Circle, HelpCircle, RotateCcw } from "lucide-react";
import { LAB_CHECKLIST_STEPS, TRIVIA_QUESTIONS } from "@/lib/learn-content";

const CHECKLIST_STORAGE_KEY = "sd-lab-04-ch-checklist";

export function LearnTab() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompleted(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleStep = (id: string) => {
    setCompleted((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setCompleted([]);
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const selectAnswer = (qId: string, optionIdx: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  const answeredCount = Object.keys(answers).length;
  const score = TRIVIA_QUESTIONS.reduce(
    (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );
  const progressPct = Math.round((completed.length / LAB_CHECKLIST_STEPS.length) * 100);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 animate-fade-in">
      {/* Left: 6-step checklist */}
      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <BookOpen className="h-4 w-4 text-emerald-400" />
              <span>Hands-On Lab Checklist</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Saved locally in your browser via <span className="font-mono">localStorage</span>
            </p>
          </div>
          <button
            onClick={resetChecklist}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="mt-4">
          <div className="flex justify-between font-mono text-[11px] text-slate-400">
            <span>Progress</span>
            <span className="text-emerald-300 tabular-nums">
              {completed.length} / {LAB_CHECKLIST_STEPS.length} ({progressPct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {LAB_CHECKLIST_STEPS.map((step, idx) => {
            const done = completed.includes(step.id);
            return (
              <button
                key={step.id}
                onClick={() => toggleStep(step.id)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  done
                    ? "border-emerald-500/40 bg-emerald-950/20"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                  )}
                  <div>
                    <div
                      className={`text-xs font-semibold ${
                        done ? "text-emerald-200 line-through decoration-emerald-500/50" : "text-slate-100"
                      }`}
                    >
                      {idx + 1}. {step.title}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{step.description}</p>
                    <p className="mt-1 text-[10px] text-sky-400/90">Hint: {step.hint}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: 10-question technical trivia */}
      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <HelpCircle className="h-4 w-4 text-sky-400" />
              <span>Consistent Hashing Trivia (10 Questions)</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Test your grasp of ring math, virtual nodes, wrap-around, and hot keys
            </p>
          </div>
          {submitted ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-3 py-1 font-mono text-xs font-semibold text-sky-300 tabular-nums">
                Score: {score} / {TRIVIA_QUESTIONS.length}
              </span>
              <button
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                Retake
              </button>
            </div>
          ) : (
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {answeredCount} / {TRIVIA_QUESTIONS.length} answered
            </span>
          )}
        </div>

        <div className="mt-4 space-y-4">
          {TRIVIA_QUESTIONS.map((q, qIdx) => {
            const chosen = answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className={`rounded-xl border p-4 ${
                  submitted
                    ? isCorrect
                      ? "border-emerald-500/40 bg-emerald-950/15"
                      : "border-rose-500/40 bg-rose-950/15"
                    : "border-slate-800 bg-slate-950/60"
                }`}
              >
                <div className="text-xs font-semibold text-slate-100">
                  {qIdx + 1}. {q.question}
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = chosen === optIdx;
                    const rightOption = optIdx === q.correctIndex;
                    let cls =
                      "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600";
                    if (submitted) {
                      if (rightOption) {
                        cls = "border-emerald-500/60 bg-emerald-500/15 text-emerald-200";
                      } else if (selected && !rightOption) {
                        cls = "border-rose-500/60 bg-rose-500/15 text-rose-200";
                      } else {
                        cls = "border-slate-800/60 bg-slate-900/40 text-slate-500";
                      }
                    } else if (selected) {
                      cls = "border-sky-500/60 bg-sky-500/15 text-sky-200";
                    }
                    return (
                      <button
                        key={optIdx}
                        onClick={() => selectAnswer(q.id, optIdx)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${cls}`}
                      >
                        <span className="mr-2 font-mono text-[10px] opacity-70">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <p className="mt-2.5 rounded-lg border border-slate-800/80 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-300">
                    <span
                      className={`mr-1.5 font-semibold ${
                        isCorrect ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {isCorrect ? "Correct:" : "Explanation:"}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {!submitted && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setSubmitted(true)}
              disabled={answeredCount === 0}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              Check Answers ({answeredCount}/{TRIVIA_QUESTIONS.length})
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
