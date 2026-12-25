"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RotateCcw, Shield, ShieldOff, Zap } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

interface DistributedLockingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

interface LockStep {
  step: string;
  actor: "Worker A" | "Worker B" | "Redis" | "PostgreSQL";
  token: number;
  status: "OK" | "WARN" | "REJECT" | "CORRUPT";
  detail: string;
}

export function DistributedLockingSimulator({ scenarioTrigger }: DistributedLockingSimulatorProps) {
  const [nodesUp, setNodesUp] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const [fencingEnabled, setFencingEnabled] = useState(true);
  const [lastToken, setLastToken] = useState(32);
  const [dbBalanceOwner, setDbBalanceOwner] = useState("clean (token #32)");
  const [steps, setSteps] = useState<LockStep[]>([]);
  const [quorumResult, setQuorumResult] = useState<{
    granted: boolean;
    count: number;
    worker: string;
    token?: number;
  } | null>(null);

  const quorumCount = nodesUp.filter(Boolean).length;

  const acquireLock = (worker: "Worker A" | "Worker B") => {
    if (quorumCount >= 2) {
      const nextTok = lastToken + 1;
      setLastToken(nextTok);
      setQuorumResult({ granted: true, count: quorumCount, worker, token: nextTok });
      setDbBalanceOwner(`${worker} (token #${nextTok})`);
      setSteps((prev) => [
        {
          step: "GRANT",
          actor: "Redis",
          token: nextTok,
          status: "OK",
          detail: `${worker} acquired Redlock quorum (${quorumCount}/3 >= 2). Issued fencing token #${nextTok}.`,
        },
        ...prev.slice(0, 8),
      ]);
    } else {
      setQuorumResult({ granted: false, count: quorumCount, worker });
      setSteps((prev) => [
        {
          step: "ROLLBACK",
          actor: "Redis",
          token: lastToken,
          status: "REJECT",
          detail: `${worker} only reached ${quorumCount}/3 nodes (<2 quorum). Lock ROLLED BACK across cluster.`,
        },
        ...prev.slice(0, 8),
      ]);
    }
  };

  const runSplitBrainDemo = useCallback(() => {
    const tokA = lastToken + 1;
    const tokB = lastToken + 2;
    setLastToken(tokB);

    const timeline: LockStep[] = [
      {
        step: "T1",
        actor: "Worker A",
        token: tokA,
        status: "OK",
        detail: `Acquires Redlock lease (TTL 5s) with fencing token #${tokA}.`,
      },
      {
        step: "T2",
        actor: "Worker A",
        token: tokA,
        status: "WARN",
        detail: "STW JVM GC pause (8s)! Lease expires silently on Redis nodes.",
      },
      {
        step: "T3",
        actor: "Worker B",
        token: tokB,
        status: "OK",
        detail: `Acquires expired lock with higher token #${tokB} and writes to PostgreSQL (last_token=${tokB}).`,
      },
      fencingEnabled
        ? {
            step: "T4",
            actor: "PostgreSQL",
            token: tokA,
            status: "REJECT",
            detail: `Worker A wakes and writes token #${tokA} < #${tokB}. DB Fencing Gate REJECTS with HTTP 409 Conflict!`,
          }
        : {
            step: "T4",
            actor: "PostgreSQL",
            token: tokA,
            status: "CORRUPT",
            detail: `Fencing OFF! Zombie Worker A overwrites Worker B's state with stale token #${tokA} -> DATA CORRUPTION!`,
          },
    ];

    setSteps(timeline);
    setQuorumResult({ granted: true, count: quorumCount, worker: "Split-Brain Sim", token: tokB });
    setDbBalanceOwner(
      fencingEnabled
        ? `SAFE · Worker B (#${tokB})`
        : `CORRUPTED · Stale #${tokA}!`
    );
  }, [fencingEnabled, lastToken, quorumCount]);

  useEffect(() => {
    if (scenarioTrigger?.scenario === "gc-split-brain") runSplitBrainDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const toggleNode = (idx: 0 | 1 | 2) => {
    setNodesUp((prev) => {
      const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
      next[idx] = !next[idx];
      return next;
    });
  };

  const reset = () => {
    setNodesUp([true, true, true]);
    setLastToken(32);
    setQuorumResult(null);
    setSteps([]);
    setDbBalanceOwner("clean (token #32)");
  };

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => acquireLock("Worker A")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Lock className="h-3.5 w-3.5" /> Worker A Acquire
          </button>
          <button
            type="button"
            onClick={() => acquireLock("Worker B")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
          >
            <Lock className="h-3.5 w-3.5" /> Worker B Acquire
          </button>
          <button
            type="button"
            onClick={() => setFencingEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              fencingEnabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
            }`}
          >
            {fencingEnabled ? <Shield className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
            Fencing Tokens: {fencingEnabled ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={runSplitBrainDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> Kleppmann GC-Pause Split-Brain
          </button>
          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Reset locking simulator"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-500 mr-1">
            Partitions:
          </span>
          {nodesUp.map((up, i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggleNode(i as 0 | 1 | 2)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                up
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/45 bg-rose-500/15 text-rose-300"
              }`}
            >
              redis-{i + 1} (:{6391 + i}) · {up ? "UP" : "PARTITIONED"}
            </button>
          ))}
          <span
            className={`ml-auto font-mono text-[11px] font-bold ${
              quorumCount >= 2 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            Quorum: {quorumCount}/3 ({quorumCount >= 2 ? "GRANT READY" : "ROLLBACK"})
          </span>
        </div>
      </div>

      {/* SVG Diagram */}
      <div className="studio-card rounded-2xl p-4">
        <svg viewBox="0 0 740 220" className="w-full h-auto max-h-60">
          {/* Workers */}
          <rect x="20" y="38" width="128" height="58" rx="12" fill="#060911" stroke="#38bdf8" strokeWidth="1.6" />
          <text x="84" y="64" textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="700">Worker A</text>
          <text x="84" y="82" textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="monospace">GC pause risk</text>

          <rect x="20" y="126" width="128" height="58" rx="12" fill="#060911" stroke="#a78bfa" strokeWidth="1.6" />
          <text x="84" y="152" textAnchor="middle" fill="#c4b5fd" fontSize="11.5" fontWeight="700">Worker B</text>
          <text x="84" y="170" textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="monospace">competing holder</text>

          {/* 3 Redis Nodes */}
          {nodesUp.map((up, i) => {
            const cy = 44 + i * 66;
            const stroke = up ? "#34d399" : "#fb7185";
            const badgeText = !up ? "OFFLINE" : quorumResult && !quorumResult.granted ? "ROLLED BACK" : "GRANTED";
            const badgeColor = !up ? "#fb7185" : quorumResult && !quorumResult.granted ? "#f59e0b" : "#34d399";
            return (
              <g key={i}>
                <line x1="148" y1="67" x2="266" y2={cy} stroke={up ? "#38bdf8" : "#475569"} strokeWidth="1.4" strokeDasharray={up ? "5 5" : "2 6"} className={up ? "animate-flow-dash-slow" : ""} />
                <line x1="148" y1="155" x2="266" y2={cy} stroke={up ? "#a78bfa" : "#475569"} strokeWidth="1.2" strokeDasharray="3 5" />
                <rect x="266" y={cy - 24} width="180" height="48" rx="10" fill="#060911" stroke={stroke} strokeWidth="1.6" />
                <text x="282" y={cy - 4} fill="#f1f5f9" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                  redis-{i + 1} (:{6391 + i})
                </text>
                <text x="282" y={cy + 13} fill={badgeColor} fontSize="9" fontWeight="700" fontFamily="monospace">
                  {quorumResult ? badgeText : up ? "READY" : "PARTITIONED"}
                </text>
              </g>
            );
          })}

          {/* Quorum -> PostgreSQL Gate */}
          <line x1="446" y1="110" x2="520" y2="110" stroke={fencingEnabled ? "#34d399" : "#fb7185"} strokeWidth="2" strokeDasharray="5 5" className="animate-flow-dash" />
          <rect
            x="520"
            y="54"
            width="200"
            height="112"
            rx="14"
            fill={dbBalanceOwner.startsWith("CORRUPTED") ? "#200c14" : "#060911"}
            stroke={dbBalanceOwner.startsWith("CORRUPTED") ? "#fb7185" : fencingEnabled ? "#34d399" : "#f59e0b"}
            strokeWidth="2"
          />
          <text x="620" y="80" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="700">
            PostgreSQL Gate
          </text>
          <text x="620" y="99" textAnchor="middle" fill={fencingEnabled ? "#34d399" : "#fb7185"} fontSize="9.5" fontFamily="monospace">
            Fencing: {fencingEnabled ? "ENFORCED (409)" : "DISABLED"}
          </text>
          <rect x="536" y="112" width="168" height="22" rx="6" fill="#0d1322" stroke="#1e293b" />
          <text x="620" y="126" textAnchor="middle" fill="#a78bfa" fontSize="10" fontWeight="700" fontFamily="monospace">
            last_token = #{lastToken}
          </text>
          <text x="620" y="152" textAnchor="middle" fill={dbBalanceOwner.startsWith("CORRUPTED") ? "#fda4af" : "#94a3b8"} fontSize="9" fontFamily="monospace">
            {dbBalanceOwner}
          </text>
        </svg>
      </div>

      {/* Timeline Log */}
      <div className="studio-card rounded-2xl p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quorum & Split-Brain Timeline
        </h3>
        <div className="mt-2.5 space-y-1.5 font-mono text-[11px]">
          {steps.length === 0 ? (
            <div className="py-5 text-center text-slate-500">
              Acquire a lock or trigger the Kleppmann GC-Pause Split-Brain timeline above.
            </div>
          ) : (
            steps.map((s, i) => {
              const cls =
                s.status === "OK"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : s.status === "WARN"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : s.status === "REJECT"
                  ? "border-sky-500/35 bg-sky-500/10 text-sky-200"
                  : "border-rose-500/45 bg-rose-500/15 text-rose-200";
              return (
                <div key={i} className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 ${cls}`}>
                  <span className="font-bold">{s.step}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px]">{s.actor}</span>
                  <span className="text-[10px] opacity-80">tok #{s.token}</span>
                  <span className="text-slate-100">{s.detail}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
