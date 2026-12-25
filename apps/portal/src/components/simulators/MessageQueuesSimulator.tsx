"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Send, ShieldCheck, Skull, Repeat } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

type ExchangeType = "DIRECT" | "FANOUT";

interface QueueMsg {
  id: string;
  payload: string;
  poison: boolean;
  retries: number;
}

interface MessageQueuesSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

export function MessageQueuesSimulator({ scenarioTrigger }: MessageQueuesSimulatorProps) {
  const [exchange, setExchange] = useState<ExchangeType>("DIRECT");
  const [paused, setPaused] = useState(false);
  const [idempotency, setIdempotency] = useState(true);
  const [mainQueue, setMainQueue] = useState<QueueMsg[]>([
    { id: "msg-100", payload: "order.created #100", poison: false, retries: 0 },
  ]);
  const [emailQueue, setEmailQueue] = useState<QueueMsg[]>([]);
  const [dlq, setDlq] = useState<QueueMsg[]>([]);
  const [processed, setProcessed] = useState(4);
  const [duplicates, setDuplicates] = useState(0);
  const [lastEvent, setLastEvent] = useState("Pipeline active. Toggle Pause to observe queue backpressure.");
  const seenIds = useRef<Set<string>>(new Set());
  const seqRef = useRef(101);

  // Consumer drain loop
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setMainQueue((prev) => {
        if (prev.length === 0) return prev;
        const [head, ...rest] = prev;
        if (head.poison) {
          if (head.retries < 2) {
            setLastEvent(`Retry ${head.retries + 1}/2 failed for ${head.id} (poison JSON) — requeuing...`);
            return [...rest, { ...head, retries: head.retries + 1 }];
          } else {
            setDlq((d) => [head, ...d]);
            setLastEvent(`Dead-lettered ${head.id} to DLQ after 3 failed attempts!`);
            return rest;
          }
        }
        if (seenIds.current.has(head.id)) {
          if (idempotency) {
            setLastEvent(`Idempotency ledger dropped duplicate ${head.id}. Zero double-processing.`);
          } else {
            setDuplicates((x) => x + 1);
            setProcessed((p) => p + 1);
            setLastEvent(`DUPLICATE PROCESSED! ${head.id} charged twice (idempotency OFF).`);
          }
          return rest;
        }
        seenIds.current.add(head.id);
        setProcessed((p) => p + 1);
        setLastEvent(`Consumer ACKed ${head.id} (${head.payload}).`);
        return rest;
      });
      setEmailQueue((prev) => (prev.length ? prev.slice(1) : prev));
    }, 1100);
    return () => window.clearInterval(id);
  }, [paused, idempotency]);

  const publish = useCallback(
    (poison = false, forcedId?: string) => {
      const msgId = forcedId ?? `msg-${seqRef.current++}`;
      const msg: QueueMsg = {
        id: msgId,
        payload: poison ? "MALFORMED_JSON{bad}" : `order.created #${msgId.slice(4)}`,
        poison,
        retries: 0,
      };
      setMainQueue((q) => [...q, msg]);
      if (exchange === "FANOUT") {
        setEmailQueue((q) => [...q, { ...msg }]);
      }
      setLastEvent(
        poison
          ? `Published POISON PILL ${msgId} -> watching retry -> DLQ flow.`
          : `Published ${msgId} via ${exchange} exchange.`
      );
    },
    [exchange]
  );

  const replayDlq = () => {
    if (dlq.length === 0) return;
    const patched = dlq.map((m) => ({ ...m, poison: false, retries: 0, payload: `${m.id} (patched)` }));
    setMainQueue((q) => [...q, ...patched]);
    setDlq([]);
    setLastEvent(`Replayed ${patched.length} repaired message(s) from DLQ back to main queue.`);
  };

  const simulateDuplicate = () => {
    const dupId = "msg-dup-77";
    publish(false, dupId);
    publish(false, dupId);
  };

  useEffect(() => {
    if (scenarioTrigger?.scenario === "poison-pill") publish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const reset = () => {
    seenIds.current.clear();
    setMainQueue([]);
    setEmailQueue([]);
    setDlq([]);
    setProcessed(0);
    setDuplicates(0);
    setPaused(false);
    setLastEvent("Broker queues cleared.");
  };

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["DIRECT", "FANOUT"] as const).map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExchange(ex)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                exchange === ex
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-800 bg-[#060911] text-slate-400"
              }`}
            >
              {ex} Exchange
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              paused
                ? "border-amber-500/45 bg-amber-500/15 text-amber-200"
                : "border-slate-700 bg-[#060911] text-slate-300"
            }`}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? "Resume Consumers" : "Pause (Backpressure)"}
          </button>
          <button
            type="button"
            onClick={() => setIdempotency((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
              idempotency
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                : "border-rose-500/40 bg-rose-500/15 text-rose-200"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Idempotency: {idempotency ? "ON" : "OFF"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => publish(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Send className="h-3.5 w-3.5" /> Publish Normal
          </button>
          <button
            type="button"
            onClick={() => publish(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            <Skull className="h-3.5 w-3.5" /> Publish Poison Pill
          </button>
          <button
            type="button"
            onClick={simulateDuplicate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
          >
            Send Duplicate (2x)
          </button>
          <button
            type="button"
            onClick={replayDlq}
            disabled={dlq.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
          >
            <Repeat className="h-3.5 w-3.5" /> Replay DLQ ({dlq.length})
          </button>
          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Reset queue simulator"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="font-mono text-[11px] text-cyan-300/90">{lastEvent}</p>
      </div>

      {/* Inline SVG Pipeline */}
      <div className="studio-card rounded-2xl p-4">
        <svg viewBox="0 0 760 220" className="w-full h-auto max-h-60">
          {/* Producer */}
          <rect x="18" y="80" width="110" height="60" rx="12" fill="#060911" stroke="#38bdf8" strokeWidth="1.6" />
          <text x="73" y="106" textAnchor="middle" fill="#e2e8f0" fontSize="11.5" fontWeight="700">Producer</text>
          <text x="73" y="124" textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="monospace">Order API</text>

          <line x1="128" y1="110" x2="178" y2="110" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 5" className="animate-flow-dash" />

          {/* Exchange */}
          <polygon points="235,62 292,110 235,158 178,110" fill="#0b1628" stroke="#22d3ee" strokeWidth="1.8" />
          <text x="235" y="106" textAnchor="middle" fill="#67e8f9" fontSize="10.5" fontWeight="700" fontFamily="monospace">{exchange}</text>
          <text x="235" y="122" textAnchor="middle" fill="#94a3b8" fontSize="8.5">Exchange</text>

          {/* Main Queue Path */}
          <path d="M 292 110 C 330 110, 330 62, 368 62" fill="none" stroke="#22d3ee" strokeWidth="1.8" strokeDasharray="5 5" className="animate-flow-dash-slow" />
          <rect x="368" y="34" width="175" height="56" rx="10" fill="#060911" stroke={mainQueue.length > 4 ? "#f59e0b" : "#334155"} strokeWidth="1.5" />
          <text x="455" y="54" textAnchor="middle" fill="#e2e8f0" fontSize="10.5" fontWeight="700" fontFamily="monospace">
            orders.queue ({mainQueue.length})
          </text>
          {mainQueue.slice(0, 6).map((m, i) => (
            <rect
              key={`${m.id}-${i}`}
              x={382 + i * 24}
              y={64}
              width="18"
              height="16"
              rx="4"
              fill={m.poison ? "#fb7185" : "#22d3ee"}
              fillOpacity="0.85"
            />
          ))}

          {/* Fanout Email Queue */}
          <path
            d="M 292 110 C 330 110, 330 158, 368 158"
            fill="none"
            stroke={exchange === "FANOUT" ? "#a78bfa" : "#334155"}
            strokeWidth={exchange === "FANOUT" ? 1.8 : 1}
            strokeDasharray="4 5"
            className={exchange === "FANOUT" ? "animate-flow-dash-slow" : ""}
          />
          <rect x="368" y="132" width="175" height="52" rx="10" fill="#060911" stroke={exchange === "FANOUT" ? "#a78bfa" : "#1e293b"} strokeWidth="1.5" />
          <text x="455" y="153" textAnchor="middle" fill={exchange === "FANOUT" ? "#ddd6fe" : "#475569"} fontSize="10" fontWeight="700" fontFamily="monospace">
            email.fanout ({emailQueue.length})
          </text>
          <text x="455" y="170" textAnchor="middle" fill="#64748b" fontSize="8.5" fontFamily="monospace">
            {exchange === "FANOUT" ? "BROADCAST ACTIVE" : "unbind (direct mode)"}
          </text>

          {/* Consumers */}
          <line x1="543" y1="62" x2="594" y2="62" stroke={paused ? "#f59e0b" : "#34d399"} strokeWidth="2" strokeDasharray={paused ? "2 6" : "5 5"} className={paused ? "" : "animate-flow-dash"} />
          <rect x="594" y="34" width="146" height="56" rx="10" fill="#060911" stroke={paused ? "#f59e0b" : "#34d399"} strokeWidth="1.5" />
          <text x="667" y="57" textAnchor="middle" fill={paused ? "#fcd34d" : "#6ee7b7"} fontSize="10.5" fontWeight="700">
            {paused ? "CONSUMER PAUSED" : "Consumers (ACK)"}
          </text>
          <text x="667" y="76" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
            ok={processed} · dup={duplicates}
          </text>

          {/* DLQ */}
          <path d="M 455 90 L 455 110 L 667 110 L 667 132" fill="none" stroke="#fb7185" strokeWidth="1.4" strokeDasharray="4 4" />
          <rect x="594" y="132" width="146" height="52" rx="10" fill="#1a0d16" stroke="#fb7185" strokeWidth="1.5" />
          <text x="667" y="155" textAnchor="middle" fill="#fda4af" fontSize="10.5" fontWeight="700" fontFamily="monospace">
            orders.dlq ({dlq.length})
          </text>
          <text x="667" y="172" textAnchor="middle" fill="#fb7185" fontSize="8.5" fontFamily="monospace">
            after 2 retries
          </text>
        </svg>
      </div>
    </div>
  );
}
