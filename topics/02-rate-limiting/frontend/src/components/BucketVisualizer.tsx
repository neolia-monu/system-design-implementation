"use client";

import type { RateLimitConfig, RateLimitDecisionResponse } from "@/lib/types";

interface BucketVisualizerProps {
  config: RateLimitConfig;
  lastDecision: RateLimitDecisionResponse | null;
}

export function BucketVisualizer({ config, lastDecision }: BucketVisualizerProps) {
  const sameAlgo = lastDecision?.algorithm === config.algorithm;
  const remaining = sameAlgo ? lastDecision.remaining : config.capacity;
  const limit = sameAlgo ? lastDecision.limit : config.capacity;
  const ratio = limit > 0 ? Math.max(0, Math.min(1, remaining / limit)) : 0;
  const usedRatio = 1 - ratio;
  const isDenied = sameAlgo && !lastDecision.allowed && !lastDecision.bypassed;
  const isBypassed = sameAlgo && lastDecision.bypassed;

  const isBucket = config.algorithm === "TOKEN_BUCKET" || config.algorithm === "LEAKY_BUCKET";
  const isLeaky = config.algorithm === "LEAKY_BUCKET";

  // Bucket fill: Token bucket shows available tokens; Leaky bucket shows queued water level.
  const fillRatio = isLeaky ? usedRatio : ratio;
  const fillHeight = Math.round(fillRatio * 124);
  const fillY = 160 - fillHeight;
  const fillColor = isBypassed
    ? "#f59e0b"
    : isLeaky
      ? fillRatio > 0.8
        ? "#f43f5e"
        : "#2dd4bf"
      : ratio < 0.2
        ? "#f43f5e"
        : "#38bdf8";

  const slotCount = Math.min(12, Math.max(4, limit));
  const usedSlots = Math.round(usedRatio * slotCount);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live State Visualizer
          </h3>
          <p className="text-[11px] text-slate-500">
            {isBucket
              ? isLeaky
                ? `Queue drains steadily at ${config.refillRatePerSecond}/s`
                : `Tokens refill at ${config.refillRatePerSecond}/s up to ${config.capacity}`
              : `${config.algorithm.replaceAll("_", " ")} · ${config.windowSeconds}s window`}
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
            isBypassed
              ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
              : isDenied
                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
          }`}
        >
          {isBypassed ? "BYPASSED" : isDenied ? "429 THROTTLED" : `${remaining}/${limit} LEFT`}
        </span>
      </div>

      {isBucket ? (
        <svg viewBox="0 0 360 190" className="h-44 w-full" role="img" aria-label="Bucket rate limiter state">
          <defs>
            <linearGradient id="bucketFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fillColor} stopOpacity="0.85" />
              <stop offset="100%" stopColor={fillColor} stopOpacity="0.35" />
            </linearGradient>
            <clipPath id="bucketClip">
              <rect x="122" y="34" width="116" height="128" rx="10" />
            </clipPath>
          </defs>

          {/* Incoming arrow */}
          <path d="M52 68 L112 68" stroke="#64748b" strokeWidth="2" strokeDasharray="4 4" />
          <polygon points="114,68 106,63 106,73" fill="#64748b" />
          <text x="20" y="64" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {isLeaky ? "Requests" : "Refill"}
          </text>
          <text x="20" y="79" fill="#38bdf8" fontSize="10" fontFamily="monospace">
            {isLeaky ? "+1 cost" : `+${config.refillRatePerSecond}/s`}
          </text>

          {/* Bucket shell */}
          <rect
            x="120"
            y="32"
            width="120"
            height="132"
            rx="12"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="2"
          />

          {/* Liquid level */}
          <g clipPath="url(#bucketClip)">
            <rect
              x="122"
              y={fillY}
              width="116"
              height={fillHeight + 4}
              fill="url(#bucketFill)"
              style={{ transition: "y 280ms ease, height 280ms ease" }}
            />
            <line
              x1="122"
              y1={fillY}
              x2="238"
              y2={fillY}
              stroke={fillColor}
              strokeWidth="2"
              opacity={fillHeight > 0 ? 1 : 0}
            />
          </g>

          {/* Center readout */}
          <text x="180" y="96" textAnchor="middle" fill="#f8fafc" fontSize="22" fontWeight="700" fontFamily="monospace">
            {isLeaky ? `${limit - remaining}/${limit}` : `${remaining}/${limit}`}
          </text>
          <text x="180" y="114" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {isLeaky ? "queued" : "tokens"}
          </text>

          {/* Outgoing arrow */}
          <path d="M248 122 L306 122" stroke={isDenied ? "#f43f5e" : "#10b981"} strokeWidth="2" />
          <polygon points="310,122 301,117 301,127" fill={isDenied ? "#f43f5e" : "#10b981"} />
          <text x="252" y="109" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {isLeaky ? `Drain ${config.refillRatePerSecond}/s` : isDenied ? "Reject 429" : "Allow 200"}
          </text>

          <text x="180" y="180" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">
            cap={limit} · state={isLeaky ? "water" : "tokens"} stored in Redis HASH
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 360 190" className="h-44 w-full" role="img" aria-label="Window rate limiter timeline">
          {/* Window container */}
          <rect x="24" y="42" width="312" height="92" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <text x="34" y="34" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            {config.algorithm === "FIXED_WINDOW"
              ? "Discrete Aligned Window"
              : config.algorithm === "SLIDING_WINDOW_LOG"
                ? "Rolling ZSET Timestamp Log"
                : "Weighted Prev + Current Window"}
          </text>
          <text x="326" y="34" textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
            window={config.windowSeconds}s
          </text>

          {/* Request slot bars */}
          {Array.from({ length: slotCount }).map((_, idx) => {
            const gap = 6;
            const totalW = 284;
            const barW = (totalW - gap * (slotCount - 1)) / slotCount;
            const x = 38 + idx * (barW + gap);
            const active = idx < usedSlots;
            const color = active ? (isDenied && idx === usedSlots - 1 ? "#f43f5e" : "#38bdf8") : "#1e293b";
            return (
              <rect
                key={idx}
                x={x}
                y={active ? 62 : 96}
                width={barW}
                height={active ? 54 : 20}
                rx="4"
                fill={color}
                style={{ transition: "all 220ms ease" }}
              />
            );
          })}

          {/* Legend */}
          <rect x="28" y="148" width="10" height="10" rx="2" fill="#38bdf8" />
          <text x="44" y="157" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            Used ({limit - remaining})
          </text>
          <rect x="128" y="148" width="10" height="10" rx="2" fill="#1e293b" stroke="#334155" />
          <text x="144" y="157" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            Remaining ({remaining})
          </text>
          <text x="332" y="157" textAnchor="end" fill={config.algorithm === "FIXED_WINDOW" ? "#f59e0b" : "#34d399"} fontSize="10" fontFamily="monospace">
            {config.algorithm === "FIXED_WINDOW" ? "Boundary: 2x risk" : "Boundary safe"}
          </text>
        </svg>
      )}
    </div>
  );
}
