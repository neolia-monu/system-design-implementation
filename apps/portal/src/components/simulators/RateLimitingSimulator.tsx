"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Send, Zap } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

type RateAlgorithm =
  | "TOKEN_BUCKET"
  | "LEAKY_BUCKET"
  | "FIXED_WINDOW"
  | "SLIDING_WINDOW_LOG"
  | "SLIDING_WINDOW_COUNTER";

interface HttpTrace {
  id: number;
  ts: string;
  status: 200 | 429;
  limit: number;
  remaining: number;
  retryAfter: number;
  alg: RateAlgorithm;
  note?: string;
}

interface RateLimitingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

const ALGORITHMS: { id: RateAlgorithm; label: string; desc: string }[] = [
  { id: "TOKEN_BUCKET", label: "Token Bucket", desc: "Refills continuously; permits short bursts up to capacity." },
  { id: "LEAKY_BUCKET", label: "Leaky Bucket", desc: "Smooths bursts into steady constant outflow rate." },
  { id: "FIXED_WINDOW", label: "Fixed Window", desc: "Simple counter per slot — vulnerable to 2x boundary spikes!" },
  { id: "SLIDING_WINDOW_LOG", label: "Sliding Log", desc: "Exact rolling timestamps (Redis ZSET) — higher RAM cost." },
  { id: "SLIDING_WINDOW_COUNTER", label: "Sliding Counter", desc: "Weighted overlap of current & previous windows in O(1)." },
];

const LIMIT = 5;
const WINDOW_MS = 6000;

