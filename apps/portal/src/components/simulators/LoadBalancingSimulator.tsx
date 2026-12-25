"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Send, Zap } from "lucide-react";
import type { ScenarioId } from "@/types/portal";

type LBAlgorithm =
  | "ROUND_ROBIN"
  | "WEIGHTED_ROUND_ROBIN"
  | "LEAST_CONNECTIONS"
  | "IP_HASH"
  | "SPRING_CLOUD_LB";

interface NodeState {
  id: string;
  port: number;
  healthy: boolean;
  weight: number;
  delayMs: number;
  activeConns: number;
  handled: number;
  cbState: "CLOSED" | "OPEN" | "HALF_OPEN";
}

interface LoadBalancingSimulatorProps {
  scenarioTrigger?: { scenario: ScenarioId; nonce: number } | null;
}

const ALGORITHMS: { id: LBAlgorithm; label: string }[] = [
  { id: "ROUND_ROBIN", label: "Round Robin" },
  { id: "WEIGHTED_ROUND_ROBIN", label: "Weighted RR" },
  { id: "LEAST_CONNECTIONS", label: "Least Connections" },
  { id: "IP_HASH", label: "IP Hash" },
  { id: "SPRING_CLOUD_LB", label: "Spring Cloud LB + CB" },
];

const INITIAL_NODES: NodeState[] = [
  { id: "node-1", port: 9001, healthy: true, weight: 3, delayMs: 25, activeConns: 0, handled: 0, cbState: "CLOSED" },
  { id: "node-2", port: 9002, healthy: true, weight: 2, delayMs: 65, activeConns: 0, handled: 0, cbState: "CLOSED" },
  { id: "node-3", port: 9003, healthy: true, weight: 1, delayMs: 140, activeConns: 0, handled: 0, cbState: "CLOSED" },
];

