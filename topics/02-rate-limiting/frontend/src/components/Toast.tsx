"use client";

import { CheckCircle2, Info, X, XCircle } from "lucide-react";

export interface ToastItem {
  id: number;
  kind: "success" | "error" | "info";
  message: string;
}

export function Toast({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
      {items.map((item) => {
        const Icon = item.kind === "success" ? CheckCircle2 : item.kind === "error" ? XCircle : Info;
        const style =
          item.kind === "success"
            ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-200"
            : item.kind === "error"
              ? "border-rose-500/40 bg-rose-950/90 text-rose-200"
              : "border-sky-500/40 bg-slate-900/95 text-sky-200";
        return (
          <div
            key={item.id}
            className={`animate-fade-in flex max-w-sm items-center gap-2.5 rounded-lg border px-3 py-2 text-xs shadow-lg backdrop-blur ${style}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{item.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              className="opacity-70 transition hover:opacity-100"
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
