"use client";

import { NODE_COLORS } from "@/lib/constants";
import type { CircuitState, LoadBalancingAlgorithm, NodeDto } from "@/lib/types";

interface TopologyDiagramProps {
  nodes: NodeDto[];
  algorithm: LoadBalancingAlgorithm;
  activeNodeId: string | null;
  lastClientIp: string;
  lastLatencyMs: number | null;
  stickySessionsEnabled: boolean;
  circuitBreakerEnabled: boolean;
}

function circuitBadgeColors(state: CircuitState) {
  if (state === "OPEN") {
    return { fill: "rgba(244,63,94,0.2)", stroke: "#f43f5e", text: "#fda4af" };
  }
  if (state === "HALF_OPEN") {
    return { fill: "rgba(245,158,11,0.2)", stroke: "#f59e0b", text: "#fcd34d" };
  }
  return { fill: "rgba(16,185,129,0.16)", stroke: "#10b981", text: "#6ee7b7" };
}

export function TopologyDiagram({
  nodes,
  algorithm,
  activeNodeId,
  lastClientIp,
  lastLatencyMs,
  stickySessionsEnabled,
  circuitBreakerEnabled,
}: TopologyDiagramProps) {
  const displayNodes = nodes.slice(0, 3);
  const yPositions = [58, 155, 252];

  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Live Routing Topology
          </h2>
          <p className="font-mono text-[11px] text-slate-500">
            Clients → Spring Cloud Load Balancer → 3 Nginx Upstream Containers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-300">
            {algorithm}
          </span>
          {activeNodeId ? (
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
              Last route: {activeNodeId}
              {lastLatencyMs !== null ? ` (${lastLatencyMs}ms)` : ""}
            </span>
          ) : null}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 920 310"
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="Load Balancer Architecture Diagram"
        >
          <defs>
            <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#1e293b"
                strokeWidth="0.5"
                opacity="0.45"
              />
            </pattern>
            <filter id="glowSky" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect width="920" height="310" rx="12" fill="url(#grid)" />

          {/* Client -> LB route line */}
          <path
            d="M 195 155 L 330 155"
            fill="none"
            stroke="#38bdf8"
            strokeWidth={activeNodeId ? "3" : "2"}
            strokeDasharray="6 6"
            className="animate-flow-dash"
            filter="url(#glowSky)"
          />

          {/* LB -> Redis sticky session dashed link */}
          <path
            d="M 445 208 L 445 248"
            fill="none"
            stroke={stickySessionsEnabled ? "#22d3ee" : "#334155"}
            strokeWidth="1.8"
            strokeDasharray="4 4"
            className={stickySessionsEnabled ? "animate-flow-dash-slow" : ""}
          />

          {/* LB -> Node lines */}
          {displayNodes.map((node, idx) => {
            const targetY = yPositions[idx] ?? 155;
            const palette = NODE_COLORS[node.id] ?? NODE_COLORS["node-1"];
            const isActive = activeNodeId === node.id;
            const isDown = !node.healthy || node.circuitState === "OPEN";
            const d = `M 560 155 C 625 155, 610 ${targetY}, 660 ${targetY}`;
            return (
              <g key={`link-${node.id}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={isDown ? "#475569" : palette.stroke}
                  strokeOpacity={isDown ? 0.35 : isActive ? 0.95 : 0.38}
                  strokeWidth={isActive ? 3.5 : 2}
                  strokeDasharray={isDown ? "3 7" : "6 6"}
                  className={isDown ? "" : isActive ? "animate-flow-dash" : "animate-flow-dash-slow"}
                />
                {isActive && !isDown ? (
                  <circle r="5" fill={palette.stroke} filter="url(#glowSky)">
                    <animateMotion dur="0.7s" repeatCount="indefinite" path={d} />
                  </circle>
                ) : null}
              </g>
            );
          })}

          {/* Clients Box */}
          <g transform="translate(30, 102)">
            <rect
              width="165"
              height="106"
              rx="12"
              fill="#0f172a"
              stroke="#38bdf8"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <text
              x="82"
              y="28"
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="12"
              fontWeight="700"
              fontFamily="monospace"
            >
              HTTP CLIENTS
            </text>
            <text
              x="82"
              y="50"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="monospace"
            >
              Last IP: {lastClientIp}
            </text>
            <rect x="22" y="64" width="121" height="24" rx="6" fill="#020617" stroke="#1e293b" />
            <text
              x="82"
              y="80"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="10"
              fontFamily="monospace"
            >
              POST /proxy/request
            </text>
          </g>

          {/* Load Balancer Box */}
          <g transform="translate(330, 96)">
            <rect
              width="230"
              height="112"
              rx="14"
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <text
              x="115"
              y="26"
              textAnchor="middle"
              fill="#38bdf8"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              SPRING CLOUD LOAD BALANCER
            </text>
            <text
              x="115"
              y="46"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="11"
              fontWeight="600"
              fontFamily="monospace"
            >
              {algorithm}
            </text>
            <rect x="18" y="60" width="194" height="20" rx="5" fill="#1e293b" />
            <text
              x="115"
              y="74"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Resilience4j CB: {circuitBreakerEnabled ? "ENABLED" : "BYPASSED"}
            </text>
            <text
              x="115"
              y="98"
              textAnchor="middle"
              fill="#64748b"
              fontSize="9.5"
              fontFamily="monospace"
            >
              localhost:8083 · Auto-failover retry (max 3)
            </text>
          </g>

          {/* Redis Sticky Session Box */}
          <g transform="translate(362, 248)">
            <rect
              width="166"
              height="44"
              rx="10"
              fill="#0f172a"
              stroke={stickySessionsEnabled ? "#22d3ee" : "#334155"}
              strokeWidth="1.4"
            />
            <text
              x="83"
              y="19"
              textAnchor="middle"
              fill={stickySessionsEnabled ? "#67e8f9" : "#64748b"}
              fontSize="10.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              REDIS STICKY MAP
            </text>
            <text
              x="83"
              y="34"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="9.5"
              fontFamily="monospace"
            >
              :6383 · {stickySessionsEnabled ? "PINNING ACTIVE" : "DISABLED"}
            </text>
          </g>

          {/* 3 Upstream Nginx Nodes */}
          {displayNodes.map((node, idx) => {
            const centerY = yPositions[idx] ?? 155;
            const topY = centerY - 38;
            const palette = NODE_COLORS[node.id] ?? NODE_COLORS["node-1"];
            const cb = circuitBadgeColors(node.circuitState);
            const isActive = activeNodeId === node.id;
            const isHealthy = node.healthy;

            return (
              <g key={node.id} transform={`translate(660, ${topY})`}>
                <rect
                  width="232"
                  height="76"
                  rx="11"
                  fill="#0f172a"
                  stroke={isHealthy ? palette.stroke : "#f43f5e"}
                  strokeWidth={isActive ? 2.4 : 1.4}
                  strokeOpacity={isHealthy ? (isActive ? 1 : 0.65) : 0.8}
                />
                {/* Status Dot */}
                <circle
                  cx="16"
                  cy="21"
                  r="4.5"
                  fill={isHealthy ? palette.stroke : "#f43f5e"}
                />
                <text
                  x="28"
                  y="25"
                  fill="#f1f5f9"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {node.id} :{node.port}
                </text>

                {/* CB Badge */}
                <rect
                  x="150"
                  y="11"
                  width="70"
                  height="18"
                  rx="9"
                  fill={cb.fill}
                  stroke={cb.stroke}
                  strokeWidth="1"
                />
                <text
                  x="185"
                  y="23"
                  textAnchor="middle"
                  fill={cb.text}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {node.circuitState}
                </text>

                {/* Metrics line */}
                <text
                  x="16"
                  y="46"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  w={node.weight} · delay={node.artificialDelayMs}ms · err={node.errorRatePercent}%
                </text>
                <text
                  x="16"
                  y="63"
                  fill={isHealthy ? "#cbd5e1" : "#fda4af"}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {isHealthy
                    ? `req=${node.totalRequests} · conn=${node.activeConnections} · avg=${node.avgLatencyMs}ms`
                    : node.simulatedDown
                    ? "SIMULATED DOWN (excluded)"
                    : "CONTAINER UNREACHABLE"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
