/**
 * AgentDebugPanel — Phase 10
 *
 * A collapsible debug panel that shows real LangGraph execution state.
 * Access via keyboard shortcut: Ctrl+Shift+D
 *
 * Displays:
 * - Current LangGraph State
 * - Agent Inputs/Outputs
 * - Node Transitions
 * - Execution Time
 * - Memory Retrieval
 * - FAISS Results
 * - Errors
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bug, X, ChevronDown, ChevronRight, Clock, AlertCircle,
  CheckCircle2, Loader2, Activity, Brain, Database, RefreshCw
} from "lucide-react";
import apiClient from "@/config/api";
import { useQuery } from "@tanstack/react-query";

// ── Types ──────────────────────────────────────────────────────────────────────

interface AgentDebugPanelProps {
  runId?: string;
}

interface DebugData {
  run_id: string;
  status: string;
  final_output: {
    planner_output?: Record<string, unknown>;
    analyst_output?: Record<string, unknown>;
    ml_output?: Record<string, unknown>;
    research_output?: Record<string, unknown>;
    reviewer_output?: Record<string, unknown>;
    report_output?: Record<string, unknown>;
    events?: Array<{ agent: string; type: string; message: string; timestamp: string }>;
    errors?: string[];
    current_agent?: string;
    retry_count?: number;
    status?: string;
  };
}

interface StepData {
  id: string;
  agent_name: string;
  status: string;
  step_index: number;
  input_data?: Record<string, unknown>;
  output_data?: Record<string, unknown>;
  started_at?: string;
  completed_at?: string;
  duration_ms?: number;
}

// ── JSON Tree Component ────────────────────────────────────────────────────────

const JsonTree = ({ data, depth = 0 }: { data: unknown; depth?: number }) => {
  const [collapsed, setCollapsed] = useState(depth > 1);

  if (data === null || data === undefined) {
    return <span className="text-slate-500 text-xs">null</span>;
  }
  if (typeof data === "boolean") {
    return <span className={`text-xs ${data ? "text-green-400" : "text-red-400"}`}>{String(data)}</span>;
  }
  if (typeof data === "number") {
    return <span className="text-blue-400 text-xs">{data}</span>;
  }
  if (typeof data === "string") {
    return <span className="text-amber-300 text-xs">"{data.length > 120 ? data.slice(0, 120) + "…" : data}"</span>;
  }
  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="text-slate-500 text-xs">[]</span>;
    return (
      <span>
        <button onClick={() => setCollapsed(!collapsed)} className="text-slate-400 hover:text-white text-xs">
          {collapsed ? <ChevronRight className="inline w-3 h-3" /> : <ChevronDown className="inline w-3 h-3" />}
          <span className="text-slate-400">[{data.length}]</span>
        </button>
        {!collapsed && (
          <div className="ml-4 border-l border-slate-700 pl-2">
            {data.map((item, i) => (
              <div key={i} className="my-0.5">
                <span className="text-slate-500 text-xs">{i}: </span>
                <JsonTree data={item} depth={depth + 1} />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }
  if (typeof data === "object") {
    const keys = Object.keys(data as object);
    if (keys.length === 0) return <span className="text-slate-500 text-xs">{"{}"}</span>;
    return (
      <span>
        <button onClick={() => setCollapsed(!collapsed)} className="text-slate-400 hover:text-white text-xs">
          {collapsed ? <ChevronRight className="inline w-3 h-3" /> : <ChevronDown className="inline w-3 h-3" />}
          <span className="text-slate-400">{"{…}"}</span>
        </button>
        {!collapsed && (
          <div className="ml-4 border-l border-slate-700 pl-2">
            {keys.map((key) => (
              <div key={key} className="my-0.5">
                <span className="text-violet-300 text-xs">{key}: </span>
                <JsonTree data={(data as Record<string, unknown>)[key]} depth={depth + 1} />
              </div>
            ))}
          </div>
        )}
      </span>
    );
  }
  return <span className="text-xs text-slate-300">{String(data)}</span>;
};

// ── Status Badge ──────────────────────────────────────────────────────────────

const StatusBadge = ({ status }: { status: string }) => {
  const colors: Record<string, string> = {
    completed: "bg-green-500/20 text-green-300 border-green-500/30",
    running: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    failed: "bg-red-500/20 text-red-300 border-red-500/30",
    awaiting_approval: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    pending: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border ${colors[status] || colors.pending}`}>
      {status}
    </span>
  );
};

// ── Main Debug Panel ──────────────────────────────────────────────────────────

export const AgentDebugPanel = ({ runId }: AgentDebugPanelProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"state" | "agents" | "events" | "steps">("state");

  // Toggle with Ctrl+Shift+D
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.ctrlKey && e.shiftKey && e.key === "D") {
      e.preventDefault();
      setIsOpen((prev) => !prev);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Fetch debug data
  const { data: debugData, isLoading: debugLoading, refetch: refetchDebug } = useQuery<DebugData>({
    queryKey: ["agent-debug", runId],
    queryFn: async () => {
      if (!runId) throw new Error("No run ID");
      const res = await apiClient.get(`/agent-runs/${runId}/debug`);
      return res.data;
    },
    enabled: !!runId && isOpen,
    refetchInterval: runId && isOpen ? 3000 : false,
  });

  // Fetch steps
  const { data: steps, isLoading: stepsLoading, refetch: refetchSteps } = useQuery<StepData[]>({
    queryKey: ["agent-steps", runId],
    queryFn: async () => {
      if (!runId) throw new Error("No run ID");
      const res = await apiClient.get(`/agent-runs/${runId}/steps`);
      return res.data;
    },
    enabled: !!runId && isOpen && activeTab === "steps",
    refetchInterval: runId && isOpen ? 5000 : false,
  });

  const output = debugData?.final_output || {};
  const events = output.events || [];
  const errors = output.errors || [];

  const agentOutputs = [
    { name: "Planner", key: "planner_output", icon: "🗺️" },
    { name: "Analyst", key: "analyst_output", icon: "📊" },
    { name: "ML Engineer", key: "ml_output", icon: "🤖" },
    { name: "Researcher", key: "research_output", icon: "🔬" },
    { name: "Reviewer", key: "reviewer_output", icon: "✅" },
    { name: "Report Writer", key: "report_output", icon: "📄" },
  ] as const;

  return (
    <>
      {/* Floating trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        title="Agent Debug Panel (Ctrl+Shift+D)"
        className="fixed bottom-4 left-4 z-50 w-10 h-10 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg flex items-center justify-center text-slate-400 hover:text-violet-400 transition-colors shadow-lg"
      >
        <Bug className="w-4 h-4" />
      </button>

      {/* Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: -400 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -400 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed bottom-16 left-4 z-50 w-[480px] max-h-[70vh] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-800/50">
              <div className="flex items-center gap-2">
                <Bug className="w-4 h-4 text-violet-400" />
                <span className="text-sm font-semibold text-white">Agent Debug Panel</span>
                {runId ? (
                  <span className="text-xs text-slate-400 font-mono">
                    {runId.slice(0, 8)}…
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">No run selected</span>
                )}
                {debugData && <StatusBadge status={debugData.status} />}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { refetchDebug(); refetchSteps(); }}
                  className="text-slate-400 hover:text-white transition-colors"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700 bg-slate-800/30">
              {[
                { id: "state", label: "State", icon: Activity },
                { id: "agents", label: "Agents", icon: Brain },
                { id: "events", label: `Events (${events.length})`, icon: Clock },
                { id: "steps", label: "Steps", icon: Database },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id as typeof activeTab)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 ${
                    activeTab === id
                      ? "border-violet-500 text-violet-300"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-3 font-mono text-xs">
              {!runId ? (
                <div className="text-slate-500 text-center py-8">
                  <Database className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p>Select an agent run to debug</p>
                  <p className="text-xs mt-1 text-slate-600">Go to a project → Agent Runs → click a run</p>
                </div>
              ) : debugLoading ? (
                <div className="flex items-center gap-2 text-slate-400 py-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading debug data…</span>
                </div>
              ) : (
                <>
                  {/* STATE TAB */}
                  {activeTab === "state" && (
                    <div className="space-y-3">
                      {/* Global state */}
                      <div className="bg-slate-800/50 rounded-lg p-3">
                        <h3 className="text-slate-300 font-semibold mb-2 text-xs uppercase tracking-wider">
                          Global State
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            ["Status", debugData?.status],
                            ["Current Agent", output.current_agent || "—"],
                            ["Retry Count", String(output.retry_count ?? 0)],
                            ["Events", String(events.length)],
                            ["Errors", String(errors.length)],
                          ].map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between bg-slate-900/50 rounded p-1.5">
                              <span className="text-slate-500">{k}</span>
                              <span className={`font-medium ${
                                v === "completed" ? "text-green-400" :
                                v === "failed" ? "text-red-400" :
                                v === "running" ? "text-blue-400" : "text-slate-300"
                              }`}>{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Errors */}
                      {errors.length > 0 && (
                        <div className="bg-red-950/30 border border-red-500/20 rounded-lg p-3">
                          <h3 className="text-red-400 font-semibold mb-2 text-xs uppercase tracking-wider flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Errors ({errors.length})
                          </h3>
                          {errors.map((err, i) => (
                            <p key={i} className="text-red-300 text-xs mb-1">• {err}</p>
                          ))}
                        </div>
                      )}

                      {/* Raw full state */}
                      <div className="bg-slate-800/50 rounded-lg p-3">
                        <h3 className="text-slate-300 font-semibold mb-2 text-xs uppercase tracking-wider">
                          Full LangGraph State
                        </h3>
                        <JsonTree data={output} />
                      </div>
                    </div>
                  )}

                  {/* AGENTS TAB */}
                  {activeTab === "agents" && (
                    <div className="space-y-2">
                      {agentOutputs.map(({ name, key, icon }) => {
                        const agentData = output[key as keyof typeof output];
                        return (
                          <div key={key} className="bg-slate-800/50 rounded-lg p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <span>{icon}</span>
                              <span className="text-slate-200 font-medium text-xs">{name}</span>
                              {agentData ? (
                                <CheckCircle2 className="w-3 h-3 text-green-400 ml-auto" />
                              ) : (
                                <span className="text-slate-600 text-xs ml-auto">not run</span>
                              )}
                            </div>
                            {agentData ? (
                              <JsonTree data={agentData} depth={0} />
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* EVENTS TAB */}
                  {activeTab === "events" && (
                    <div className="space-y-1">
                      {events.length === 0 ? (
                        <p className="text-slate-500 py-4 text-center">No events recorded</p>
                      ) : (
                        [...events].reverse().map((event, i) => (
                          <div key={i} className="flex items-start gap-2 py-1.5 border-b border-slate-800">
                            <span className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
                              event.type === "completed" ? "bg-green-400" :
                              event.type === "failed" ? "bg-red-400" :
                              event.type === "started" ? "bg-blue-400" : "bg-slate-400"
                            }`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-violet-300">{event.agent}</span>
                                <span className="text-slate-500">{event.type}</span>
                                <span className="text-slate-600 ml-auto">
                                  {event.timestamp ? new Date(event.timestamp).toLocaleTimeString() : ""}
                                </span>
                              </div>
                              <p className="text-slate-300 truncate">{event.message}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* STEPS TAB */}
                  {activeTab === "steps" && (
                    <div>
                      {stepsLoading ? (
                        <div className="flex items-center gap-2 text-slate-400 py-4">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading steps…</span>
                        </div>
                      ) : !steps || steps.length === 0 ? (
                        <p className="text-slate-500 py-4 text-center">No steps recorded yet</p>
                      ) : (
                        <div className="space-y-2">
                          {steps.map((step) => (
                            <div key={step.id} className="bg-slate-800/50 rounded-lg p-3">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-slate-500">#{step.step_index + 1}</span>
                                  <span className="text-slate-200 font-medium">{step.agent_name}</span>
                                  <StatusBadge status={step.status} />
                                </div>
                                {step.duration_ms && (
                                  <span className="text-slate-500 flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {step.duration_ms}ms
                                  </span>
                                )}
                              </div>
                              {step.output_data && (
                                <div>
                                  <span className="text-slate-500 text-xs">Output:</span>
                                  <JsonTree data={step.output_data} depth={1} />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-3 py-2 border-t border-slate-700 bg-slate-800/30 flex items-center justify-between">
              <span className="text-xs text-slate-600">Press Ctrl+Shift+D to toggle</span>
              {output.current_agent === "running" && (
                <div className="flex items-center gap-1 text-blue-400 text-xs">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Live (auto-refresh 3s)
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AgentDebugPanel;
