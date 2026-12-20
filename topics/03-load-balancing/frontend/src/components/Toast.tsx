"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
}

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;

  const palette =
    toast.kind === "success"
      ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
      : toast.kind === "error"
      ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
      : "border-sky-500/40 bg-sky-950/90 text-sky-100";

  const Icon =
    toast.kind === "success"
      ? CheckCircle2
      : toast.kind === "error"
      ? AlertCircle
      : Info;

  return (
    <div className="fixed right-4 bottom-4 z-50 animate-fade-in">
      <div
        className={`flex max-w-md items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-md ${palette}`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="ml-1 rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
