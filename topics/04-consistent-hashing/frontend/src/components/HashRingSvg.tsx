"use client";

import { useMemo, useState } from "react";
import type { RingLookupTrace, RingStateResponse } from "@/lib/types";
import { formatHash, shardColor } from "@/lib/api";

interface HashRingSvgProps {
  ring: RingStateResponse;
  trace: RingLookupTrace | null;
}

const CX = 240;
const CY = 240;
const R_RING = 166;
const R_VNODE = 166;
const R_SAMPLE = 132;
const R_ARC = 186;

function polar(angleDeg: number, radius: number) {
  // 0° at top (12 o'clock), advancing clockwise
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CX + radius * Math.cos(rad),
    y: CY + radius * Math.sin(rad),
  };
}

function clockwiseArcPath(startDeg: number, endDeg: number, radius: number): string {
  const s = ((startDeg % 360) + 360) % 360;
  const e = ((endDeg % 360) + 360) % 360;
  const delta = ((e - s) % 360 + 360) % 360;
  if (delta < 0.05) return "";
  const start = polar(s, radius);
  const end = polar(e, radius);
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function HashRingSvg({ ring, trace }: HashRingSvgProps) {
  const [hovered, setHovered] = useState<{
    title: string;
    detail: string;
    color: string;
  } | null>(null);

  const shardColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of ring.shards) {
      map[s.id] = shardColor(s.id, s.color);
    }
    return map;
  }, [ring.shards]);

  const vnodesToRender = useMemo(() => {
    // Cap rendered tick count slightly if very dense while keeping exact visual coverage
    return ring.virtualNodes.slice(0, 800);
  }, [ring.virtualNodes]);

  const activeTrace = trace ?? ring.lastLookupTrace;
  const showConsistentArc =
    activeTrace &&
    activeTrace.hashMode === "CONSISTENT_HASH" &&
    activeTrace.virtualNodeAngle !== null;

  const targetColor = activeTrace ? shardColor(activeTrace.targetNode, shardColorMap[activeTrace.targetNode]) : "#38bdf8";

  const keyPoint = activeTrace ? polar(activeTrace.angleDegrees, R_RING) : null;
  const vnodePoint =
    showConsistentArc && activeTrace.virtualNodeAngle !== null
      ? polar(activeTrace.virtualNodeAngle, R_RING)
      : null;

  const arcPath =
    showConsistentArc && activeTrace.virtualNodeAngle !== null
      ? clockwiseArcPath(activeTrace.angleDegrees, activeTrace.virtualNodeAngle, R_ARC)
      : "";

  const cardinalTicks = [0, 90, 180, 270];

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[460px]">
        <svg viewBox="0 0 480 480" className="h-auto w-full select-none">
          <defs>
            <radialGradient id="ringGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0f172a" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#090d16" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
            </radialGradient>
            <filter id="dotGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Background glow */}
          <circle cx={CX} cy={CY} r={210} fill="url(#ringGlow)" />

          {/* Outer guide ring */}
          <circle
            cx={CX}
            cy={CY}
            r={R_ARC}
            fill="none"
            stroke="#1e293b"
            strokeWidth={1}
            strokeDasharray="3 5"
          />

          {/* Main hash ring */}
          <circle
            cx={CX}
            cy={CY}
            r={R_RING}
            fill="none"
            stroke={ring.config.hashMode === "MODULO_HASH" ? "#f59e0b" : "#334155"}
            strokeOpacity={ring.config.hashMode === "MODULO_HASH" ? 0.55 : 0.9}
            strokeWidth={ring.config.hashMode === "MODULO_HASH" ? 3 : 4}
            strokeDasharray={ring.config.hashMode === "MODULO_HASH" ? "8 6" : undefined}
          />

          {/* Inner sample-key orbit */}
          <circle
            cx={CX}
            cy={CY}
            r={R_SAMPLE}
            fill="none"
            stroke="#1e293b"
            strokeWidth={1}
          />

          {/* Degree ticks & labels */}
          {cardinalTicks.map((deg) => {
            const inner = polar(deg, R_RING + 12);
            const outer = polar(deg, R_RING + 20);
            const labelPos = polar(deg, R_RING + 34);
            return (
              <g key={deg}>
                <line
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="#475569"
                  strokeWidth={1.5}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#64748b"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {deg}°
                </text>
              </g>
            );
          })}

          {/* Clockwise direction indicator */}
          <path
            d={clockwiseArcPath(16, 46, R_RING - 16)}
            fill="none"
            stroke="#334155"
            strokeWidth={1.2}
          />
          <text
            x={polar(31, R_RING - 26).x}
            y={polar(31, R_RING - 26).y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#475569"
            fontSize="9"
            fontFamily="var(--font-mono)"
          >
            CW ↻
          </text>

          {/* Sample key dots */}
          {ring.sampleKeyPositions.map((sample) => {
            const p = polar(sample.angleDegrees, R_SAMPLE);
            const c = shardColor(sample.shardId, shardColorMap[sample.shardId]);
            return (
              <circle
                key={sample.key}
                cx={p.x}
                cy={p.y}
                r={2.8}
                fill={c}
                fillOpacity={0.75}
                className="cursor-pointer transition-all hover:opacity-100"
                onMouseEnter={() =>
                  setHovered({
                    title: sample.key,
                    detail: `→ ${sample.shardId} · ${sample.angleDegrees.toFixed(1)}° · ${formatHash(sample.hashValue)}`,
                    color: c,
                  })
                }
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Virtual node markers on the ring */}
          {ring.config.hashMode === "CONSISTENT_HASH" &&
            vnodesToRender.map((vnode) => {
              const p1 = polar(vnode.angleDegrees, R_VNODE - 6);
              const p2 = polar(vnode.angleDegrees, R_VNODE + 6);
              const c = shardColor(vnode.nodeId, shardColorMap[vnode.nodeId]);
              const isPrimaryVnode = vnode.replicaIndex === 0;
              const isTargetVnode =
                showConsistentArc && activeTrace?.virtualNodeLabel === vnode.label;
              return (
                <g
                  key={vnode.label}
                  className="cursor-pointer"
                  onMouseEnter={() =>
                    setHovered({
                      title: vnode.label,
                      detail: `${vnode.nodeId} · ${vnode.angleDegrees.toFixed(1)}° · ${formatHash(vnode.hashValue)}`,
                      color: c,
                    })
                  }
                  onMouseLeave={() => setHovered(null)}
                >
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={c}
                    strokeWidth={isTargetVnode ? 4 : isPrimaryVnode ? 3 : 2}
                    strokeLinecap="round"
                    strokeOpacity={isTargetVnode ? 1 : isPrimaryVnode ? 1 : 0.72}
                  />
                  {(isPrimaryVnode || isTargetVnode) && (
                    <circle
                      cx={polar(vnode.angleDegrees, R_VNODE).x}
                      cy={polar(vnode.angleDegrees, R_VNODE).y}
                      r={isTargetVnode ? 6.5 : 4}
                      fill={c}
                      stroke="#090d16"
                      strokeWidth={1.5}
                      filter={isTargetVnode ? "url(#dotGlow)" : undefined}
                    />
                  )}
                </g>
              );
            })}

          {/* Clockwise lookup walk arc */}
          {showConsistentArc && arcPath && (
            <path
              d={arcPath}
              fill="none"
              stroke={targetColor}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray="8 5"
              className="animate-flow-dash"
              filter="url(#dotGlow)"
            />
          )}

          {/* Routed key connector lines & marker */}
          {activeTrace && keyPoint && (
            <g>
              <line
                x1={CX}
                y1={CY}
                x2={keyPoint.x}
                y2={keyPoint.y}
                stroke={targetColor}
                strokeWidth={1}
                strokeOpacity={0.35}
                strokeDasharray="3 3"
              />
              {showConsistentArc && vnodePoint && (
                <circle
                  cx={vnodePoint.x}
                  cy={vnodePoint.y}
                  r={9}
                  fill="none"
                  stroke={targetColor}
                  strokeWidth={2}
                  strokeOpacity={0.85}
                />
              )}
              <circle
                cx={keyPoint.x}
                cy={keyPoint.y}
                r={7}
                fill="#f8fafc"
                stroke={targetColor}
                strokeWidth={3}
                filter="url(#dotGlow)"
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHovered({
                    title: `Key: ${activeTrace.effectiveKey}`,
                    detail: `→ ${activeTrace.targetNode} · ${activeTrace.angleDegrees.toFixed(1)}° · walk ${activeTrace.clockwiseWalk.toFixed(1)}°${activeTrace.wrappedAround ? " (wrap)" : ""}`,
                    color: targetColor,
                  })
                }
                onMouseLeave={() => setHovered(null)}
              />
            </g>
          )}

          {/* Center readout */}
          <g>
            <circle
              cx={CX}
              cy={CY}
              r={76}
              fill="#0f172a"
              fillOpacity={0.92}
              stroke="#1e293b"
              strokeWidth={1.5}
            />
            {hovered ? (
              <>
                <text
                  x={CX}
                  y={CY - 12}
                  textAnchor="middle"
                  fill={hovered.color}
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  {hovered.title.length > 18
                    ? `${hovered.title.slice(0, 17)}…`
                    : hovered.title}
                </text>
                <text
                  x={CX}
                  y={CY + 8}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                >
                  {hovered.detail.length > 28
                    ? `${hovered.detail.slice(0, 27)}…`
                    : hovered.detail}
                </text>
              </>
            ) : (
              <>
                <text
                  x={CX}
                  y={CY - 22}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontWeight="600"
                  letterSpacing="0.08em"
                >
                  {ring.config.hashMode === "MODULO_HASH" ? "MODULO MODE" : "HASH RING"}
                </text>
                <text
                  x={CX}
                  y={CY + 4}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="24"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {ring.activeNodes.length} nodes
                </text>
                <text
                  x={CX}
                  y={CY + 24}
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                >
                  {ring.virtualNodes.length} vnodes
                </text>
                {activeTrace && (
                  <text
                    x={CX}
                    y={CY + 42}
                    textAnchor="middle"
                    fill={targetColor}
                    fontSize="10"
                    fontFamily="var(--font-mono)"
                  >
                    last → {activeTrace.targetNode}
                  </text>
                )}
              </>
            )}
          </g>
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
        {ring.shards.map((shard) => {
          const c = shardColor(shard.id, shard.color);
          return (
            <div key={shard.id} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: shard.active ? c : "#334155" }}
              />
              <span className={shard.active ? "font-mono text-slate-200" : "font-mono text-slate-500 line-through"}>
                {shard.id}
              </span>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                ({shard.keyCount})
              </span>
            </div>
          );
        })}
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-sky-400 bg-white" />
          <span>Routed Key</span>
        </div>
      </div>
    </div>
  );
}
