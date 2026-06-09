/**
 * AgentWorkflowGraph — animated vertical workflow visualization
 * Shows 6 agent nodes with status badges and connecting arrows
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, BarChart2, Cpu, BookOpen, Shield, FileText, Terminal,
  CheckCircle2, AlertCircle, Clock, Loader2, ChevronDown,
} from 'lucide-react';
import type { AgentName, AgentStep, StepStatus } from '@/hooks/useAgentRun';

interface Props {
  steps: AgentStep[];
  currentAgent?: string;
}

const AGENT_CONFIG: Record<AgentName, {
  icon: React.ElementType;
  label: string;
  sublabel: string;
  color: string;
  bg: string;
  ring: string;
}> = {
  planner:       { icon: Brain,     label: 'Planner Agent',     sublabel: 'Creates execution strategy',   color: 'text-violet-400',  bg: 'bg-violet-500/20',  ring: 'ring-violet-500/60' },
  analyst:       { icon: BarChart2, label: 'Data Analyst',      sublabel: 'EDA & quality assessment',     color: 'text-blue-400',    bg: 'bg-blue-500/20',    ring: 'ring-blue-500/60' },
  ml_engineer:   { icon: Cpu,       label: 'ML Engineer',       sublabel: 'Model selection & planning',   color: 'text-indigo-400',  bg: 'bg-indigo-500/20',  ring: 'ring-indigo-500/60' },
  code_executor: { icon: Terminal,  label: 'Code Executor',     sublabel: 'Trains models & artifacts',    color: 'text-emerald-400', bg: 'bg-emerald-500/20', ring: 'ring-emerald-500/60' },
  researcher:    { icon: BookOpen,  label: 'Research Agent',    sublabel: 'Document analysis & RAG',      color: 'text-cyan-400',    bg: 'bg-cyan-500/20',    ring: 'ring-cyan-500/60' },
  reviewer:      { icon: Shield,    label: 'Reviewer Agent',    sublabel: 'Quality validation',           color: 'text-amber-400',   bg: 'bg-amber-500/20',   ring: 'ring-amber-500/60' },
  report_writer: { icon: FileText,  label: 'Report Writer',     sublabel: 'Compiles final report',        color: 'text-green-400',   bg: 'bg-green-500/20',   ring: 'ring-green-500/60' },
};

function StatusBadge({ status }: { status: StepStatus }) {
  if (status === 'idle')    return <span className="text-[10px] text-slate-600 font-medium">Idle</span>;
  if (status === 'running') return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-violet-400">
      <Loader2 className="w-2.5 h-2.5 animate-spin" /> Running
    </span>
  );
  if (status === 'done')    return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-green-400">
      <CheckCircle2 className="w-2.5 h-2.5" /> Done
    </span>
  );
  if (status === 'error')   return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-red-400">
      <AlertCircle className="w-2.5 h-2.5" /> Error
    </span>
  );
  return null;
}

function formatDuration(ms?: number) {
  if (!ms) return '';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function AgentNode({ step, isLast }: { step: AgentStep; isLast: boolean }) {
  const cfg = AGENT_CONFIG[step.agentName];
  if (!cfg) return null;
  const Icon = cfg.icon;

  const isActive   = step.status === 'running';
  const isDone     = step.status === 'done';
  const isError    = step.status === 'error';
  const isIdle     = step.status === 'idle';

  return (
    <div className="flex flex-col items-center">
      {/* Node card */}
      <motion.div
        layout
        animate={{
          opacity: isIdle ? 0.45 : 1,
          scale: isActive ? 1.02 : 1,
        }}
        transition={{ duration: 0.3 }}
        className={`
          relative w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border transition-all
          ${isActive  ? `border-violet-500/50 bg-violet-500/5 ring-2 ${cfg.ring}` : ''}
          ${isDone    ? 'border-green-500/20 bg-green-500/5' : ''}
          ${isError   ? 'border-red-500/30 bg-red-500/5' : ''}
          ${isIdle    ? 'border-slate-800/60 bg-slate-900/30' : ''}
        `}
      >
        {/* Pulsing ring for active node */}
        {isActive && (
          <motion.div
            className={`absolute inset-0 rounded-2xl ring-2 ${cfg.ring}`}
            animate={{ opacity: [0.6, 0.1, 0.6] }}
            transition={{ repeat: Infinity, duration: 1.8 }}
          />
        )}

        {/* Icon */}
        <motion.div
          animate={{ scale: isActive ? [1, 1.1, 1] : 1 }}
          transition={{ repeat: isActive ? Infinity : 0, duration: 1.4 }}
          className={`
            w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0
            ${isDone   ? 'bg-green-500/20 text-green-400' : ''}
            ${isActive ? `${cfg.bg} ${cfg.color}` : ''}
            ${isError  ? 'bg-red-500/20 text-red-400' : ''}
            ${isIdle   ? 'bg-slate-800/60 text-slate-600' : ''}
          `}
        >
          {isDone   ? <CheckCircle2 className="w-4.5 h-4.5" /> : null}
          {isError  ? <AlertCircle className="w-4.5 h-4.5" /> : null}
          {!isDone && !isError ? <Icon className="w-4 h-4" /> : null}
        </motion.div>

        {/* Labels */}
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold leading-snug ${isIdle ? 'text-slate-600' : 'text-slate-100'}`}>
            {cfg.label}
          </p>
          <p className="text-[11px] text-slate-500 truncate">{cfg.sublabel}</p>
        </div>

        {/* Status + duration */}
        <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
          <StatusBadge status={step.status} />
          {step.duration && (
            <span className="text-[10px] text-slate-600">{formatDuration(step.duration)}</span>
          )}
        </div>
      </motion.div>

      {/* Connector arrow */}
      {!isLast && (
        <motion.div
          animate={{
            opacity: isDone ? 1 : 0.25,
            scaleY: isDone ? 1 : 0.7,
          }}
          className="flex flex-col items-center my-0.5"
        >
          <div className={`w-px h-4 ${isDone ? 'bg-slate-600' : 'bg-slate-800'}`} />
          <ChevronDown className={`w-3 h-3 -mt-1 ${isDone ? 'text-slate-600' : 'text-slate-800'}`} />
        </motion.div>
      )}
    </div>
  );
}

export function AgentWorkflowGraph({ steps, currentAgent }: Props) {
  const allIdle = steps.every(s => s.status === 'idle');

  return (
    <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Agent Pipeline</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">6 agents · LangGraph orchestration</p>
        </div>
        {allIdle && (
          <span className="text-[10px] text-slate-600 border border-slate-700/60 px-2 py-1 rounded-lg">
            Awaiting run
          </span>
        )}
        {currentAgent && !allIdle && (
          <motion.span
            key={currentAgent}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-[10px] font-bold text-violet-400 bg-violet-500/10 border border-violet-500/20 px-2 py-1 rounded-lg"
          >
            {currentAgent.replace('_', ' ')}
          </motion.span>
        )}
      </div>

      <div className="flex flex-col gap-0">
        {steps.map((step, i) => (
          <AgentNode key={step.agentName} step={step} isLast={i === steps.length - 1} />
        ))}
      </div>
    </div>
  );
}

export default AgentWorkflowGraph;
