/**
 * EvaluationCenter — Module 8: enterprise-grade QA governance view.
 *
 * Features:
 * - Evaluation list with overall scores, decision badges
 * - Per-dimension scorecard panels  
 * - RAG quality metrics
 * - Risk flags (overfitting, leakage, hallucination)
 * - Feedback/issues drawer
 * - Approve/reject controls
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck, CheckCircle2, XCircle, AlertCircle, Clock,
  ChevronRight, BarChart3, Brain, BookOpen, Zap,
  TrendingUp, Eye, ThumbsUp, ThumbsDown, RefreshCw,
  Star, Filter, Search, Sparkles, Info,
} from 'lucide-react';

// ── Data ─────────────────────────────────────────────────────────────────────

const EVALUATIONS = [
  {
    id: 'eval-001', runId: 'run-001',
    overall: 89.1,
    scores: { data: 89.2, ml: 91.5, research: 87.3, insight: 85.0 },
    rag: { contextRelevance: 0.887, citationCoverage: 0.80, faithfulness: 0.85 },
    flags: { overfitting: false, leakage: false, hallucination: false, weakCitations: false, missingEvidence: false },
    decision: 'auto_approved', reviewMs: 42,
    issues: [],
    createdAt: '2025-12-15 12:10',
  },
  {
    id: 'eval-002', runId: 'run-002',
    overall: 81.8,
    scores: { data: 84.5, ml: 82.1, research: 79.4, insight: 77.0 },
    rag: { contextRelevance: 0.798, citationCoverage: 0.60, faithfulness: 0.78 },
    flags: { overfitting: false, leakage: false, hallucination: false, weakCitations: true, missingEvidence: false },
    decision: 'human_review', reviewMs: 55,
    issues: [
      { severity: 'warning', category: 'weak_citation', targetAgent: 'researcher',
        issue: 'Average citation similarity 0.71 — borderline acceptable.',
        recommendation: 'Refine search queries for higher relevance scores.' },
    ],
    createdAt: '2025-12-14 16:30',
  },
  {
    id: 'eval-003', runId: 'run-003',
    overall: 71.4,
    scores: { data: 65.0, ml: 71.2, research: 82.0, insight: 74.0 },
    rag: { contextRelevance: 0.821, citationCoverage: 0.70, faithfulness: 0.82 },
    flags: { overfitting: false, leakage: false, hallucination: false, weakCitations: false, missingEvidence: true },
    decision: 'rejected', reviewMs: 63, retryTarget: 'analyst',
    issues: [
      { severity: 'warning', category: 'eda', targetAgent: 'analyst',
        issue: 'Dataset health score below acceptable threshold: 65/100.',
        recommendation: 'Impute missing values and treat outliers before model training.' },
      { severity: 'info', category: 'eda', targetAgent: 'analyst',
        issue: 'Correlation matrix not generated.',
        recommendation: 'Add Pearson correlation analysis to identify multicollinear features.' },
    ],
    createdAt: '2025-12-13 10:45',
  },
  {
    id: 'eval-004', runId: 'run-004',
    overall: 93.8,
    scores: { data: 94.0, ml: 96.2, research: 91.5, insight: 90.0 },
    rag: { contextRelevance: 0.921, citationCoverage: 0.90, faithfulness: 0.93 },
    flags: { overfitting: false, leakage: false, hallucination: false, weakCitations: false, missingEvidence: false },
    decision: 'auto_approved', reviewMs: 38,
    issues: [],
    createdAt: '2025-12-12 14:20',
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const DECISION_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  auto_approved: { label: 'Auto Approved', cls: 'bg-green-500/15 text-green-400 border-green-500/20', icon: CheckCircle2 },
  human_review:  { label: 'Human Review',  cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20', icon: Clock },
  rejected:      { label: 'Rejected',      cls: 'bg-red-500/15 text-red-400 border-red-500/20', icon: XCircle },
  approved:      { label: 'Approved',      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20', icon: CheckCircle2 },
};

const SEVERITY_COLOR: Record<string, string> = {
  critical: 'text-red-400 bg-red-500/10 border-red-500/20',
  warning:  'text-amber-400 bg-amber-500/10 border-amber-500/20',
  info:     'text-blue-400 bg-blue-500/10 border-blue-500/20',
};

function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color = score >= 85 ? '#10b981' : score >= 70 ? '#f59e0b' : '#ef4444';

  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1e293b" strokeWidth={6} />
      <motion.circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke={color} strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      <text
        x={size / 2} y={size / 2 + 5}
        textAnchor="middle" fill={color}
        fontSize={size * 0.22} fontWeight="700"
        style={{ transform: `rotate(90deg)`, transformOrigin: `${size / 2}px ${size / 2}px` }}
      >
        {Math.round(score)}
      </text>
    </svg>
  );
}

function DimBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] mb-1">
        <span className="text-slate-400">{label}</span>
        <span style={{ color }} className="font-bold">{value.toFixed(1)}</span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.6 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function FlagBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
      active ? 'bg-red-500/15 text-red-400 border-red-500/30' : 'bg-slate-800/40 text-slate-600 border-slate-700/40 line-through'
    }`}>
      {label}
    </span>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function EvaluationCenter() {
  const [selected, setSelected] = useState<typeof EVALUATIONS[0] | null>(null);
  const [decisionFilter, setDecisionFilter] = useState('all');
  const [approving, setApproving] = useState<string | null>(null);

  const filtered = EVALUATIONS.filter(e =>
    decisionFilter === 'all' || e.decision === decisionFilter
  );

  const handleApprove = (evalId: string) => {
    setApproving(evalId);
    setTimeout(() => setApproving(null), 1500);
  };

  const stats = {
    total: EVALUATIONS.length,
    autoApproved: EVALUATIONS.filter(e => e.decision === 'auto_approved').length,
    humanReview: EVALUATIONS.filter(e => e.decision === 'human_review').length,
    rejected: EVALUATIONS.filter(e => e.decision === 'rejected').length,
    avgScore: (EVALUATIONS.reduce((s, e) => s + e.overall, 0) / EVALUATIONS.length).toFixed(1),
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            Evaluation Center
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            AI governance · {stats.total} evaluations · avg score {stats.avgScore}/100
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        {[
          { label: 'Total',         value: stats.total,        color: 'text-slate-50' },
          { label: 'Auto-Approved', value: stats.autoApproved, color: 'text-green-400' },
          { label: 'Human Review',  value: stats.humanReview,  color: 'text-amber-400' },
          { label: 'Rejected',      value: stats.rejected,     color: 'text-red-400' },
          { label: 'Avg Score',     value: `${stats.avgScore}`, color: 'text-violet-400' },
        ].map(s => (
          <div key={s.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 text-center">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[11px] text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {['all', 'auto_approved', 'human_review', 'rejected'].map(f => (
          <button
            key={f}
            onClick={() => setDecisionFilter(f)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              decisionFilter === f
                ? 'bg-violet-600 text-white'
                : 'border border-slate-700/60 text-slate-500 hover:text-slate-300'
            }`}
          >
            {f === 'all' ? 'All' : f.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Evaluation list */}
        <div className="xl:col-span-2 space-y-3">
          {filtered.map((ev, i) => {
            const dcfg = DECISION_CONFIG[ev.decision] || DECISION_CONFIG.auto_approved;
            const DIcon = dcfg.icon;
            const scoreColor = ev.overall >= 85 ? '#10b981' : ev.overall >= 70 ? '#f59e0b' : '#ef4444';

            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                onClick={() => setSelected(selected?.id === ev.id ? null : ev)}
                className={`rounded-2xl border cursor-pointer transition-all p-4 ${
                  selected?.id === ev.id
                    ? 'border-violet-500/40 bg-violet-500/5'
                    : 'border-slate-700/60 bg-slate-900/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-4">
                  <ScoreRing score={ev.overall} size={56} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${dcfg.cls}`}>
                        <DIcon className="w-3 h-3" /> {dcfg.label}
                      </span>
                      {ev.reviewMs && (
                        <span className="text-[10px] text-slate-600">{ev.reviewMs}ms</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 font-mono">{ev.runId}</p>
                    <p className="text-[11px] text-slate-600 mt-1">{ev.createdAt}</p>

                    {/* Risk flags */}
                    {Object.values(ev.flags).some(Boolean) && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {ev.flags.overfitting   && <FlagBadge active label="Overfitting" />}
                        {ev.flags.leakage       && <FlagBadge active label="Data Leakage" />}
                        {ev.flags.hallucination && <FlagBadge active label="Hallucination" />}
                        {ev.flags.weakCitations && <FlagBadge active label="Weak Citations" />}
                        {ev.flags.missingEvidence&& <FlagBadge active label="Missing Evidence" />}
                      </div>
                    )}
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-600 flex-shrink-0 transition-transform ${selected?.id === ev.id ? 'rotate-90' : ''}`} />
                </div>

                {/* Mini dim bars */}
                <div className="grid grid-cols-4 gap-1.5 mt-3">
                  {[
                    { label: 'Data',     value: ev.scores.data,     color: '#3b82f6' },
                    { label: 'ML',       value: ev.scores.ml,       color: '#8b5cf6' },
                    { label: 'Research', value: ev.scores.research,  color: '#06b6d4' },
                    { label: 'Insight',  value: ev.scores.insight,   color: '#f59e0b' },
                  ].map(d => (
                    <div key={d.label}>
                      <div className="h-1 bg-slate-800 rounded-full overflow-hidden mb-0.5">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${d.value}%` }}
                          transition={{ duration: 0.5, delay: i * 0.07 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: d.color }}
                        />
                      </div>
                      <p className="text-[9px] text-slate-600 text-center">{d.label}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Detail panel */}
        <div className="xl:col-span-3">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="space-y-4"
              >
                {/* Score summary */}
                <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                  <div className="flex items-center gap-4 mb-5">
                    <ScoreRing score={selected.overall} size={72} />
                    <div>
                      <p className="text-lg font-bold text-slate-100">Overall Quality Score</p>
                      <p className="text-xs text-slate-500 mt-0.5">Run: {selected.runId}</p>
                      <div className="mt-2">
                        {(() => {
                          const dcfg = DECISION_CONFIG[selected.decision];
                          const DIcon = dcfg.icon;
                          return (
                            <span className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border w-fit ${dcfg.cls}`}>
                              <DIcon className="w-3.5 h-3.5" /> {dcfg.label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      { label: 'Data Quality',     value: selected.scores.data,     color: '#3b82f6' },
                      { label: 'ML Quality',        value: selected.scores.ml,       color: '#8b5cf6' },
                      { label: 'Research Quality',  value: selected.scores.research, color: '#06b6d4' },
                      { label: 'Insight Quality',   value: selected.scores.insight,  color: '#f59e0b' },
                    ].map(d => <DimBar key={d.label} {...d} />)}
                  </div>
                </div>

                {/* RAG Scores */}
                <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">RAG Evaluation</p>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Context Relevance', value: selected.rag.contextRelevance, color: '#06b6d4' },
                      { label: 'Citation Coverage', value: selected.rag.citationCoverage, color: '#8b5cf6' },
                      { label: 'Faithfulness',      value: selected.rag.faithfulness,      color: '#10b981' },
                    ].map(r => (
                      <div key={r.label} className="text-center rounded-xl bg-slate-800/40 p-3">
                        <p className="text-xl font-bold" style={{ color: r.color }}>
                          {(r.value * 100).toFixed(0)}%
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{r.label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Issues */}
                {selected.issues.length > 0 && (
                  <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
                      Issues & Feedback ({selected.issues.length})
                    </p>
                    <div className="space-y-3">
                      {selected.issues.map((issue, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.07 }}
                          className={`rounded-xl border p-4 ${SEVERITY_COLOR[issue.severity]}`}
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs font-semibold capitalize">{issue.severity} · {issue.category.replace('_', ' ')} → {issue.targetAgent}</p>
                              <p className="text-xs mt-1 text-slate-300">{issue.issue}</p>
                              <p className="text-xs mt-1.5 text-slate-400 border-l-2 border-current pl-2">
                                ✦ {issue.recommendation}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Human approval controls */}
                {selected.decision === 'human_review' && (
                  <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
                    <p className="text-sm font-semibold text-amber-300 mb-1 flex items-center gap-2">
                      <Clock className="w-4 h-4" /> Awaiting Human Decision
                    </p>
                    <p className="text-xs text-slate-400 mb-4">
                      Quality score {selected.overall.toFixed(1)}/100 requires your review before proceeding to report generation.
                    </p>
                    <div className="flex gap-3">
                      <motion.button
                        whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                        onClick={() => handleApprove(selected.id)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold transition-all"
                      >
                        {approving === selected.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ThumbsUp className="w-3.5 h-3.5" />}
                        Approve
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-semibold transition-all"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" /> Reject
                      </motion.button>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center h-80 rounded-2xl border border-dashed border-slate-700/60 text-slate-700"
              >
                <ShieldCheck className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">Select an evaluation to inspect</p>
                <p className="text-xs mt-1 opacity-60">Scores · RAG quality · Issues · Approval controls</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default EvaluationCenter;
