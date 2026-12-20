"use client";

import type {
  LockConfigDto,
  LockStateResponse,
  NodeHealthStatus,
  OperationTrace,
  WorkerSession,
} from "@/lib/types";

interface QuorumDiagramProps {
  config: LockConfigDto | null;
  nodes: NodeHealthStatus[];
  lockState: LockStateResponse | null;
  workerA: WorkerSession;
  workerB: WorkerSession;
  lastTrace: OperationTrace | null;
  resourceKey: string;
}

export function QuorumDiagram({
  config,
  nodes,
  lockState,
  workerA,
  workerB,
  lastTrace,
  resourceKey,
}: QuorumDiagramProps) {
  const mode = config?.mode ?? "REDLOCK_QUORUM";
  const fencingOn = config?.fencingTokensEnabled ?? true;
  const fullKey = resourceKey.startsWith("lock:")
    ? resourceKey
    : `lock:${resourceKey}`;

  const redisNodes: NodeHealthStatus[] = [1, 2, 3].map((idx) => {
    const found = nodes.find((n) => n.index === idx);
    return (
      found ?? {
        index: idx,
        name: `redis-${idx}`,
        host: "localhost",
        port: 6390 + idx,
        reachable: false,
        partitioned: false,
        up: false,
        error: null,
      }
    );
  });

  const activeActor = lastTrace?.actor ?? null;
  const isWriteTrace = lastTrace?.kind === "WRITE";
  const writeBlocked = isWriteTrace && !lastTrace.ok;

  const nodeY = [66, 150, 234];

  const getNodeHoldInfo = (nodeIndex: number) => {
    const stateNode = lockState?.nodes?.find((n) => n.index === nodeIndex);
    const match = stateNode?.locks?.find((l) => l.key === fullKey);
    if (!match) return null;
    const owner = match.value.split(":")[0] ?? match.value;
    return { owner, pttlMs: match.pttlMs };
  };

  const getNodeLastResult = (nodeIndex: number) =>
    lastTrace?.nodeResults?.find((r) => r.index === nodeIndex) ?? null;

  const currentResource = lockState?.resources?.find(
    (r) => r.resourceKey === resourceKey
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1120] p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live Quorum &amp; Fencing Topology
          </h3>
          <p className="text-[11px] text-slate-500">
            Resource: <span className="font-mono text-sky-400">{fullKey}</span>
            {" · "}
            {mode === "REDLOCK_QUORUM"
              ? "Quorum requires >= 2 of 3 Redis nodes"
              : "SINGLE_NODE uses redis-1 only (no quorum tolerance)"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Up / Granted
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Partitioned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Denied / Blocked
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Fencing Gate
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 880 300"
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="Worker A and Worker B connected to 3 Redis nodes with quorum gate and PostgreSQL fencing gate"
        >
          <defs>
            <marker
              id="arrow-slate"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-sky"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
            <marker
              id="arrow-emerald"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
            </marker>
            <marker
              id="arrow-amber"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
            </marker>
            <marker
              id="arrow-rose"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
            </marker>
          </defs>

          {/* Subtle group frames */}
          <rect
            x="295"
            y="18"
            width="235"
            height="264"
            rx="16"
            fill="#0f172a"
            fillOpacity="0.55"
            stroke="#1e293b"
            strokeDasharray="5 5"
          />
          <text
            x="412"
            y="34"
            textAnchor="middle"
            className="fill-slate-400 font-mono text-[10px]"
          >
            {mode === "REDLOCK_QUORUM"
              ? "REDIS CLUSTER · QUORUM ≥ 2/3"
              : "SINGLE NODE MODE · redis-1 ONLY"}
          </text>

          {/* Paths: Workers -> Redis Nodes */}
          {redisNodes.map((node, idx) => {
            const y = nodeY[idx];
            const unusedSingle = mode === "SINGLE_NODE" && node.index !== 1;
            const lastRes = getNodeLastResult(node.index);

            const drawEdge = (
              worker: "worker-A" | "worker-B",
              startY: number
            ) => {
              const isHighlighted =
                !isWriteTrace &&
                activeActor === worker &&
                !unusedSingle &&
                lastRes !== null;
              const stroke = unusedSingle
                ? "#1e293b"
                : node.partitioned
                  ? "#f59e0b"
                  : isHighlighted
                    ? lastRes.success
                      ? "#10b981"
                      : "#f43f5e"
                    : "#334155";
              const marker = unusedSingle
                ? "url(#arrow-slate)"
                : node.partitioned
                  ? "url(#arrow-amber)"
                  : isHighlighted
                    ? lastRes.success
                      ? "url(#arrow-emerald)"
                      : "url(#arrow-rose)"
                    : "url(#arrow-slate)";
              return (
                <g key={`${worker}-${node.index}`}>
                  <path
                    d={`M 185 ${startY} C 240 ${startY}, 255 ${y}, 312 ${y}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 2.4 : 1.5}
                    strokeDasharray={
                      node.partitioned || isHighlighted ? "6 4" : unusedSingle ? "3 5" : undefined
                    }
                    className={
                      isHighlighted && !node.partitioned
                        ? "animate-flow-dash"
                        : undefined
                    }
                    opacity={unusedSingle ? 0.35 : 0.9}
                    markerEnd={marker}
                  />
                  {node.partitioned && worker === "worker-A" && (
                    <text
                      x="252"
                      y={(startY + y) / 2 - 4}
                      textAnchor="middle"
                      className="fill-amber-400 font-mono text-[9px] font-semibold"
                    >
                      ✕ PARTITION
                    </text>
                  )}
                </g>
              );
            };

            return (
              <g key={`edges-${node.index}`}>
                {drawEdge("worker-A", 92)}
                {drawEdge("worker-B", 208)}
              </g>
            );
          })}

          {/* Paths: Redis Nodes -> Postgres Fencing Gate */}
          {redisNodes.map((node, idx) => {
            const y = nodeY[idx];
            const unusedSingle = mode === "SINGLE_NODE" && node.index !== 1;
            const hold = getNodeHoldInfo(node.index);
            const activeHold = Boolean(hold) && !unusedSingle;
            const stroke = unusedSingle
              ? "#1e293b"
              : isWriteTrace
                ? writeBlocked
                  ? "#f43f5e"
                  : "#38bdf8"
                : activeHold
                  ? "#10b981"
                  : "#334155";
            return (
              <path
                key={`pg-edge-${node.index}`}
                d={`M 512 ${y} C 562 ${y}, 575 150, 622 150`}
                fill="none"
                stroke={stroke}
                strokeWidth={isWriteTrace || activeHold ? 2.2 : 1.4}
                strokeDasharray={isWriteTrace ? "6 4" : unusedSingle ? "3 5" : undefined}
                className={isWriteTrace ? "animate-flow-dash" : undefined}
                opacity={unusedSingle ? 0.3 : 0.88}
                markerEnd={
                  isWriteTrace
                    ? writeBlocked
                      ? "url(#arrow-rose)"
                      : "url(#arrow-sky)"
                    : activeHold
                      ? "url(#arrow-emerald)"
                      : "url(#arrow-slate)"
                }
              />
            );
          })}

          {/* Fencing token bypass arc label for writes */}
          {isWriteTrace && (
            <text
              x="570"
              y="112"
              textAnchor="middle"
              className={`font-mono text-[9.5px] font-semibold ${
                writeBlocked ? "fill-rose-300" : "fill-sky-300"
              }`}
            >
              {lastTrace.actor} · tok={lastTrace.fencingToken ?? "?"}
            </text>
          )}

          {/* Worker A Box */}
          <g transform="translate(20, 52)">
            <rect
              width="165"
              height="80"
              rx="12"
              fill={workerA.lockValue ? "#064e3b" : "#0f172a"}
              fillOpacity={workerA.lockValue ? "0.28" : "0.95"}
              stroke={
                activeActor === "worker-A"
                  ? lastTrace?.ok
                    ? "#10b981"
                    : "#f43f5e"
                  : workerA.lockValue
                    ? "#10b981"
                    : "#334155"
              }
              strokeWidth={activeActor === "worker-A" ? 2.2 : 1.4}
            />
            <circle
              cx="18"
              cy="22"
              r="5"
              fill={workerA.lockValue ? "#10b981" : "#38bdf8"}
            />
            <text
              x="30"
              y="26"
              className="fill-slate-100 font-mono text-[12px] font-semibold"
            >
              Worker A
            </text>
            <text x="16" y="47" className="fill-slate-400 font-mono text-[10px]">
              {workerA.lockValue
                ? `Lease: ${workerA.resourceKey}`
                : "No local lease"}
            </text>
            <text
              x="16"
              y="64"
              className={`font-mono text-[10px] ${
                workerA.fencingToken !== null ? "fill-sky-300" : "fill-slate-500"
              }`}
            >
              {workerA.fencingToken !== null
                ? `Fencing Token: #${workerA.fencingToken}`
                : "Token: —"}
            </text>
          </g>

          {/* Worker B Box */}
          <g transform="translate(20, 168)">
            <rect
              width="165"
              height="80"
              rx="12"
              fill={workerB.lockValue ? "#064e3b" : "#0f172a"}
              fillOpacity={workerB.lockValue ? "0.28" : "0.95"}
              stroke={
                activeActor === "worker-B"
                  ? lastTrace?.ok
                    ? "#10b981"
                    : "#f43f5e"
                  : workerB.lockValue
                    ? "#10b981"
                    : "#334155"
              }
              strokeWidth={activeActor === "worker-B" ? 2.2 : 1.4}
            />
            <circle
              cx="18"
              cy="22"
              r="5"
              fill={workerB.lockValue ? "#10b981" : "#a78bfa"}
            />
            <text
              x="30"
              y="26"
              className="fill-slate-100 font-mono text-[12px] font-semibold"
            >
              Worker B
            </text>
            <text x="16" y="47" className="fill-slate-400 font-mono text-[10px]">
              {workerB.lockValue
                ? `Lease: ${workerB.resourceKey}`
                : "No local lease"}
            </text>
            <text
              x="16"
              y="64"
              className={`font-mono text-[10px] ${
                workerB.fencingToken !== null ? "fill-violet-300" : "fill-slate-500"
              }`}
            >
              {workerB.fencingToken !== null
                ? `Fencing Token: #${workerB.fencingToken}`
                : "Token: —"}
            </text>
          </g>

          {/* 3 Redis Nodes */}
          {redisNodes.map((node, idx) => {
            const y = nodeY[idx];
            const unusedSingle = mode === "SINGLE_NODE" && node.index !== 1;
            const hold = getNodeHoldInfo(node.index);
            const lastRes = getNodeLastResult(node.index);

            const borderColor = node.partitioned
              ? "#f59e0b"
              : !node.reachable && !node.partitioned
                ? "#f43f5e"
                : unusedSingle
                  ? "#1e293b"
                  : hold
                    ? "#10b981"
                    : lastRes && !lastRes.success
                      ? "#f43f5e"
                      : "#334155";

            const statusLabel = node.partitioned
              ? "PARTITIONED"
              : node.up
                ? hold
                  ? `HELD · ${hold.owner}`
                  : "FREE"
                : "DOWN";

            const statusFill = node.partitioned
              ? "#fbbf24"
              : node.up
                ? hold
                  ? "#34d399"
                  : "#94a3b8"
                : "#fb7185";

            return (
              <g
                key={node.index}
                transform={`translate(314, ${y - 31})`}
                opacity={unusedSingle ? 0.42 : 1}
              >
                <rect
                  width="198"
                  height="62"
                  rx="11"
                  fill={
                    node.partitioned
                      ? "#451a03"
                      : hold
                        ? "#064e3b"
                        : "#0f172a"
                  }
                  fillOpacity={node.partitioned || hold ? "0.35" : "0.95"}
                  stroke={borderColor}
                  strokeWidth={node.partitioned || hold ? 2 : 1.3}
                />
                <text
                  x="14"
                  y="24"
                  className="fill-slate-100 font-mono text-[12px] font-semibold"
                >
                  {node.name}
                </text>
                <text
                  x="184"
                  y="24"
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  :{node.port}
                </text>
                <text
                  x="14"
                  y="45"
                  fill={statusFill}
                  className="font-mono text-[10px] font-medium"
                >
                  {unusedSingle ? "BYPASSED (SINGLE_NODE)" : statusLabel}
                </text>
                {hold && !node.partitioned && !unusedSingle && (
                  <text
                    x="184"
                    y="45"
                    textAnchor="end"
                    className="fill-emerald-300 font-mono text-[10px] tabular-nums"
                  >
                    {hold.pttlMs}ms
                  </text>
                )}
              </g>
            );
          })}

          {/* PostgreSQL Fencing Gate */}
          <g transform="translate(626, 62)">
            <rect
              width="234"
              height="176"
              rx="14"
              fill={
                writeBlocked
                  ? "#4c0519"
                  : fencingOn
                    ? "#0c4a6e"
                    : "#451a03"
              }
              fillOpacity="0.28"
              stroke={
                writeBlocked
                  ? "#f43f5e"
                  : fencingOn
                    ? "#38bdf8"
                    : "#f59e0b"
              }
              strokeWidth="2"
            />
            <rect
              x="14"
              y="14"
              width="206"
              height="28"
              rx="7"
              fill={fencingOn ? "#0369a1" : "#92400e"}
              fillOpacity="0.35"
              stroke={fencingOn ? "#38bdf8" : "#f59e0b"}
              strokeWidth="1"
            />
            <text
              x="117"
              y="32"
              textAnchor="middle"
              className={`font-mono text-[10.5px] font-semibold ${
                fencingOn ? "fill-sky-200" : "fill-amber-200"
              }`}
            >
              {fencingOn
                ? "FENCING GATE: ON"
                : "FENCING GATE: OFF (UNSAFE)"}
            </text>

            <text
              x="117"
              y="66"
              textAnchor="middle"
              className="fill-slate-100 font-mono text-[12.5px] font-semibold"
            >
              PostgreSQL 16
            </text>
            <text
              x="117"
              y="84"
              textAnchor="middle"
              className="fill-slate-400 font-mono text-[10px]"
            >
              protected_resources
            </text>

            <line
              x1="20"
              y1="96"
              x2="214"
              y2="96"
              stroke="#1e293b"
              strokeWidth="1"
            />

            <text x="18" y="116" className="fill-slate-400 font-mono text-[10px]">
              last_token:
            </text>
            <text
              x="216"
              y="116"
              textAnchor="end"
              className="fill-sky-300 font-mono text-[11px] font-semibold tabular-nums"
            >
              {currentResource ? `#${currentResource.lastFencingToken}` : "none"}
            </text>

            <text x="18" y="136" className="fill-slate-400 font-mono text-[10px]">
              last_owner:
            </text>
            <text
              x="216"
              y="136"
              textAnchor="end"
              className="fill-slate-200 font-mono text-[10.5px]"
            >
              {currentResource ? currentResource.lastOwner : "—"}
            </text>

            <text x="18" y="158" className="fill-slate-500 font-mono text-[9.5px]">
              {writeBlocked
                ? "Last write: REJECTED (409 STALE)"
                : isWriteTrace && lastTrace.ok
                  ? "Last write: COMMITTED (200 OK)"
                  : "Rule: token >= last_fencing_token"}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
