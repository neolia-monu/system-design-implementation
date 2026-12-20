"use client";

import type { LabConfig, MetricsResponse, QueueStatsResponse } from "@/lib/types";

interface TopologyDiagramProps {
  config: LabConfig;
  queueStats: QueueStatsResponse | null;
  metrics: MetricsResponse | null;
}

export function TopologyDiagram({
  config,
  queueStats,
  metrics,
}: TopologyDiagramProps) {
  const isCompeting = config.routingMode === "COMPETING_CONSUMERS";
  const isFanout = config.routingMode === "PUB_SUB_FANOUT";
  const paused = config.consumersPaused;

  const ordersDepth = queueStats?.ordersQueueDepth ?? 0;
  const auditDepth = queueStats?.auditQueueDepth ?? 0;
  const analyticsDepth = queueStats?.analyticsQueueDepth ?? 0;
  const dlqDepth = queueStats?.dlqDepth ?? 0;

  const breakdownEntries = Object.entries(metrics?.consumerBreakdown ?? {});
  const worker1 = breakdownEntries[0];
  const worker2 = breakdownEntries[1];

  const flowClass = (active: boolean) =>
    active && !paused ? "animate-flow-dash" : "";

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Live AMQP Topology
          </h2>
          <p className="text-xs text-slate-400">
            Active route:{" "}
            <span className="font-mono text-sky-300">
              {isCompeting ? "orders.direct (DirectExchange)" : "orders.fanout (FanoutExchange)"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span
            className={`rounded-full border px-2 py-0.5 font-mono ${
              paused
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {paused ? "CONSUMERS PAUSED" : "CONSUMERS ACTIVE"}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono ${
              config.idempotencyEnabled
                ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
            }`}
          >
            IDEMPOTENCY {config.idempotencyEnabled ? "ON" : "OFF"}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 980 355"
          className="h-auto w-full min-w-[760px]"
          role="img"
          aria-label="RabbitMQ Producer to Exchange to Queue to Consumer and DLQ topology"
        >
          <defs>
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
            <marker
              id="arrow-violet"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#a78bfa" />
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
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
          </defs>

          {/* Subtle backdrop lanes */}
          <rect
            x="168"
            y="14"
            width="796"
            height="174"
            rx="12"
            fill={isCompeting ? "#0c192c" : "#0b1120"}
            stroke={isCompeting ? "#1e3a5f" : "#1e293b"}
            strokeDasharray="4 4"
            opacity={isCompeting ? 1 : 0.55}
          />
          <text x="182" y="32" fill={isCompeting ? "#7dd3fc" : "#64748b"} fontSize="10" fontWeight="600" letterSpacing="0.06em">
            WORK QUEUE · COMPETING CONSUMERS (order.created)
          </text>

          <rect
            x="168"
            y="206"
            width="796"
            height="136"
            rx="12"
            fill={isFanout ? "#161229" : "#0b1120"}
            stroke={isFanout ? "#4c1d95" : "#1e293b"}
            strokeDasharray="4 4"
            opacity={isFanout ? 1 : 0.55}
          />
          <text x="182" y="224" fill={isFanout ? "#c4b5fd" : "#64748b"} fontSize="10" fontWeight="600" letterSpacing="0.06em">
            PUB / SUB · FANOUT BROADCAST (ignores routing key)
          </text>

          {/* Connections: Producer -> Exchanges */}
          <path
            d="M 142 150 C 165 150, 165 88, 192 88"
            fill="none"
            stroke={isCompeting ? "#38bdf8" : "#334155"}
            strokeWidth={isCompeting ? 2.2 : 1.4}
            strokeDasharray={isCompeting ? "6 6" : "4 4"}
            className={isCompeting ? "animate-flow-dash" : ""}
            markerEnd={isCompeting ? "url(#arrow-sky)" : "url(#arrow-muted)"}
          />
          <path
            d="M 142 165 C 165 165, 165 272, 192 272"
            fill="none"
            stroke={isFanout ? "#a78bfa" : "#334155"}
            strokeWidth={isFanout ? 2.2 : 1.4}
            strokeDasharray={isFanout ? "6 6" : "4 4"}
            className={isFanout ? "animate-flow-dash" : ""}
            markerEnd={isFanout ? "url(#arrow-violet)" : "url(#arrow-muted)"}
          />

          {/* Competing: orders.direct -> orders.queue */}
          <path
            d="M 342 88 L 392 88"
            fill="none"
            stroke={isCompeting ? "#38bdf8" : "#334155"}
            strokeWidth={isCompeting ? 2.2 : 1.4}
            strokeDasharray="6 6"
            className={isCompeting ? "animate-flow-dash" : ""}
            markerEnd={isCompeting ? "url(#arrow-sky)" : "url(#arrow-muted)"}
          />

          {/* orders.queue -> Workers */}
          <path
            d="M 556 76 C 584 76, 584 62, 616 62"
            fill="none"
            stroke={isCompeting && !paused ? "#10b981" : paused && isCompeting ? "#f59e0b" : "#334155"}
            strokeWidth={isCompeting ? 2 : 1.4}
            strokeDasharray={paused && isCompeting ? "3 5" : "6 6"}
            className={flowClass(isCompeting)}
            markerEnd={
              isCompeting
                ? paused
                  ? "url(#arrow-amber)"
                  : "url(#arrow-emerald)"
                : "url(#arrow-muted)"
            }
          />
          <path
            d="M 556 96 C 584 96, 584 114, 616 114"
            fill="none"
            stroke={isCompeting && !paused ? "#10b981" : paused && isCompeting ? "#f59e0b" : "#334155"}
            strokeWidth={isCompeting ? 2 : 1.4}
            strokeDasharray={paused && isCompeting ? "3 5" : "6 6"}
            className={flowClass(isCompeting)}
            markerEnd={
              isCompeting
                ? paused
                  ? "url(#arrow-amber)"
                  : "url(#arrow-emerald)"
                : "url(#arrow-muted)"
            }
          />

          {/* Workers -> Postgres */}
          <path
            d="M 768 62 C 792 62, 792 80, 816 80"
            fill="none"
            stroke={config.idempotencyEnabled ? "#818cf8" : "#475569"}
            strokeWidth={isCompeting ? 1.8 : 1.2}
            strokeDasharray="5 5"
            className={flowClass(isCompeting)}
            markerEnd="url(#arrow-sky)"
          />
          <path
            d="M 768 114 C 792 114, 792 98, 816 98"
            fill="none"
            stroke={config.idempotencyEnabled ? "#818cf8" : "#475569"}
            strokeWidth={isCompeting ? 1.8 : 1.2}
            strokeDasharray="5 5"
            className={flowClass(isCompeting)}
            markerEnd="url(#arrow-sky)"
          />

          {/* DLX path: orders.queue -> orders.dlx -> orders.dlq */}
          <path
            d="M 474 116 L 474 150 L 520 150"
            fill="none"
            stroke="#f43f5e"
            strokeWidth={dlqDepth > 0 || (metrics?.deadLettered ?? 0) > 0 ? 2 : 1.4}
            strokeDasharray="4 4"
            className={dlqDepth > 0 ? "animate-flow-dash-slow" : ""}
            markerEnd="url(#arrow-rose)"
          />
          <path
            d="M 622 156 L 678 156"
            fill="none"
            stroke="#f43f5e"
            strokeWidth={dlqDepth > 0 ? 2 : 1.4}
            strokeDasharray="4 4"
            markerEnd="url(#arrow-rose)"
          />
          {/* Replay arc: orders.dlq -> orders.direct */}
          <path
            d="M 744 176 L 744 196 L 266 196 L 266 118"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.3"
            strokeDasharray="4 5"
            opacity="0.7"
            markerEnd="url(#arrow-amber)"
          />
          <text x="458" y="193" fill="#fbbf24" fontSize="9.5" fontFamily="monospace">
            DLQ Replay (optional clearPoison=true)
          </text>

          {/* Fanout: orders.fanout -> audit.queue & analytics.queue */}
          <path
            d="M 342 266 C 368 266, 368 256, 392 256"
            fill="none"
            stroke={isFanout ? "#a78bfa" : "#334155"}
            strokeWidth={isFanout ? 2 : 1.3}
            strokeDasharray="6 6"
            className={isFanout ? "animate-flow-dash" : ""}
            markerEnd={isFanout ? "url(#arrow-violet)" : "url(#arrow-muted)"}
          />
          <path
            d="M 342 280 C 368 280, 368 308, 392 308"
            fill="none"
            stroke={isFanout ? "#a78bfa" : "#334155"}
            strokeWidth={isFanout ? 2 : 1.3}
            strokeDasharray="6 6"
            className={isFanout ? "animate-flow-dash" : ""}
            markerEnd={isFanout ? "url(#arrow-violet)" : "url(#arrow-muted)"}
          />
          <path
            d="M 556 256 L 616 256"
            fill="none"
            stroke={isFanout && !paused ? "#10b981" : "#334155"}
            strokeWidth={isFanout ? 2 : 1.3}
            strokeDasharray="6 6"
            className={flowClass(isFanout)}
            markerEnd={isFanout && !paused ? "url(#arrow-emerald)" : "url(#arrow-muted)"}
          />
          <path
            d="M 556 308 L 616 308"
            fill="none"
            stroke={isFanout && !paused ? "#10b981" : "#334155"}
            strokeWidth={isFanout ? 2 : 1.3}
            strokeDasharray="6 6"
            className={flowClass(isFanout)}
            markerEnd={isFanout && !paused ? "url(#arrow-emerald)" : "url(#arrow-muted)"}
          />

          {/* Producer Node */}
          <g transform="translate(18, 126)">
            <rect width="124" height="62" rx="10" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="62" y="25" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="600">
              Producer API
            </text>
            <text x="62" y="42" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
              POST /messages
            </text>
            <text x="62" y="54" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
              {metrics?.published ?? 0} sent
            </text>
          </g>

          {/* Direct Exchange */}
          <g transform="translate(194, 58)" opacity={isCompeting ? 1 : 0.45}>
            <rect
              width="148"
              height="58"
              rx="10"
              fill="#0f172a"
              stroke={isCompeting ? "#38bdf8" : "#334155"}
              strokeWidth={isCompeting ? 1.8 : 1.2}
            />
            <text x="74" y="24" textAnchor="middle" fill="#f1f5f9" fontSize="11.5" fontWeight="600">
              orders.direct
            </text>
            <text x="74" y="40" textAnchor="middle" fill="#38bdf8" fontSize="9.5" fontFamily="monospace">
              DirectExchange
            </text>
          </g>

          {/* Orders Queue */}
          <g transform="translate(394, 58)" opacity={isCompeting ? 1 : 0.55}>
            <rect
              width="162"
              height="58"
              rx="10"
              fill={ordersDepth > 0 ? "#172554" : "#0f172a"}
              stroke={ordersDepth > 0 ? "#f59e0b" : isCompeting ? "#38bdf8" : "#334155"}
              strokeWidth="1.5"
            />
            <text x="81" y="22" textAnchor="middle" fill="#f1f5f9" fontSize="11.5" fontWeight="600">
              orders.queue
            </text>
            <text x="81" y="38" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              durable · DLX enabled
            </text>
            <rect
              x="118"
              y="-10"
              width="48"
              height="20"
              rx="10"
              fill={ordersDepth > 0 ? "#f59e0b" : "#1e293b"}
            />
            <text
              x="142"
              y="3"
              textAnchor="middle"
              fill={ordersDepth > 0 ? "#090d16" : "#cbd5e1"}
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              q:{ordersDepth}
            </text>
          </g>

          {/* Worker 1 & Worker 2 */}
          <g transform="translate(618, 40)" opacity={isCompeting ? 1 : 0.5}>
            <rect
              width="150"
              height="42"
              rx="8"
              fill="#0f172a"
              stroke={paused ? "#f59e0b" : "#10b981"}
              strokeWidth="1.3"
            />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">
              {worker1 ? worker1[0] : "Worker 1"}
            </text>
            <text x="12" y="32" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Manual ACK · pf=1
            </text>
            <text x="138" y="24" textAnchor="end" fill="#34d399" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              {worker1 ? worker1[1] : 0}
            </text>
          </g>
          <g transform="translate(618, 92)" opacity={isCompeting ? 1 : 0.5}>
            <rect
              width="150"
              height="42"
              rx="8"
              fill="#0f172a"
              stroke={paused ? "#f59e0b" : "#10b981"}
              strokeWidth="1.3"
            />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">
              {worker2 ? worker2[0] : "Worker 2"}
            </text>
            <text x="12" y="32" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              Manual ACK · pf=1
            </text>
            <text x="138" y="24" textAnchor="end" fill="#34d399" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              {worker2 ? worker2[1] : 0}
            </text>
          </g>

          {/* Postgres Idempotency DB */}
          <g transform="translate(818, 56)">
            <rect
              width="132"
              height="66"
              rx="10"
              fill="#111827"
              stroke={config.idempotencyEnabled ? "#818cf8" : "#f43f5e"}
              strokeWidth="1.5"
            />
            <text x="66" y="24" textAnchor="middle" fill="#e2e8f0" fontSize="11.5" fontWeight="600">
              PostgreSQL
            </text>
            <text x="66" y="40" textAnchor="middle" fill="#a5b4fc" fontSize="9.5" fontFamily="monospace">
              idempotency_keys
            </text>
            <text x="66" y="55" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
              {metrics?.totalIdempotencyKeys ?? 0} unique keys
            </text>
          </g>

          {/* DLX */}
          <g transform="translate(522, 138)">
            <rect width="100" height="36" rx="8" fill="#1f1118" stroke="#f43f5e" strokeWidth="1.3" />
            <text x="50" y="16" textAnchor="middle" fill="#fecdd3" fontSize="10.5" fontWeight="600">
              orders.dlx
            </text>
            <text x="50" y="28" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontFamily="monospace">
              nack(requeue=false)
            </text>
          </g>

          {/* DLQ */}
          <g transform="translate(680, 138)">
            <rect
              width="132"
              height="38"
              rx="8"
              fill={dlqDepth > 0 ? "#4c0519" : "#1f1118"}
              stroke="#f43f5e"
              strokeWidth={dlqDepth > 0 ? 2 : 1.3}
            />
            <text x="12" y="17" fill="#ffe4e6" fontSize="11" fontWeight="600">
              orders.dlq
            </text>
            <text x="12" y="30" fill="#fda4af" fontSize="9" fontFamily="monospace">
              Dead Letter Queue
            </text>
            <text x="120" y="24" textAnchor="end" fill="#fb7185" fontSize="11" fontWeight="700" fontFamily="monospace">
              {dlqDepth}
            </text>
          </g>

          {/* Fanout Exchange */}
          <g transform="translate(194, 244)" opacity={isFanout ? 1 : 0.45}>
            <rect
              width="148"
              height="58"
              rx="10"
              fill="#0f172a"
              stroke={isFanout ? "#a78bfa" : "#334155"}
              strokeWidth={isFanout ? 1.8 : 1.2}
            />
            <text x="74" y="24" textAnchor="middle" fill="#f1f5f9" fontSize="11.5" fontWeight="600">
              orders.fanout
            </text>
            <text x="74" y="40" textAnchor="middle" fill="#c4b5fd" fontSize="9.5" fontFamily="monospace">
              FanoutExchange
            </text>
          </g>

          {/* Audit Queue & Subscriber */}
          <g transform="translate(394, 236)" opacity={isFanout ? 1 : 0.5}>
            <rect width="162" height="40" rx="8" fill="#0f172a" stroke={isFanout ? "#a78bfa" : "#334155"} strokeWidth="1.3" />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">audit.queue</text>
            <text x="12" y="31" fill="#94a3b8" fontSize="9" fontFamily="monospace">fanout subscriber</text>
            <text x="148" y="24" textAnchor="end" fill="#c4b5fd" fontSize="10.5" fontWeight="600" fontFamily="monospace">q:{auditDepth}</text>
          </g>
          <g transform="translate(618, 236)" opacity={isFanout ? 1 : 0.5}>
            <rect width="180" height="40" rx="8" fill="#0f172a" stroke={isFanout ? "#10b981" : "#334155"} strokeWidth="1.3" />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">Audit Subscriber</text>
            <text x="12" y="31" fill="#94a3b8" fontSize="9" fontFamily="monospace">fanout_deliveries</text>
            <text x="166" y="24" textAnchor="end" fill="#34d399" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              {metrics?.fanoutAuditProcessed ?? 0}
            </text>
          </g>

          {/* Analytics Queue & Subscriber */}
          <g transform="translate(394, 288)" opacity={isFanout ? 1 : 0.5}>
            <rect width="162" height="40" rx="8" fill="#0f172a" stroke={isFanout ? "#a78bfa" : "#334155"} strokeWidth="1.3" />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">analytics.queue</text>
            <text x="12" y="31" fill="#94a3b8" fontSize="9" fontFamily="monospace">fanout subscriber</text>
            <text x="148" y="24" textAnchor="end" fill="#c4b5fd" fontSize="10.5" fontWeight="600" fontFamily="monospace">q:{analyticsDepth}</text>
          </g>
          <g transform="translate(618, 288)" opacity={isFanout ? 1 : 0.5}>
            <rect width="180" height="40" rx="8" fill="#0f172a" stroke={isFanout ? "#10b981" : "#334155"} strokeWidth="1.3" />
            <text x="12" y="18" fill="#e2e8f0" fontSize="11" fontWeight="600">Analytics Subscriber</text>
            <text x="12" y="31" fill="#94a3b8" fontSize="9" fontFamily="monospace">fanout_deliveries</text>
            <text x="166" y="24" textAnchor="end" fill="#34d399" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              {metrics?.fanoutAnalyticsProcessed ?? 0}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
