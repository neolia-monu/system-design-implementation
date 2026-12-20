"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

const TONE_STYLES: Record<
  ToastTone,
  { border: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: "border-emerald-500/40 bg-slate-900/95",
    iconColor: "text-emerald-400",
    Icon: CheckCircle2,
  },
  info: {
    border: "border-sky-500/40 bg-slate-900/95",
    iconColor: "text-sky-400",
    Icon: Info,
  },
  warning: {
    border: "border-amber-500/40 bg-slate-900/95",
    iconColor: "text-amber-400",
    Icon: AlertTriangle,
  },
  error: {
    border: "border-rose-500/40 bg-slate-900/95",
    iconColor: "text-rose-400",
    Icon: AlertTriangle,
  },
};

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const style = TONE_STYLES[t.tone];
        const Icon = style.Icon;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto animate-fade-in flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 shadow-xl shadow-black/40 backdrop-blur ${style.border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-100">{t.title}</p>
              {t.description ? (
                <p className="mt-0.5 text-[11px] text-slate-400 font-mono leading-snug">
                  {t.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-300"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