export function RateLimitingSimulator({ scenarioTrigger }: RateLimitingSimulatorProps) {
  const [alg, setAlg] = useState<RateAlgorithm>("TOKEN_BUCKET");
  const [tokens, setTokens] = useState(LIMIT);
  const [leakLevel, setLeakLevel] = useState(0);
  const [fixedCount, setFixedCount] = useState(0);
  const [slidingLog, setSlidingLog] = useState<number[]>([]);
  const [prevWindowCount, setPrevWindowCount] = useState(0);
  const [boundaryComparison, setBoundaryComparison] = useState<{
    fixedAdmitted: number;
    slidingAdmitted: number;
  } | null>(null);
  const [stats, setStats] = useState({ ok: 0, limited: 0 });
  const [traces, setTraces] = useState<HttpTrace[]>([]);

  // Background refill / leak / window rollover
  useEffect(() => {
    const id = window.setInterval(() => {
      setTokens((t) => Math.min(LIMIT, +(t + 0.5).toFixed(1)));
      setLeakLevel((l) => Math.max(0, +(l - 0.5).toFixed(1)));
      setSlidingLog((log) => log.filter((ts) => Date.now() - ts < WINDOW_MS));
    }, 600);
    const winId = window.setInterval(() => {
      setFixedCount((c) => {
        setPrevWindowCount(c);
        return 0;
      });
    }, WINDOW_MS);
    return () => {
      window.clearInterval(id);
      window.clearInterval(winId);
    };
  }, []);

  const sendOne = useCallback(() => {
    const now = Date.now();
    const tsLabel = new Date(now).toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" });
    let allowed = false;
    let remaining = 0;
    let retryAfter = 0;

    if (alg === "TOKEN_BUCKET") {
      if (tokens >= 1) {
        allowed = true;
        remaining = Math.floor(tokens - 1);
        setTokens((t) => Math.max(0, +(t - 1).toFixed(1)));
      } else {
        retryAfter = 2;
      }
    } else if (alg === "LEAKY_BUCKET") {
      if (leakLevel < LIMIT) {
        allowed = true;
        remaining = Math.floor(LIMIT - leakLevel - 1);
        setLeakLevel((l) => Math.min(LIMIT, +(l + 1).toFixed(1)));
      } else {
        retryAfter = 1;
      }
    } else if (alg === "FIXED_WINDOW") {
      if (fixedCount < LIMIT) {
        allowed = true;
        remaining = LIMIT - fixedCount - 1;
        setFixedCount((c) => c + 1);
      } else {
        retryAfter = 4;
      }
    } else if (alg === "SLIDING_WINDOW_LOG") {
      const fresh = slidingLog.filter((t) => now - t < WINDOW_MS);
      if (fresh.length < LIMIT) {
        allowed = true;
        remaining = LIMIT - fresh.length - 1;
        setSlidingLog([...fresh, now]);
      } else {
        retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - fresh[0])) / 1000));
      }
    } else {
      const weight = 0.5;
      const estimated = fixedCount + prevWindowCount * weight;
      if (estimated + 1 <= LIMIT) {
        allowed = true;
        remaining = Math.max(0, Math.floor(LIMIT - (estimated + 1)));
        setFixedCount((c) => c + 1);
      } else {
        retryAfter = 3;
      }
    }

    setStats((s) => ({
      ok: s.ok + (allowed ? 1 : 0),
      limited: s.limited + (allowed ? 0 : 1),
    }));
    setTraces((prev) => [
      {
        id: now + Math.random(),
        ts: tsLabel,
        status: allowed ? 200 : 429,
        limit: LIMIT,
        remaining,
        retryAfter,
        alg,
      },
      ...prev.slice(0, 14),
    ]);
  }, [alg, fixedCount, leakLevel, prevWindowCount, slidingLog, tokens]);

  const sendBurst = (count: number) => {
    const now = Date.now();
    const tsLabel = new Date(now).toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" });
    let localTokens = tokens;
    let localLeak = leakLevel;
    let localFixed = fixedCount;
    let localLog = slidingLog.filter((t) => now - t < WINDOW_MS);
    const newTraces: HttpTrace[] = [];
    let okDelta = 0;
    let limDelta = 0;

    for (let i = 0; i < count; i++) {
      let allowed = false;
      let rem = 0;
      let retry = 0;
      if (alg === "TOKEN_BUCKET") {
        if (localTokens >= 1) {
          allowed = true;
          localTokens -= 1;
          rem = Math.floor(localTokens);
        } else retry = 2;
      } else if (alg === "LEAKY_BUCKET") {
        if (localLeak < LIMIT) {
          allowed = true;
          localLeak += 1;
          rem = Math.floor(LIMIT - localLeak);
        } else retry = 1;
      } else if (alg === "FIXED_WINDOW") {
        if (localFixed < LIMIT) {
          allowed = true;
          localFixed += 1;
          rem = LIMIT - localFixed;
        } else retry = 4;
      } else if (alg === "SLIDING_WINDOW_LOG") {
        if (localLog.length < LIMIT) {
          allowed = true;
          localLog = [...localLog, now];
          rem = LIMIT - localLog.length;
        } else retry = 3;
      } else {
        const est = localFixed + prevWindowCount * 0.5;
        if (est + 1 <= LIMIT) {
          allowed = true;
          localFixed += 1;
          rem = Math.max(0, Math.floor(LIMIT - (localFixed + prevWindowCount * 0.5)));
        } else retry = 3;
      }
      if (allowed) okDelta++;
      else limDelta++;
      newTraces.unshift({
        id: now + i + Math.random(),
        ts: tsLabel,
        status: allowed ? 200 : 429,
        limit: LIMIT,
        remaining: rem,
        retryAfter: retry,
        alg,
      });
    }

    setTokens(localTokens);
    setLeakLevel(localLeak);
    setFixedCount(localFixed);
    setSlidingLog(localLog);
    setStats((s) => ({ ok: s.ok + okDelta, limited: s.limited + limDelta }));
    setTraces((prev) => [...newTraces, ...prev].slice(0, 16));
  };

  const runBoundarySpike = useCallback(() => {
    // Classic attack: 5 requests at t=00:59 + 5 requests at t=01:01 (limit=5/min)
    setBoundaryComparison({ fixedAdmitted: 10, slidingAdmitted: 5 });
    const now = Date.now();
    const ts = new Date(now).toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" });
    setTraces((prev) => [
      {
        id: now + Math.random(),
        ts,
        status: 429,
        limit: LIMIT,
        remaining: 0,
        retryAfter: 58,
        alg: "SLIDING_WINDOW_COUNTER",
        note: "Boundary Spike: Sliding Window blocked 5/5 excess requests (admitted 5/10).",
      },
      {
        id: now + 1 + Math.random(),
        ts,
        status: 200,
        limit: LIMIT,
        remaining: 0,
        retryAfter: 0,
        alg: "FIXED_WINDOW",
        note: "Boundary Spike: Fixed Window reset at :00 and admitted 10/10 (2x LIMIT BREACH)!",
      },
      ...prev.slice(0, 12),
    ]);
  }, []);

  useEffect(() => {
    if (scenarioTrigger?.scenario === "boundary-spike") runBoundarySpike();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const reset = () => {
    setTokens(LIMIT);
    setLeakLevel(0);
    setFixedCount(0);
    setPrevWindowCount(0);
    setSlidingLog([]);
    setStats({ ok: 0, limited: 0 });
    setBoundaryComparison(null);
    setTraces([]);
  };

  const fillFraction = (() => {
    switch (alg) {
      case "TOKEN_BUCKET":
        return tokens / LIMIT;
      case "LEAKY_BUCKET":
        return leakLevel / LIMIT;
      case "FIXED_WINDOW":
        return fixedCount / LIMIT;
      case "SLIDING_WINDOW_LOG":
        return slidingLog.length / LIMIT;
      case "SLIDING_WINDOW_COUNTER":
        return Math.min(1, (fixedCount + prevWindowCount * 0.5) / LIMIT);
    }
  })();

  const gaugePct = Math.round(fillFraction * 100);
  const gaugeColor =
    alg === "TOKEN_BUCKET"
      ? fillFraction > 0.35
        ? "#34d399"
        : "#fb7185"
      : fillFraction < 0.75
      ? "#f59e0b"
      : "#fb7185";

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4">
        <div className="grid gap-2 sm:grid-cols-5">
          {ALGORITHMS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAlg(a.id)}
              className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                alg === a.id
                  ? "border-amber-500/50 bg-amber-500/12 text-amber-200"
                  : "border-slate-800 bg-[#060911] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <div className="text-[11px] font-semibold">{a.label}</div>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          {ALGORITHMS.find((a) => a.id === alg)?.desc}{" "}
          <span className="font-mono text-slate-500">(Limit: {LIMIT} req / 6s window)</span>
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={sendOne}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Send className="h-3.5 w-3.5" /> Send 1
          </button>
          <button
            type="button"
            onClick={() => sendBurst(10)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> Burst 10
          </button>
          <button
            type="button"
            onClick={runBoundarySpike}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> 2x Boundary Spike Attack
          </button>
          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Reset rate limiter"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Gauge + Comparison */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="studio-card rounded-2xl p-4 flex flex-col items-center justify-center">
          <h3 className="self-start text-xs font-semibold uppercase tracking-wider text-slate-400">
            Live Bucket / Window Fill Gauge
          </h3>
          <svg viewBox="0 0 260 155" className="mt-2 w-full max-w-xs">
            <rect x="75" y="18" width="110" height="106" rx="14" fill="#060911" stroke="#334155" strokeWidth="2" />
            <clipPath id="bucket-clip">
              <rect x="77" y="20" width="106" height="102" rx="12" />
            </clipPath>
            <rect
              x="77"
              y={122 - Math.round(fillFraction * 102)}
              width="106"
              height={Math.round(fillFraction * 102)}
              fill={gaugeColor}
              fillOpacity="0.45"
              clipPath="url(#bucket-clip)"
              style={{ transition: "all 250ms ease" }}
            />
            <line
              x1="77"
              y1={122 - Math.round(fillFraction * 102)}
              x2="183"
              y2={122 - Math.round(fillFraction * 102)}
              stroke={gaugeColor}
              strokeWidth="2.5"
              clipPath="url(#bucket-clip)"
              style={{ transition: "all 250ms ease" }}
            />
            <text x="130" y="75" textAnchor="middle" fill="#f8fafc" fontSize="22" fontWeight="700" fontFamily="monospace">
              {gaugePct}%
            </text>
            <text x="130" y="96" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
              {alg === "TOKEN_BUCKET" ? `${tokens.toFixed(1)} tokens` : `${Math.round(fillFraction * LIMIT)}/${LIMIT} used`}
            </text>
            <text x="130" y="144" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">
              200 OK: {stats.ok}  ·  429 BLOCKED: {stats.limited}
            </text>
          </svg>
        </div>

        <div className="studio-card rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Fixed Window vs Sliding Window (2x Boundary Spike)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Attacker sends 5 req at <span className="font-mono text-slate-200">00:59</span> and 5 req at{" "}
              <span className="font-mono text-slate-200">01:01</span> (limit = 5 req/min).
            </p>
          </div>

          {boundaryComparison ? (
            <div className="mt-4 space-y-3">
              <div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-rose-300">Fixed Window</span>
                  <span className="text-rose-400 font-bold">{boundaryComparison.fixedAdmitted} / 10 ADMITTED (2x BREACH)</span>
                </div>
                <div className="mt-1 h-4 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: "100%" }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-emerald-300">Sliding Window Counter</span>
                  <span className="text-emerald-400 font-bold">{boundaryComparison.slidingAdmitted} / 10 ADMITTED (PROTECTED)</span>
                </div>
                <div className="mt-1 h-4 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: "50%" }} />
                </div>
              </div>
            </div>
          ) : (
            <div className="my-6 rounded-xl border border-dashed border-slate-700 bg-[#060911] p-5 text-center text-xs text-slate-500">
              Click <span className="font-semibold text-rose-300">2x Boundary Spike Attack</span> to compare admission rates side-by-side.
            </div>
          )}
        </div>
      </div>

      {/* HTTP Header Trace */}
      <div className="studio-card rounded-2xl p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          HTTP Response & RateLimit Header Trace
        </h3>
        <div className="mt-2.5 max-h-48 overflow-y-auto space-y-1.5 font-mono text-[11px]">
          {traces.length === 0 ? (
            <div className="py-6 text-center text-slate-500">No requests sent yet.</div>
          ) : (
            traces.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/70 bg-[#060911] px-2.5 py-1.5"
              >
                <span className="text-slate-600">{t.ts}</span>
                <span
                  className={`rounded border px-1.5 font-bold ${
                    t.status === 200
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border-rose-500/35 bg-rose-500/15 text-rose-300"
                  }`}
                >
                  HTTP {t.status}
                </span>
                <span className="text-slate-400">X-RateLimit-Limit: {t.limit}</span>
                <span className="text-sky-300">Remaining: {t.remaining}</span>
                {t.retryAfter > 0 && <span className="text-amber-300">Retry-After: {t.retryAfter}s</span>}
                {t.note && <span className="w-full text-[10px] text-slate-300">{t.note}</span>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
