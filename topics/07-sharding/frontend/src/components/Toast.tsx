"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  kind: "success" | "error";
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;
  const ok = toast.kind === "success";
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex max-w-md items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl animate-fade-in ${
        ok
          ? "border-emerald-500/40 bg-slate-900/95 text-emerald-200"
          : "border-rose-500/40 bg-slate-900/95 text-rose-200"
      }`}
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
      )}
      <span className="leading-relaxed">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
