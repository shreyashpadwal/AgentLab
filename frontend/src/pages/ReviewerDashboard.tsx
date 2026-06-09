/**
 * ReviewerDashboard — Module 8: QA analytics, quality trends, audit trail.
 *
 * Three tabs:
 *   1. Quality Analytics — trend chart, distribution, top issues
 *   2. Agent Scorecards  — per-agent success rate + avg score
 *   3. Audit Trail       — full workflow history with decisions
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck, BarChart3, Clock, CheckCircle2, XCircle,
  AlertCircle, TrendingUp, TrendingDown, Brain, Zap,
  BookOpen, Database, ChevronRight, Info, Star,
  Activity, Target, Award, RefreshCw, Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface EvalMetrics {
  total_evaluations?: number;
  approval_rate?: number;
  avg_score?: number;
  avg_review_ms?: number;
  quality_trend?: Array<{ date: string; score: number; runs: number; approved: number; rejected: number }>;
  top_issues?: Array<{ issue: string; count: number; category: string; severity: string }>;
  agent_scorecards?: Array<{ name: string; emoji?: string; avgScore?: number; avg_score?: number; successRate?: number; success_rate?: number; retries?: number; totalRuns?: number; total_runs?: number; commonIssue?: string | null }>;
  audit_trail?: Array<{ id: string; timestamp: string; type: string; runId?: string; run_id?: string; score: number | null; actor: string; detail: string; icon?: string }>;
  score_distribution?: Array<{ range: string; count: number; color: string }>;
}

// ── Static config (only display-layer, not data) ──────────────────────────────

const AUDIT_COLORS: Record<string, string> = {
  auto_approved: 'text-green-400', human_review: 'text-amber-400',
  rejected: 'text-red-400', review_completed: 'text-blue-400',
  warning_raised: 'text-amber-400', critical_issue: 'text-red-400',
};

// ── Main ──────────────────────────────────────────────────────────────────────

export function ReviewerDashboard() {
  const [tab, setTab] = useState<'analytics' | 'agents' | 'audit'>('analytics');

  const { data: metrics, isLoading } = useQuery<EvalMetrics>({
    queryKey: ['evaluation-metrics'],
    queryFn: async () => {
      const res = await apiClient.get('/evaluation/metrics');
      return res.data ?? {};
    },
    onError: () => {
      toast.error('Failed to load evaluation metrics');
    },
  } as any);

  // Also fetch agent runs to show as audit trail fallback
  const { data: agentRunsData } = useQuery<any[]>({
    queryKey: ['agent-runs-reviewer'],
    queryFn: async () => {
      const res = await apiClient.get('/agent-runs?limit=20');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {},
  } as any);

  const QUALITY_TREND = metrics?.quality_trend ?? [];
  const TOP_ISSUES = metrics?.top_issues ?? [];
  const AGENT_SCORECARDS = metrics?.agent_scorecards ?? [];
  const AUDIT_TRAIL = metrics?.audit_trail ?? agentRunsData?.map((r: any) => ({
    id: r.id,
    timestamp: r.created_at ?? r.createdAt ?? '',
    type: r.status ?? 'review_completed',
    runId: r.id,
    score: r.quality_score ?? null,
    actor: 'Reviewer Agent',
    detail: r.summary ?? `Agent run ${r.id} — status: ${r.status ?? 'unknown'}`,
    icon: r.status === 'completed' ? '✅' : r.status === 'failed' ? '🚨' : '🔍',
  })) ?? [];
  const SCORE_DIST = metrics?.score_distribution ?? [];

  const globalStats = {
    evaluations: metrics?.total_evaluations ?? agentRunsData?.length ?? 0,
    approvalRate: metrics?.approval_rate != null ? `${(metrics.approval_rate * 100).toFixed(0)}%` : '—',
    avgScore: metrics?.avg_score != null ? metrics.avg_score.toFixed(1) : '—',
    avgReview: metrics?.avg_review_ms != null ? `${metrics.avg_review_ms}ms` : '—',
  };

  const TABS = [
    { id: 'analytics', label: 'Analytics',  icon: BarChart3 },
    { id: 'agents',    label: 'Agent QA',   icon: Brain },
    { id: 'audit',     label: 'Audit Trail',icon: Clock },
  ] as const;

  // ── Quality Trend Chart (SVG) ─────────────────────────────────────────────────
  function QualityTrendChart() {
    if (QUALITY_TREND.length < 2) {
      return (
        <div className="flex flex-col items-center justify-center h-32 text-slate-700">
          <BarChart3 className="w-8 h-8 mb-2 opacity-20" />
          <p className="text-sm">No trend data yet</p>
        </div>
      );
    }
    const W = 560, H = 130;
    const scores = QUALITY_TREND.map(d => d.score);
    const minScore = Math.max(0, Math.min(...scores) - 5);
    const maxScore = Math.min(100, Math.max(...scores) + 5);
    const range = maxScore - minScore || 1;
    const step = W / (QUALITY_TREND.length - 1);

    const points = QUALITY_TREND.map((d, i) => ({
      x: i * step,
      y: H - ((d.score - minScore) / range) * H * 0.85 + 10,
      ...d,
    }));

    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const areaD = `${pathD} L ${W} ${H} L 0 ${H} Z`;

    return (
      <div className="overflow-x-auto">
        <svg width={W} height={H + 30} style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="qaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <motion.path d={areaD} fill="url(#qaGrad)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
          <motion.path
            d={pathD} fill="none" stroke="#10b981" strokeWidth={2.5}
            strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
          />
          {points.map((p, i) => (
            <g key={i}>
              <motion.circle cx={p.x} cy={p.y} r={5} fill="#10b981" stroke="#0f172a" strokeWidth={2}
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.08 }} />
              <text x={p.x} y={H + 20} textAnchor="middle" fill="#475569" fontSize={9} fontFamily="system-ui">
                {new Date(p.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </text>
              <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#10b981" fontSize={9} fontWeight="700">
                {p.score.toFixed(1)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-rose-400" />
            Reviewer Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Quality governance · approval analytics · audit trail
          </p>
        </div>
      </div>

      {/* Global stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Evaluations', value: String(globalStats.evaluations), icon: ShieldCheck, color: 'text-violet-400', sub: 'all time' },
          { label: 'Approval Rate', value: globalStats.approvalRate, icon: CheckCircle2, color: 'text-green-400', sub: '' },
          { label: 'Avg Score',   value: globalStats.avgScore, icon: Star, color: 'text-amber-400', sub: 'out of 100' },
          { label: 'Avg Review',  value: globalStats.avgReview, icon: Zap, color: 'text-cyan-400', sub: 'latency' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <Icon className={`w-5 h-5 flex-shrink-0 ${s.color}`} />
              <div>
                <p className={`text-xl font-bold ${s.color}`}>{isLoading ? '…' : s.value}</p>
                <p className="text-[11px] text-slate-500">{s.label}</p>
                {s.sub && <p className="text-[10px] text-slate-700">{s.sub}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-slate-900/60 rounded-xl p-1 border border-slate-800/60">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center ${
                tab === t.id ? 'bg-rose-600 text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {/* Analytics tab */}
          {tab === 'analytics' && (
            <div className="space-y-5">
              {/* Trend chart */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Quality Score Trend</p>
                    <p className="text-sm text-slate-300 mt-0.5">Rolling average quality score across all evaluations</p>
                  </div>
                  {QUALITY_TREND.length > 0 && (
                    <div className="text-right">
                      <p className="text-2xl font-bold text-green-400">{QUALITY_TREND[QUALITY_TREND.length - 1]?.score.toFixed(1)}</p>
                      <p className="text-xs text-green-400 flex items-center gap-1 justify-end">
                        <TrendingUp className="w-3 h-3" /> Latest
                      </p>
                    </div>
                  )}
                </div>
                {isLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <Loader2 className="w-6 h-6 text-green-400 animate-spin" />
                  </div>
                ) : (
                  <QualityTrendChart />
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Score distribution */}
                <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Score Distribution</p>
                  {SCORE_DIST.length === 0 ? (
                    <div className="text-center py-6 text-slate-700">
                      <BarChart3 className="w-6 h-6 mx-auto mb-2 opacity-20" />
                      <p className="text-xs">No data yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {SCORE_DIST.map(d => {
                        const total = SCORE_DIST.reduce((s, x) => s + x.count, 0);
                        const pct = total > 0 ? (d.count / total) * 100 : 0;
                        return (
                          <div key={d.range}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-400 font-mono">{d.range}</span>
                              <span className="text-slate-500">{d.count} runs · {pct.toFixed(0)}%</span>
                            </div>
                            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.6 }}
                                className="h-full rounded-full"
                                style={{ backgroundColor: d.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Top issues */}
                <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Most Common Issues</p>
                  {TOP_ISSUES.length === 0 ? (
                    <div className="text-center py-6 text-slate-700">
                      <CheckCircle2 className="w-6 h-6 mx-auto mb-2 opacity-20" />
                      <p className="text-xs">No issues recorded</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {TOP_ISSUES.map((issue, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.07 }}
                          className="flex items-start gap-3"
                        >
                          <span className={`flex-shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full border mt-0.5 ${
                            issue.severity === 'critical' ? 'bg-red-500/15 text-red-400 border-red-500/20' :
                            issue.severity === 'warning'  ? 'bg-amber-500/15 text-amber-400 border-amber-500/20' :
                            'bg-blue-500/15 text-blue-400 border-blue-500/20'
                          }`}>
                            {issue.count}×
                          </span>
                          <div className="flex-1">
                            <p className="text-xs text-slate-300">{issue.issue}</p>
                            <p className="text-[10px] text-slate-600 capitalize">{issue.category}</p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Approval breakdown */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Decision Breakdown</p>
                <div className="text-center py-4 text-slate-600">
                  <p className="text-sm">Decision breakdown available after evaluation data is populated.</p>
                </div>
              </div>
            </div>
          )}

          {/* Agent QA tab */}
          {tab === 'agents' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {isLoading ? (
                <div className="col-span-3 flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 text-rose-400 animate-spin" />
                </div>
              ) : AGENT_SCORECARDS.length === 0 ? (
                <div className="col-span-3 text-center py-16 text-slate-700">
                  <Brain className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No agent scorecard data yet.</p>
                  <p className="text-xs mt-1 opacity-60">Scorecards are generated after evaluation runs complete.</p>
                </div>
              ) : (
                AGENT_SCORECARDS.map((agent, i) => {
                  const avgScore = agent.avgScore ?? agent.avg_score ?? 0;
                  const successRate = agent.successRate ?? agent.success_rate ?? 0;
                  const retries = agent.retries ?? 0;
                  const totalRuns = agent.totalRuns ?? agent.total_runs ?? 0;
                  const commonIssue = agent.commonIssue ?? null;
                  return (
                    <motion.div
                      key={agent.name}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5"
                    >
                      <div className="flex items-center gap-3 mb-4">
                        <span className="text-2xl">{agent.emoji ?? '🤖'}</span>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-slate-100">{agent.name}</p>
                          <p className="text-[10px] text-slate-500">{totalRuns} evaluations</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold" style={{
                            color: avgScore >= 90 ? '#10b981' : avgScore >= 85 ? '#3b82f6' : '#f59e0b'
                          }}>
                            {avgScore}
                          </p>
                          <p className="text-[10px] text-slate-600">avg score</p>
                        </div>
                      </div>

                      {/* Score bar */}
                      <div className="mb-3">
                        <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                          <span>Avg Quality Score</span><span>{avgScore}/100</span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${avgScore}%` }}
                            transition={{ duration: 0.7, delay: i * 0.08 }}
                            className="h-full rounded-full"
                            style={{
                              background: avgScore >= 90 ? '#10b981' : avgScore >= 85 ? '#3b82f6' : '#f59e0b',
                              boxShadow: `0 0 6px rgba(16,185,129,0.3)`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="text-center rounded-lg bg-slate-800/40 py-2">
                          <p className="text-sm font-bold text-green-400">{successRate}%</p>
                          <p className="text-[10px] text-slate-600">Success Rate</p>
                        </div>
                        <div className="text-center rounded-lg bg-slate-800/40 py-2">
                          <p className="text-sm font-bold text-amber-400">{retries}</p>
                          <p className="text-[10px] text-slate-600">Avg Retries</p>
                        </div>
                      </div>

                      {commonIssue ? (
                        <div className="flex items-start gap-2 text-xs text-amber-400 bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-2">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                          {commonIssue}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/5 border border-green-500/20 rounded-lg px-3 py-2">
                          <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                          No recurring issues
                        </div>
                      )}
                    </motion.div>
                  );
                })
              )}
            </div>
          )}

          {/* Audit Trail tab */}
          {tab === 'audit' && (
            <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/60 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-100">Complete Audit Trail</h3>
                <span className="text-[10px] text-slate-600 ml-auto">{AUDIT_TRAIL.length} events</span>
              </div>
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-rose-400 animate-spin" />
                </div>
              ) : AUDIT_TRAIL.length === 0 ? (
                <div className="text-center py-12 text-slate-700">
                  <Clock className="w-8 h-8 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No audit events yet.</p>
                  <p className="text-xs mt-1 opacity-60">Events appear after agent runs are evaluated.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/60">
                  {AUDIT_TRAIL.map((event: any, i: number) => (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.05 }}
                      className="p-4 hover:bg-slate-800/20 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-xl flex-shrink-0 mt-0.5">{event.icon ?? '📋'}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs font-semibold capitalize ${AUDIT_COLORS[event.type] || 'text-slate-400'}`}>
                              {event.type.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-600 font-mono">·</span>
                            <span className="text-[10px] text-slate-600 font-mono">{event.runId ?? event.run_id}</span>
                            {event.score !== null && event.score !== undefined && (
                              <span className="text-[10px] font-bold text-slate-400 ml-auto">
                                Score: {event.score}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{event.detail}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-600">
                            <span>{event.actor}</span>
                            <span>·</span>
                            <span>{event.timestamp ? new Date(event.timestamp).toLocaleString() : '—'}</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default ReviewerDashboard;