export function LoadBalancingSimulator({ scenarioTrigger }: LoadBalancingSimulatorProps) {
  const [alg, setAlg] = useState<LBAlgorithm>("ROUND_ROBIN");
  const [nodes, setNodes] = useState<NodeState[]>(INITIAL_NODES);
  const [clientIp, setClientIp] = useState("203.0.113.42");
  const [lastTarget, setLastTarget] = useState<string | null>(null);
  const [logMsg, setLogMsg] = useState("Ready. Toggle node health, weights, or latency and dispatch traffic.");
  const rrCursor = useRef(0);

  const pickNode = useCallback(
    (pool: NodeState[], ip: string, offset = 0): NodeState | null => {
      const alive = pool.filter((n) => n.healthy && (alg !== "SPRING_CLOUD_LB" || n.cbState !== "OPEN"));
      if (alive.length === 0) return null;

      if (alg === "ROUND_ROBIN" || alg === "SPRING_CLOUD_LB") {
        const idx = (rrCursor.current + offset) % alive.length;
        return alive[idx];
      }
      if (alg === "WEIGHTED_ROUND_ROBIN") {
        const expanded: NodeState[] = [];
        alive.forEach((n) => {
          for (let i = 0; i < n.weight; i++) expanded.push(n);
        });
        return expanded[(rrCursor.current + offset) % expanded.length];
      }
      if (alg === "LEAST_CONNECTIONS") {
        return [...alive].sort((a, b) => a.activeConns + a.delayMs / 200 - (b.activeConns + b.delayMs / 200))[0];
      }
      // IP_HASH
      let hash = 0;
      for (let i = 0; i < ip.length; i++) hash = (hash * 31 + ip.charCodeAt(i)) >>> 0;
      return alive[hash % alive.length];
    },
    [alg]
  );

  const dispatch = useCallback(
    (count: number, ipOverride?: string) => {
      const ip = ipOverride ?? clientIp;
      const hitCounts: Record<string, number> = {};
      let lastId: string | null = null;
      let chosenAny = false;

      for (let i = 0; i < count; i++) {
        const target = pickNode(nodes, ip, i);
        if (!target) break;
        chosenAny = true;
        hitCounts[target.id] = (hitCounts[target.id] ?? 0) + 1;
        lastId = target.id;
      }

      if (!chosenAny) {
        setLogMsg("HTTP 503 Service Unavailable — all nodes are crashed or circuit-OPEN!");
        return;
      }

      rrCursor.current += count;
      setLastTarget(lastId);
      setNodes((prev) =>
        prev.map((n) => {
          const delta = hitCounts[n.id] ?? 0;
          if (!delta) return n;
          return {
            ...n,
            handled: n.handled + delta,
            activeConns: Math.min(20, Math.max(1, Math.round(n.delayMs / 35) + (delta % 3))),
          };
        })
      );
      setLogMsg(
        `Dispatched ${count} req via ${alg} -> ${Object.entries(hitCounts)
          .map(([k, v]) => `${k}(+${v})`)
          .join(", ")}`
      );
    },
    [alg, clientIp, nodes, pickNode]
  );

  const toggleHealth = (id: string) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id !== id
          ? n
          : {
              ...n,
              healthy: !n.healthy,
              cbState: !n.healthy ? "HALF_OPEN" : "OPEN",
              activeConns: !n.healthy ? 0 : n.activeConns,
            }
      )
    );
  };

  const runFailoverDemo = useCallback(() => {
    setAlg("SPRING_CLOUD_LB");
    setNodes((prev) =>
      prev.map((n) =>
        n.id === "node-1"
          ? { ...n, healthy: false, cbState: "OPEN", activeConns: 0 }
          : { ...n, healthy: true, cbState: "CLOSED", handled: n.handled + 6 }
      )
    );
    setLastTarget("node-2");
    setLogMsg("FAILOVER DEMO: node-1 crashed -> Resilience4j CB tripped OPEN; 12 retries routed cleanly to node-2 & node-3.");
  }, []);

  useEffect(() => {
    if (scenarioTrigger?.scenario === "failover") runFailoverDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioTrigger?.nonce]);

  const reset = () => {
    rrCursor.current = 0;
    setNodes(INITIAL_NODES);
    setLastTarget(null);
    setLogMsg("Topology reset to 3 healthy Nginx backends.");
  };

  const totalHandled = Math.max(1, nodes.reduce((acc, n) => acc + n.handled, 0));

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          {ALGORITHMS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAlg(a.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                alg === a.id
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                  : "border-slate-800 bg-[#060911] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={clientIp}
            onChange={(e) => setClientIp(e.target.value)}
            aria-label="Client IP"
            className="w-36 rounded-lg border border-slate-700 bg-[#060911] px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-sky-500"
          />
          <button
            type="button"
            onClick={() => dispatch(1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Send className="h-3.5 w-3.5" /> Send Request
          </button>
          <button
            type="button"
            onClick={() => dispatch(20)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> Burst 20
          </button>
          <button
            type="button"
            onClick={runFailoverDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            <Zap className="h-3.5 w-3.5" /> Failover Demo
          </button>
          <button
            type="button"
            onClick={reset}
            className="ml-auto rounded-lg border border-slate-700 bg-[#060911] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Reset load balancer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-2 font-mono text-[11px] text-sky-300/90">{logMsg}</p>
      </div>

      {/* Interactive SVG Topology */}
      <div className="studio-card rounded-2xl p-4">
        <svg viewBox="0 0 680 230" className="w-full h-auto max-h-60">
          {/* Client */}
          <rect x="20" y="85" width="110" height="58" rx="12" fill="#060911" stroke="#334155" strokeWidth="1.5" />
          <text x="75" y="110" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="600">Client Traffic</text>
          <text x="75" y="128" textAnchor="middle" fill="#64748b" fontSize="10" fontFamily="monospace">{clientIp}</text>

          {/* Line Client -> LB */}
          <line x1="130" y1="114" x2="215" y2="114" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6 6" className="animate-flow-dash" />

          {/* LB Box */}
          <rect x="215" y="68" width="175" height="92" rx="14" fill="#0b1628" stroke="#38bdf8" strokeWidth="1.8" />
          <text x="302" y="96" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="700">Load Balancer</text>
          <text x="302" y="114" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">{alg}</text>
          <rect x="228" y="126" width="149" height="22" rx="6" fill="#060911" stroke="#1e293b" />
          <text x="302" y="140" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
            :8083 · Auto-retry (3x)
          </text>

          {/* Nodes */}
          {nodes.map((node, i) => {
            const cy = 44 + i * 71;
            const isSelected = lastTarget === node.id;
            const stroke = !node.healthy ? "#fb7185" : isSelected ? "#34d399" : "#334155";
            const badgeColor = node.cbState === "OPEN" ? "#fb7185" : node.cbState === "HALF_OPEN" ? "#f59e0b" : "#34d399";
            return (
              <g key={node.id}>
                <path
                  d={`M 390 114 C 440 114, 440 ${cy}, 488 ${cy}`}
                  fill="none"
                  stroke={!node.healthy ? "#475569" : isSelected ? "#34d399" : "#38bdf8"}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  strokeDasharray={node.healthy ? "6 6" : "2 5"}
                  className={node.healthy ? "animate-flow-dash-slow" : ""}
                />
                <rect x="488" y={cy - 27} width="172" height="54" rx="11" fill="#060911" stroke={stroke} strokeWidth={isSelected ? 2 : 1.5} />
                <text x="502" y={cy - 7} fill="#f1f5f9" fontSize="11.5" fontWeight="700" fontFamily="monospace">
                  {node.id} (:{node.port})
                </text>
                <text x="502" y={cy + 12} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                  {node.handled} req · w={node.weight} · {node.delayMs}ms
                </text>
                <rect x="605" y={cy - 19} width="46" height="16" rx="8" fill={badgeColor} fillOpacity="0.18" stroke={badgeColor} strokeWidth="0.8" />
                <text x="628" y={cy - 8} textAnchor="middle" fill={badgeColor} fontSize="7.5" fontWeight="700" fontFamily="monospace">
                  {node.healthy ? node.cbState.slice(0, 6) : "DOWN"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Per-Node Controls & Distribution Bars */}
      <div className="grid gap-3 md:grid-cols-3">
        {nodes.map((node) => {
          const sharePct = Math.round((node.handled / totalHandled) * 100);
          return (
            <div key={node.id} className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-slate-100">{node.id}</span>
                <button
                  type="button"
                  onClick={() => toggleHealth(node.id)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                    node.healthy
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40"
                      : "border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-emerald-500/15 hover:text-emerald-300 hover:border-emerald-500/40"
                  }`}
                >
                  {node.healthy ? "UP (Crash)" : "DOWN (Recover)"}
                </button>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Share</span>
                  <span className="text-sky-300">{node.handled} req ({sharePct}%)</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${sharePct}%` }} />
                </div>
              </div>

              <div className="space-y-2 text-[11px]">
                <div>
                  <div className="flex justify-between font-mono text-slate-400">
                    <span>Weight</span>
                    <span className="text-slate-200">{node.weight}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={node.weight}
                    onChange={(e) =>
                      setNodes((prev) => prev.map((n) => (n.id === node.id ? { ...n, weight: Number(e.target.value) } : n)))
                    }
                    className="telemetry-slider mt-1 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-mono text-slate-400">
                    <span>Latency</span>
                    <span className="text-amber-300">{node.delayMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={300}
                    step={5}
                    value={node.delayMs}
                    onChange={(e) =>
                      setNodes((prev) => prev.map((n) => (n.id === node.id ? { ...n, delayMs: Number(e.target.value) } : n)))
                    }
                    className="telemetry-slider mt-1 w-full"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
