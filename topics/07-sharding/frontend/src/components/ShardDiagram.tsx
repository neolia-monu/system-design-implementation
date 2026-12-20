"use client";

import { NODE_ACCENT, NODE_PORTS, PRIMARY_SHARDS, REPLICA_ID, STRATEGY_META } from "@/lib/constants";
import type { DiagramHighlight, LabConfig, ShardsOverviewResponse } from "@/lib/types";

interface ShardDiagramProps {
  config: LabConfig;
  overview: ShardsOverviewResponse | null;
  highlight: DiagramHighlight;
}

const SHARD_Y: Record<string, number> = {
  "shard-0": 62,
  "shard-1": 150,
  "shard-2": 238,
};

export function ShardDiagram({ config, overview, highlight }: ShardDiagramProps) {
  const replicaCount = overview?.replicaRowCount ?? 0;
  const pendingCount = overview?.pendingReplicationCount ?? 0;
  const replicaStatus = overview?.replica?.status ?? "UNKNOWN";
  const shardMap = new Map(overview?.shards.map((s) => [s.shardId, s]) ?? []);

  const isScatter = highlight.mode === "scatter";
  const isReplicaRead = highlight.mode === "lookup_replica" || highlight.mode === "lookup_stale";
  const isStale = highlight.mode === "lookup_stale";
  const isRyow = highlight.mode === "lookup_ryow";
  const isWrite = highlight.mode === "write";
  const isPrimaryLookup = highlight.mode === "lookup_primary";
  const activeShard = highlight.targetShard;

  const badgeColor =
    isStale
      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
      : isRyow
        ? "border-violet-500/40 bg-violet-500/15 text-violet-300"
        : isScatter
          ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
          : isReplicaRead
            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
            : isWrite || isPrimaryLookup
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-slate-700 bg-slate-800/80 text-slate-300";

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Live Shard Topology</h2>
          <p className="text-[11px] text-slate-400">
            Router ({STRATEGY_META[config.strategy].label}) → shard-0..2 —(async {config.replicationLagMs}ms lag)→ replica-0
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {highlight.label && (
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeColor}`}>
              {highlight.label}
            </span>
          )}
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              config.readFromReplica
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "border-slate-700 bg-slate-800/70 text-slate-400"
            }`}
          >
            Reads: {config.readFromReplica ? (config.readYourWritesEnabled ? "Replica + RYOW" : "Replica (stale risk)") : "Primary"}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg viewBox="0 0 880 300" className="h-[260px] w-full min-w-[640px] sm:h-[285px]" role="img" aria-label="Shard router topology diagram">
          <defs>
            <marker id="arrow-dim" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#475569" />
            </marker>
            <marker id="arrow-sky" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#38bdf8" />
            </marker>
            <marker id="arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#10b981" />
            </marker>
            <marker id="arrow-violet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#a78bfa" />
            </marker>
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#f59e0b" />
            </marker>
            <marker id="arrow-rose" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#f43f5e" />
            </marker>
          </defs>

          {/* Subtle grid backdrop */}
          <rect x="0" y="0" width="880" height="300" rx="12" fill="#070b13" />

          {/* Edges: Router -> shard-0..2 */}
          {PRIMARY_SHARDS.map((shardId) => {
            const y = SHARD_Y[shardId];
            const isTarget = activeShard === shardId;
            const active = isScatter || (isTarget && (isWrite || isPrimaryLookup || isRyow));
            const color = isScatter
              ? "#22d3ee"
              : isRyow && isTarget
                ? "#a78bfa"
                : isWrite && isTarget
                  ? "#10b981"
                  : isPrimaryLookup && isTarget
                    ? "#38bdf8"
                    : "#334155";
            const marker = isScatter
              ? "url(#arrow-sky)"
              : isRyow && isTarget
                ? "url(#arrow-violet)"
                : isWrite && isTarget
                  ? "url(#arrow-emerald)"
                  : isPrimaryLookup && isTarget
                    ? "url(#arrow-sky)"
                    : "url(#arrow-dim)";

            return (
              <path
                key={`r-${shardId}`}
                d={`M 218 150 C 285 150, 290 ${y}, 356 ${y}`}
                fill="none"
                stroke={color}
                strokeWidth={active ? 2.8 : 1.5}
                strokeDasharray={active ? "6 6" : undefined}
                className={active ? "animate-flow-dash" : undefined}
                markerEnd={marker}
              />
            );
          })}

          {/* Bypass edge: Router -> replica-0 (when readFromReplica active) */}
          <path
            d="M 122 198 C 122 292, 748 292, 748 202"
            fill="none"
            stroke={isStale ? "#f43f5e" : isReplicaRead ? "#f59e0b" : config.readFromReplica ? "#78350f" : "#1e293b"}
            strokeWidth={isReplicaRead || isStale ? 2.6 : 1.3}
            strokeDasharray={isReplicaRead || isStale ? "6 6" : "4 5"}
            className={isReplicaRead || isStale ? "animate-flow-dash" : undefined}
            markerEnd={isStale ? "url(#arrow-rose)" : isReplicaRead ? "url(#arrow-amber)" : "url(#arrow-dim)"}
          />
          <rect x="330" y="274" width="218" height="19" rx="9" fill="#0f172a" stroke={isStale ? "#f43f5e" : "#334155"} strokeWidth="1" />
          <text x="439" y="287" textAnchor="middle" fill={isStale ? "#fda4af" : isReplicaRead ? "#fcd34d" : "#94a3b8"} fontSize="10" fontFamily="monospace">
            {isStale
              ? "STALE READ ON REPLICA-0!"
              : isRyow
                ? "RYOW pinned writer → primary"
                : config.readFromReplica
                  ? "readFromReplica = ON"
                  : "readFromReplica = OFF"}
          </text>

          {/* Edges: shard-0..2 --(async lag)--> replica-0 */}
          {PRIMARY_SHARDS.map((shardId) => {
            const y = SHARD_Y[shardId];
            const replicating = pendingCount > 0 || (highlight.replicationActive && activeShard === shardId);
            return (
              <path
                key={`rep-${shardId}`}
                d={`M 538 ${y} C 598 ${y}, 605 150, 660 150`}
                fill="none"
                stroke={replicating ? "#f59e0b" : "#334155"}
                strokeWidth={replicating ? 2.2 : 1.4}
                strokeDasharray="5 5"
                className={replicating ? "animate-flow-dash-slow" : undefined}
                markerEnd={replicating ? "url(#arrow-amber)" : "url(#arrow-dim)"}
              />
            );
          })}

          {/* Async lag label pill */}
          <rect x="556" y="138" width="90" height="22" rx="11" fill="#0f172a" stroke={pendingCount > 0 ? "#f59e0b" : "#334155"} strokeWidth="1" />
          <text x="601" y="153" textAnchor="middle" fill={pendingCount > 0 ? "#fcd34d" : "#94a3b8"} fontSize="10" fontFamily="monospace">
            lag {config.replicationLagMs}ms
          </text>

          {/* Router node */}
          <g transform="translate(28, 102)">
            <rect width="190" height="96" rx="12" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" />
            <text x="95" y="24" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="600" letterSpacing="0.08em">
              SPRING SHARD ROUTER
            </text>
            <text x="95" y="46" textAnchor="middle" fill="#f1f5f9" fontSize="13" fontWeight="700" fontFamily="monospace">
              {config.strategy}
            </text>
            <text x="95" y="66" textAnchor="middle" fill="#94a3b8" fontSize="10">
              {config.readYourWritesEnabled ? "RYOW write fence: ON" : "RYOW write fence: OFF"}
            </text>
            <rect x="35" y="74" width="120" height="14" rx="7" fill="#0c4a6e" fillOpacity="0.6" />
            <text x="95" y="84" textAnchor="middle" fill="#bae6fd" fontSize="9" fontFamily="monospace">
              API :8087 · 3 Primaries
            </text>
          </g>

          {/* Primary shard nodes */}
          {PRIMARY_SHARDS.map((shardId) => {
            const y = SHARD_Y[shardId];
            const stats = shardMap.get(shardId);
            const accent = NODE_ACCENT[shardId];
            const isTarget = activeShard === shardId;
            const highlighted = isScatter || (isTarget && (isWrite || isPrimaryLookup || isRyow));
            const rangeNote =
              config.strategy === "RANGE_BASED"
                ? shardId === "shard-0"
                  ? "userId < 1000"
                  : shardId === "shard-1"
                    ? "1000..1999"
                    : "userId >= 2000"
                : config.strategy === "GEO_DIRECTORY"
                  ? shardId === "shard-0"
                    ? "US / AMER"
                    : shardId === "shard-1"
                      ? "EU / EMEA"
                      : "APAC / ASIA"
                  : `hash % 3 == ${shardId.slice(-1)}`;

            return (
              <g key={shardId} transform={`translate(358, ${y - 34})`}>
                <rect
                  width="180"
                  height="68"
                  rx="10"
                  fill="#0f172a"
                  stroke={highlighted ? accent.hex : "#1e293b"}
                  strokeWidth={highlighted ? 2.2 : 1.3}
                />
                <circle cx="16" cy="20" r="4" fill={stats?.status === "UP" ? "#10b981" : stats?.status === "DOWN" ? "#f43f5e" : "#64748b"} />
                <text x="27" y="24" fill="#f1f5f9" fontSize="12" fontWeight="700" fontFamily="monospace">
                  {shardId}
                </text>
                <text x="168" y="23" textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
                  :{NODE_PORTS[shardId]}
                </text>
                <text x="16" y="42" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                  {rangeNote}
                </text>
                <text x="16" y="57" fill={accent.hex} fontSize="11" fontWeight="600" fontFamily="monospace">
                  {stats?.rowCount ?? 0} rows ({(stats?.sharePercent ?? 0).toFixed(1)}%)
                </text>
              </g>
            );
          })}

          {/* Replica node */}
          <g transform="translate(662, 102)">
            <rect
              width="190"
              height="96"
              rx="12"
              fill="#0f172a"
              stroke={isStale ? "#f43f5e" : isReplicaRead || pendingCount > 0 ? "#f59e0b" : "#334155"}
              strokeWidth={isStale || isReplicaRead ? 2.2 : 1.5}
            />
            <circle cx="18" cy="22" r="4" fill={replicaStatus === "UP" ? "#10b981" : replicaStatus === "DOWN" ? "#f43f5e" : "#64748b"} />
            <text x="29" y="26" fill="#fcd34d" fontSize="12" fontWeight="700" fontFamily="monospace">
              {REPLICA_ID}
            </text>
            <text x="176" y="25" textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
              :{NODE_PORTS[REPLICA_ID]}
            </text>
            <text x="18" y="48" fill="#e2e8f0" fontSize="15" fontWeight="700" fontFamily="monospace">
              {replicaCount} rows
            </text>
            <text x="18" y="66" fill="#94a3b8" fontSize="10">
              Async read replica
            </text>
            <rect x="18" y="73" width="154" height="15" rx="7" fill={pendingCount > 0 ? "#78350f" : "#1e293b"} />
            <text x="95" y="84" textAnchor="middle" fill={pendingCount > 0 ? "#fde68a" : "#94a3b8"} fontSize="9" fontFamily="monospace">
              {pendingCount > 0 ? `${pendingCount} pending in lag queue` : "In sync with queue"}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
