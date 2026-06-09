/**
 * AgentMonitor — Production-grade AI operations dashboard
 *
 * Key invariants:
 * - ALL data is filtered by project_id (via useAgentRun)
 * - Clicking a history row loads THAT run's evidence (run_id isolated)
 * - RunOutputPanel always shows run_id + project_id header
 * - No mock data, no placeholders — empty state when no real data exists
 * - Human Review gate appears ONLY when backend emits awaiting_approval
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, Play, Square, CheckCircle2, XCircle, Clock,
  BarChart3, Zap, History, AlertTriangle,
  Loader2, Sparkles, Target, RefreshCw, ChevronRight,
  Database, Hash,
} from 'lucide-react';
import { AgentWorkflowGraph } from '@/components/AgentWorkflowGraph';
import { ApprovalModal } from '@/components/ApprovalModal';
import { useAgentRun, type AgentName, type LiveMessage, type RunStatus, type AgentRun } from '@/hooks/useAgentRun';
import RunOutputPanel from '@/components/RunOutputPanel';
import toast from 'react-hot-toast';
import apiClient from '@/config/api';

// ── Agent color map ──────────────────────────────────────────────────────────
const AGENT_COLORS: Record<string, string> = {
  planner:       'bg-violet-500/20 text-violet-300 border-violet-500/30',
  analyst:       'bg-blue-500/20 text-blue-300 border-blue-500/30',
  ml_engineer:   'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  code_executor: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  researcher:    'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  reviewer:      'bg-amber-500/20 text-amber-300 border-amber-500/30',
  report_writer: 'bg-green-500/20 text-green-300 border-green-500/30',
};

const AGENT_SHORT: Record<string, string> = {
  planner: 'Planner', analyst: 'Analyst', ml_engineer: 'ML Eng',
  code_executor: 'Executor', researcher: 'Research',
  reviewer: 'Reviewer', report_writer: 'Reporter',
};

// ── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: RunStatus }) {
  const MAP: Record<RunStatus, { label: string; cls: string; icon: React.ElementType }> = {
    idle:              { label: 'Idle',              cls: 'bg-slate-700/60 text-slate-400',                              icon: Clock },
    running:           { label: 'Running',           cls: 'bg-violet-500/20 text-violet-300 border border-violet-500/30', icon: Loader2 },
    awaiting_approval: { label: 'Awaiting Approval', cls: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',   icon: AlertTriangle },
    completed:         { label: 'Completed',         cls: 'bg-green-500/20 text-green-300 border border-green-500/30',   icon: CheckCircle2 },
    failed:            { label: 'Failed',            cls: 'bg-red-500/20 text-red-300 border border-red-500/30',         icon: XCircle },
    cancelled:         { label: 'Cancelled',         cls: 'bg-slate-700/60 text-slate-500',                              icon: Square },
  };
  const cfg = MAP[status] || MAP.idle;
  const Icon = cfg.icon;
  return (
    <span className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${cfg.cls}`}>
      <Icon className={`w-3 h-3 ${status === 'running' ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  );
}

// ── Live message row ──────────────────────────────────────────────────────────
function MessageRow({ msg }: { msg: LiveMessage }) {
  const agentCls = AGENT_COLORS[msg.agentName] || 'bg-slate-700/60 text-slate-400';
  const typeCls: Record<string, string> = {
    started: 'border-l-violet-500/40', progress: 'border-l-amber-500/40',
    completed: 'border-l-green-500/40', error: 'border-l-red-500/40', info: 'border-l-slate-600',
  };
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
      className={`flex gap-3 py-2.5 border-l-2 pl-3 ${typeCls[msg.type] || 'border-l-slate-700'}`}>
      <span className="text-[10px] text-slate-600 tabular-nums pt-0.5 w-14 flex-shrink-0">
        {msg.timestamp.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border flex-shrink-0 h-fit ${agentCls}`}>
        {AGENT_SHORT[msg.agentName] || msg.agentName}
      </span>
      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{msg.text}</p>
    </motion.div>
  );
}

// ── History row (clickable to load that run's evidence) ───────────────────────
function HistoryRow({
  run, index, isSelected, onClick,
}: { run: AgentRun; index: number; isSelected: boolean; onClick: () => void }) {
  const duration = run.startedAt && run.completedAt
    ? Math.round((run.completedAt.getTime() - run.startedAt.getTime()) / 1000) : null;
  return (
    <motion.tr
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}
      onClick={onClick}
      className={`border-t border-slate-800/60 cursor-pointer transition-colors ${isSelected ? 'bg-violet-500/10 border-l-2 border-l-violet-500' : 'hover:bg-slate-800/30'}`}>
      <td className="px-4 py-3 text-xs text-slate-500 font-mono">{run.id.slice(-8)}</td>
      <td className="px-4 py-3">
        <p className="text-xs text-slate-300 truncate max-w-48">{run.objective}</p>
      </td>
      <td className="px-4 py-3"><StatusBadge status={run.status} /></td>
      <td className="px-4 py-3 text-xs text-slate-500">{duration != null ? `${duration}s` : '—'}</td>
      <td className="px-4 py-3 text-xs text-slate-500">
        {run.retryCount > 0 ? <span className="text-amber-500">{run.retryCount} retry</span> : <span className="text-slate-700">—</span>}
      </td>
      <td className="px-4 py-3">
        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
      </td>
    </motion.tr>
  );
}

// ── Preset objectives ─────────────────────────────────────────────────────────
const PRESETS = [
  'Predict customer churn and provide actionable retention recommendations',
  'Perform EDA on sales data and identify top revenue drivers for Q4 forecasting',
  'Cluster users into behavioral segments for targeted marketing campaigns',
  'Detect fraudulent transactions using ensemble ML — minimise false positives',
];

// ── Selected run evidence panel header ───────────────────────────────────────
function EvidenceHeader({
  runId, projectId, status, startedAt, completedAt,
}: { runId: string; projectId?: string; status: RunStatus; startedAt?: Date; completedAt?: Date }) {
  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center',
      padding: '10px 16px', background: 'rgba(139,92,246,0.07)',
      border: '1px solid rgba(139,92,246,0.2)', borderRadius: 10, marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
        <Hash size={12} color="#a78bfa" />
        <span style={{ color: 'rgba(255,255,255,0.4)' }}>Run ID:</span>
        <code style={{ color: '#c4b5fd', fontFamily: 'monospace', fontSize: 11 }}>{runId}</code>
      </div>
      {projectId && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
          <Database size={12} color="#818cf8" />
          <span style={{ color: 'rgba(255,255,255,0.4)' }}>Project ID:</span>
          <code style={{ color: '#a5b4fc', fontFamily: 'monospace', fontSize: 11 }}>{projectId.slice(-12)}</code>
        </div>
      )}
      {startedAt && (
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
          Started: <span style={{ color: 'rgba(255,255,255,0.65)' }}>{startedAt.toLocaleString()}</span>
        </div>
      )}
      {completedAt && (
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
          Completed: <span style={{ color: 'rgba(255,255,255,0.65)' }}>{completedAt.toLocaleString()}</span>
        </div>
      )}
      <div style={{ marginLeft: 'auto' }}><StatusBadge status={status} /></div>
    </div>
  );
}

// ── Failure display ───────────────────────────────────────────────────────────
function FailurePanel({ run }: { run: AgentRun }) {
  const errors: string[] = run.finalOutput?.errors || [];
  const failedAgent = run.steps.find(s => s.status === 'error')?.label || 'Unknown agent';
  return (
    <div style={{
      background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.25)',
      borderRadius: 12, padding: '16px 20px', marginTop: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <XCircle size={16} color="#ef4444" />
        <span style={{ fontSize: 13, fontWeight: 700, color: '#ef4444' }}>Execution Failed</span>
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 8 }}>
        Failed agent: <strong style={{ color: '#f87171' }}>{failedAgent}</strong>
      </div>
      {errors.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>Error details:</div>
          {errors.map((err, i) => (
            <div key={i} style={{ fontSize: 11, color: '#fca5a5', fontFamily: 'monospace', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
              {err}
            </div>
          ))}
        </div>
      )}
      <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 10 }}>
        No results available for this run. Fix the underlying issue and start a new run.
      </p>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function AgentMonitor() {
  const {
    currentRun, history, startRun, approve, reject, cancel,
    isRunning, hasProject, projectLoading, projectError, activeProjectId,
  } = useAgentRun();

  const [objective, setObjective]         = useState('');
  const [showApproval, setShowApproval]   = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedRunData, setSelectedRunData] = useState<any | null>(null);
  const [loadingHistoryRun, setLoadingHistoryRun] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentRun?.messages.length]);

  // Show approval modal only when backend emits awaiting_approval
  useEffect(() => {
    if (currentRun?.status === 'awaiting_approval') setShowApproval(true);
    else setShowApproval(false);
  }, [currentRun?.status]);

  // Toast on complete/fail
  useEffect(() => {
    if (currentRun?.status === 'completed') {
      toast.success('Analysis complete! Report generated.', { duration: 5000 });
      // Auto-select current run's evidence
      setSelectedRunId(currentRun.id);
      setSelectedRunData(null); // use currentRun.finalOutput
    }
    if (currentRun?.status === 'failed') {
      toast.error('Run failed. Check execution log for details.', { duration: 4000 });
    }
    if (currentRun?.status === 'awaiting_approval') {
      setSelectedRunId(currentRun.id);
      setSelectedRunData(null);
    }
  }, [currentRun?.status]);

  // Load a specific historical run's data by run_id from the API
  const loadHistoryRun = useCallback(async (runId: string) => {
    if (runId === currentRun?.id) {
      setSelectedRunId(runId);
      setSelectedRunData(null);
      return;
    }
    setSelectedRunId(runId);
    setLoadingHistoryRun(true);
    setSelectedRunData(null);
    try {
      const res = await apiClient.get(`/agent-runs/${runId}`);
      setSelectedRunData(res.data?.final_output || null);
    } catch (err) {
      console.error('[AgentMonitor] Failed to load historical run:', err);
      toast.error('Could not load run details.');
      setSelectedRunData(null);
    } finally {
      setLoadingHistoryRun(false);
    }
  }, [currentRun?.id]);

  // Determine which run's data to display in the evidence panel
  const displayRunId     = selectedRunId || currentRun?.id;
  const displayRunStatus: RunStatus = selectedRunId === currentRun?.id || !selectedRunId
    ? (currentRun?.status ?? 'idle')
    : (history.find(h => h.id === selectedRunId)?.status ?? 'completed');
  const displayFinalOutput = selectedRunId === currentRun?.id || !selectedRunId
    ? (currentRun?.finalOutput ?? null)
    : selectedRunData;
  const displayRun = selectedRunId
    ? (history.find(h => h.id === selectedRunId) ?? currentRun)
    : currentRun;

  const handleStart = async () => {
    if (!objective.trim()) { toast.error('Please enter an analysis objective first'); return; }
    if (projectLoading) { toast.error('Loading project... please wait a moment and try again.'); return; }
    if (!hasProject) { toast.error(projectError || 'No project found. Create a project and upload a dataset first.'); return; }
    const loadingToast = toast.loading('Starting agent run...');
    try {
      const run = await startRun(objective.trim());
      toast.dismiss(loadingToast);
      toast.success(`Run started! ID: ${run?.id?.slice(-8) || '?'}`, { duration: 4000 });
      // Clear selected run so current run takes over
      setSelectedRunId(null);
      setSelectedRunData(null);
    } catch (err: any) {
      toast.dismiss(loadingToast);
      const msg = err?.response?.data?.detail || err?.message || 'Failed to start run';
      toast.error(msg, { duration: 6000 });
    }
  };

  const handleApprove = () => {
    setShowApproval(false);
    approve();
    toast.success('Approved! Generating final report...', { icon: '📄' });
  };

  const handleReject = (reason: string) => {
    setShowApproval(false);
    reject(reason);
    toast.error('Run rejected.', { duration: 3000 });
  };

  // Stats — computed from real DB data only
  const allRuns = currentRun && currentRun.status !== 'idle' ? [currentRun, ...history] : history;
  const totalRuns   = allRuns.length;
  const successCount = allRuns.filter(r => r.status === 'completed').length;
  const successRate  = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 0;
  const completedRuns = history.filter(r => r.startedAt && r.completedAt);
  const avgDuration  = completedRuns.length > 0
    ? Math.round(completedRuns.reduce((s, r) => s + (r.completedAt!.getTime() - r.startedAt!.getTime()) / 1000, 0) / completedRuns.length) : 0;

  const steps = currentRun?.steps ?? (
    ['planner', 'analyst', 'researcher', 'ml_engineer', 'code_executor', 'reviewer', 'report_writer'] as AgentName[]
  ).map(name => ({ id: name, agentName: name, label: name, status: 'idle' as const }));

  const activeAgent = steps.find(s => s.status === 'running')?.agentName;

  // Should evidence panel be visible?
  const showEvidence = !!displayRunId && (
    displayRunStatus === 'completed' ||
    displayRunStatus === 'awaiting_approval' ||
    displayRunStatus === 'failed' ||
    (selectedRunId && selectedRunId !== currentRun?.id) // historical run selected
  );

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-violet-400" />
            Agent Monitor
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            LangGraph 7-agent pipeline · Real sklearn training · Real artifact generation
          </p>
        </div>
        <div className="flex items-center gap-3">
          {currentRun && <StatusBadge status={currentRun.status} />}
          {isRunning && (
            <button onClick={cancel}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-medium transition-all">
              <Square className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>
      </div>

      {/* Project status banner */}
      {projectLoading && (
        <div className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-400 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
          <span>Connecting to project...</span>
        </div>
      )}
      {!projectLoading && projectError && (
        <div className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          <XCircle className="w-4 h-4 flex-shrink-0" />
          <span>{projectError}</span>
        </div>
      )}
      {!projectLoading && hasProject && (
        <div className="flex items-center gap-2 mb-4 px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-xs">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Project connected · ID: <code className="font-mono">{activeProjectId?.slice(-8)}</code></span>
        </div>
      )}

      {/* Stats row — real data only */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Runs',    value: totalRuns || '—',              icon: History,     color: 'text-violet-400' },
          { label: 'Completed',     value: successCount || '—',           icon: CheckCircle2, color: 'text-green-400' },
          { label: 'Success Rate',  value: totalRuns > 0 ? `${successRate}%` : '—', icon: BarChart3,   color: 'text-blue-400' },
          { label: 'Avg Duration',  value: avgDuration > 0 ? `${avgDuration}s` : '—', icon: Clock,    color: 'text-amber-400' },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-current/10 ${stat.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-lg font-bold text-slate-50">{stat.value}</p>
                <p className="text-[11px] text-slate-500">{stat.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 2-col layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

        {/* Left: Workflow + run details */}
        <div className="lg:col-span-1 space-y-4">
          <AgentWorkflowGraph steps={steps} currentAgent={activeAgent} />

          {currentRun && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Run Details</p>
              <div className="space-y-1.5">
                {[
                  ['Run ID',       <span className="text-slate-400 font-mono text-xs">{currentRun.id.slice(-12)}</span>],
                  ['Project ID',   <span className="text-slate-400 font-mono text-xs">{activeProjectId?.slice(-8) ?? '—'}</span>],
                  ['Status',       <StatusBadge status={currentRun.status} />],
                  ['Started',      <span className="text-slate-400 text-xs">{currentRun.startedAt?.toLocaleTimeString() ?? '—'}</span>],
                  ['Completed',    <span className="text-slate-400 text-xs">{currentRun.completedAt?.toLocaleTimeString() ?? '—'}</span>],
                  ['Retry cycles', <span className={`text-xs font-semibold ${currentRun.retryCount > 0 ? 'text-amber-400' : 'text-slate-400'}`}>{currentRun.retryCount} / 2</span>],
                  ['Messages',     <span className="text-slate-400 text-xs">{currentRun.messages.length}</span>],
                ].map(([label, val]) => (
                  <div key={String(label)} className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">{label}</span>
                    {val}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Right: Objective + live feed */}
        <div className="lg:col-span-2 space-y-4">

          {/* Objective card */}
          <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-semibold text-slate-100">Analysis Objective</h3>
            </div>
            <textarea
              value={objective}
              onChange={e => setObjective(e.target.value)}
              rows={3} disabled={isRunning}
              placeholder={"Describe what you want the AI team to analyse…\ne.g. 'Predict customer churn and provide retention recommendations'"}
              className="w-full bg-slate-800/60 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-500/50 transition-all resize-none disabled:opacity-50"
            />
            <div className="flex flex-wrap gap-2 mt-3">
              {PRESETS.map((p, i) => (
                <button key={i} onClick={() => !isRunning && setObjective(p)} disabled={isRunning}
                  className="text-[10px] px-2.5 py-1 rounded-lg border border-slate-700/60 text-slate-500 hover:text-slate-300 hover:border-slate-600 transition-colors disabled:opacity-30 truncate max-w-52">
                  {p.slice(0, 40)}…
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 mt-4">
              <motion.button
                whileHover={(!isRunning && hasProject) ? { scale: 1.02 } : {}}
                whileTap={(!isRunning && hasProject) ? { scale: 0.98 } : {}}
                onClick={handleStart}
                disabled={isRunning || !objective.trim() || projectLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-violet-500/20">
                {isRunning
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Running…</>
                  : projectLoading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading project…</>
                  : <><Sparkles className="w-4 h-4" /> Start Agent Run</>}
              </motion.button>
              {!isRunning && !hasProject && !projectLoading && (
                <span className="text-xs text-red-400">No project — create a project and upload a dataset first</span>
              )}
              {!isRunning && currentRun && (
                <button onClick={() => { setObjective(''); setSelectedRunId(null); setSelectedRunData(null); }}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-slate-500 hover:text-slate-300 text-sm transition-colors">
                  <RefreshCw className="w-3.5 h-3.5" /> New run
                </button>
              )}
            </div>
          </div>

          {/* Live message feed */}
          <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 flex flex-col" style={{ height: '360px' }}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-xs font-semibold text-slate-300">Live Activity</span>
              </div>
              {currentRun?.messages.length ? (
                <span className="text-[10px] text-slate-600">{currentRun.messages.length} events</span>
              ) : null}
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-0.5">
              {!currentRun || currentRun.messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-700">
                  <Bot className="w-8 h-8 mb-2 opacity-30" />
                  <p className="text-xs">Start a run to see live agent activity</p>
                </div>
              ) : (
                currentRun.messages.map(msg => <MessageRow key={msg.id} msg={msg} />)
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
      </div>

      {/* Run History — clickable, project-isolated */}
      {history.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden mb-6">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/60">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-semibold text-slate-200">Run History</h3>
              <span className="text-[10px] text-slate-600 bg-slate-800 px-2 py-0.5 rounded-full">Project {activeProjectId?.slice(-8)}</span>
            </div>
            <span className="text-xs text-slate-600">{history.length} runs · Click to view results</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-800/60">
                  {['Run ID', 'Objective', 'Status', 'Duration', 'Retries', ''].map(h => (
                    <th key={h} className="px-4 py-2.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((run, i) => (
                  <HistoryRow
                    key={run.id} run={run} index={i}
                    isSelected={selectedRunId === run.id}
                    onClick={() => loadHistoryRun(run.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Evidence Panel — shows for current run OR selected historical run */}
      <AnimatePresence>
        {showEvidence && displayRunId && (
          <motion.div
            key={displayRunId}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">

            {/* Header: run ID + project ID + status */}
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-semibold text-slate-200">Analysis Results & Evidence</h3>
            </div>

            <EvidenceHeader
              runId={displayRunId}
              projectId={activeProjectId ?? undefined}
              status={displayRunStatus}
              startedAt={displayRun?.startedAt}
              completedAt={displayRun?.completedAt}
            />

            {/* Loading state for historical run */}
            {loadingHistoryRun && (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'rgba(255,255,255,0.35)', fontSize: 12 }}>
                <Loader2 style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }} size={20} />
                <p style={{ marginTop: 8 }}>Loading run {displayRunId.slice(-8)} results...</p>
              </div>
            )}

            {/* Failed run — show error, no placeholders */}
            {!loadingHistoryRun && displayRunStatus === 'failed' && (
              displayRun ? <FailurePanel run={displayRun as AgentRun} /> : (
                <p style={{ textAlign: 'center', color: '#ef4444', fontSize: 12, padding: 20 }}>
                  No execution results available for this failed run.
                </p>
              )
            )}

            {/* Success / awaiting — show real evidence */}
            {!loadingHistoryRun && displayRunStatus !== 'failed' && (
              displayFinalOutput ? (
                <RunOutputPanel
                  runId={displayRunId}
                  finalOutput={displayFinalOutput}
                  status={displayRunStatus}
                />
              ) : (
                <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 12, padding: 40 }}>
                  No execution results available for this run.
                </p>
              )
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Human Approval Modal — only appears when backend emits awaiting_approval */}
      <ApprovalModal
        open={showApproval}
        reviewerOutput={currentRun?.reviewerOutput}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </div>
  );
}

export default AgentMonitor;
