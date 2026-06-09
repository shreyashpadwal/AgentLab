/**
 * ExecutiveDashboard — Module 9: high-level business view.
 *
 * Panels:
 * - KPI scorecard row (projects, runs, quality, insights)
 * - Quality trend + platform analytics chart
 * - Top recommendations ranked list
 * - Business insights cards
 * - Recent activity timeline
 * - Platform usage stats
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp, BarChart3, Brain, ShieldCheck,
  FileText, Zap, Star, ChevronRight, ArrowUpRight,
  CheckCircle2, AlertCircle, Clock, Sparkles,
  Database, BookOpen, Activity, Target, Globe,
  Award, Lightbulb, AlertTriangle, Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Stats {
  agent_runs?: number;
  avg_quality?: number;
  reports_ready?: number;
  insights_count?: number;
  memory_count?: number;
  best_model_auc?: number;
  best_model_name?: string;
  approval_rate?: number;
  avg_model_auc?: number;
  knowledge_items?: number;
  evaluations_run?: number;
  report_downloads?: number;
  avg_run_time_s?: number;
  quality_trend?: number[];
  trend_labels?: string[];
  recommendations?: Array<{
    id: string; priority: number; label: string; title: string;
    confidence: number; impact: string; category: string;
  }>;
  insights?: Array<{
    id: string; type: string; icon?: string; title: string;
    confidence: number; impact: string; summary: string;
  }>;
  recent_activity?: Array<{
    id: string; icon?: string; msg: string; time: string; tag: string; color?: string;
  }>;
}

// ── Static config (display-layer only) ──────────────────────────────────────

const PRIORITY_CONFIG: Record<string, { bg: string; text: string }> = {
  critical: { bg: 'bg-red-500/15 border-red-500/20', text: 'text-red-400' },
  high:     { bg: 'bg-orange-500/15 border-orange-500/20', text: 'text-orange-400' },
  medium:   { bg: 'bg-amber-500/15 border-amber-500/20', text: 'text-amber-400' },
  low:      { bg: 'bg-green-500/15 border-green-500/20', text: 'text-green-400' },
};

const INSIGHT_TYPE_CONFIG: Record<string, { bg: string; text: string }> = {
  strategic:   { bg: 'border-violet-500/20 bg-violet-500/5', text: 'text-violet-400' },
  operational: { bg: 'border-blue-500/20 bg-blue-500/5',   text: 'text-blue-400' },
  opportunity: { bg: 'border-amber-500/20 bg-amber-500/5', text: 'text-amber-400' },
  risk:        { bg: 'border-red-500/20 bg-red-500/5',     text: 'text-red-400' },
};

// ── Quality Trend Chart ───────────────────────────────────────────────────────

function TrendChart({ values, labels }: { values: number[]; labels: string[] }) {
  if (values.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center h-32 text-slate-700">
        <BarChart3 className="w-8 h-8 mb-2 opacity-20" />
        <p className="text-sm">No trend data yet</p>
      </div>
    );
  }
  const W = 520, H = 110;
  const min = Math.max(0, Math.min(...values) - 5);
  const max = Math.min(100, Math.max(...values) + 5);
  const range = max - min || 1;
  const step = W / (values.length - 1);

  const pts = values.map((v, i) => ({
    x: i * step,
    y: H - ((v - min) / range) * H * 0.85 + 8,
    v,
  }));

  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD = `${pathD} L ${W} ${H} L 0 ${H} Z`;

  return (
    <svg width={W} height={H + 24} style={{ overflow: 'visible', maxWidth: '100%' }}>
      <defs>
        <linearGradient id="execGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
          <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
        </linearGradient>
      </defs>
      <motion.path d={areaD} fill="url(#execGrad)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
      <motion.path d={pathD} fill="none" stroke="#10b981" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: 'easeOut' }} />
      {pts.map((p, i) => (
        <g key={i}>
          <motion.circle cx={p.x} cy={p.y} r={4.5} fill="#10b981" stroke="#0f172a" strokeWidth={2}
            initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.1 }} />
          <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#10b981" fontSize={9} fontWeight="700">{p.v}</text>
          <text x={p.x} y={H + 18} textAnchor="middle" fill="#475569" fontSize={9}>{labels[i] ?? ''}</text>
        </g>
      ))}
    </svg>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function ExecutiveDashboard() {
  const { data: stats, isLoading } = useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: async () => {
      const res = await apiClient.get('/stats');
      return res.data ?? {};
    },
    onError: () => {
      toast.error('Failed to load dashboard stats');
    },
  } as any);

  const kpiValue = (v: number | undefined, fallback = '—', decimals = 0) =>
    v != null ? (decimals > 0 ? v.toFixed(decimals) : String(v)) : fallback;

  const KPIs = [
    { label: 'Agent Runs',    value: kpiValue(stats?.agent_runs),        color: 'text-violet-400', icon: Zap,         bg: 'bg-violet-500/10', sub: '' },
    { label: 'Avg Quality',   value: kpiValue(stats?.avg_quality, '—', 1), color: 'text-green-400', icon: ShieldCheck, bg: 'bg-green-500/10', sub: '' },
    { label: 'Reports Ready', value: kpiValue(stats?.reports_ready),     color: 'text-blue-400',   icon: FileText,    bg: 'bg-blue-500/10', sub: '' },
    { label: 'Insights',      value: kpiValue(stats?.insights_count),    color: 'text-amber-400',  icon: Sparkles,    bg: 'bg-amber-500/10', sub: '' },
    { label: 'Memories',      value: kpiValue(stats?.memory_count),      color: 'text-cyan-400',   icon: Brain,       bg: 'bg-cyan-500/10', sub: '' },
    { label: 'Best Model AUC', value: stats?.best_model_auc != null ? stats.best_model_auc.toFixed(3) : '—',
      color: 'text-rose-400', icon: Award, bg: 'bg-rose-500/10',
      sub: stats?.best_model_name ?? '' },
  ];

  const qualityTrend = stats?.quality_trend ?? [];
  const trendLabels = stats?.trend_labels ?? qualityTrend.map((_, i) => `Day ${i + 1}`);
  const TOP_RECS = stats?.recommendations ?? [];
  const INSIGHTS = stats?.insights ?? [];
  const ACTIVITY = stats?.recent_activity ?? [];

  const platformStats = [
    { label: 'Approval Rate',    value: stats?.approval_rate != null ? `${(stats.approval_rate * 100).toFixed(0)}%` : '—', icon: CheckCircle2, color: 'text-green-400' },
    { label: 'Avg Model AUC',    value: stats?.avg_model_auc != null ? stats.avg_model_auc.toFixed(4) : '—', icon: BarChart3, color: 'text-violet-400' },
    { label: 'Knowledge Items',  value: kpiValue(stats?.knowledge_items), icon: Brain, color: 'text-cyan-400' },
    { label: 'Evaluations Run',  value: kpiValue(stats?.evaluations_run), icon: ShieldCheck, color: 'text-blue-400' },
    { label: 'Report Downloads', value: kpiValue(stats?.report_downloads), icon: FileText, color: 'text-amber-400' },
    { label: 'Avg Run Time',     value: stats?.avg_run_time_s != null ? `${stats.avg_run_time_s.toFixed(1)}s` : '—', icon: Zap, color: 'text-rose-400' },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-rose-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Target className="w-6 h-6 text-rose-400" />
            Executive Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Business intelligence overview
          </p>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-xs text-slate-500">Platform Status</p>
          <p className="text-sm font-bold text-green-400 flex items-center gap-1 justify-end">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            All Systems Operational
          </p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        {KPIs.map((kpi, i) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-4"
            >
              <div className={`w-8 h-8 rounded-xl ${kpi.bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <p className={`text-xl font-bold ${kpi.color}`}>{kpi.value}</p>
              <p className="text-[11px] text-slate-400 font-medium">{kpi.label}</p>
              {kpi.sub && <p className="text-[10px] text-slate-600 mt-0.5">{kpi.sub}</p>}
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-5">
        {/* Quality trend */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Quality Score Trend</p>
              <p className="text-sm text-slate-300 mt-0.5">Rolling quality score across all agent runs</p>
            </div>
            {qualityTrend.length > 0 && (
              <div className="text-right">
                <p className="text-2xl font-bold text-green-400">{qualityTrend[qualityTrend.length - 1]}</p>
                <p className="text-xs text-green-400 flex items-center gap-1 justify-end">
                  <ArrowUpRight className="w-3 h-3" /> Latest
                </p>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <TrendChart values={qualityTrend} labels={trendLabels} />
          </div>
        </div>

        {/* Platform stats */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Platform Intelligence</p>
          <div className="space-y-3">
            {platformStats.map(s => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-800/30 transition-colors">
                  <Icon className={`w-4 h-4 flex-shrink-0 ${s.color}`} />
                  <span className="text-xs text-slate-400 flex-1">{s.label}</span>
                  <span className={`text-sm font-bold ${s.color}`}>{s.value}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
        {/* Top recommendations */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-4 h-4 text-rose-400" />
            <p className="text-sm font-bold text-slate-100">Top Recommendations</p>
            <span className="ml-auto text-[10px] text-slate-600">{TOP_RECS.length} active</span>
          </div>
          {TOP_RECS.length === 0 ? (
            <div className="text-center py-8 text-slate-700">
              <Target className="w-8 h-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No recommendations yet.</p>
              <p className="text-xs mt-1 opacity-60">Generated after agent runs complete.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {TOP_RECS.map((rec, i) => {
                const cfg = PRIORITY_CONFIG[rec.label] || PRIORITY_CONFIG.medium;
                return (
                  <motion.div
                    key={rec.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                    className={`rounded-xl border p-3 ${cfg.bg}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className={`text-lg font-black flex-shrink-0 ${cfg.text}`}>P{rec.priority}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-200 leading-snug">{rec.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`text-[10px] font-bold ${cfg.text}`}>{rec.category}</span>
                          <span className="text-[10px] text-slate-600">·</span>
                          <span className="text-[10px] text-slate-500">{rec.impact}</span>
                          <span className="text-[10px] text-slate-600 ml-auto">{Math.round(rec.confidence * 100)}% conf.</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Business insights */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <p className="text-sm font-bold text-slate-100">Business Insights</p>
            <span className="ml-auto text-[10px] text-slate-600">{INSIGHTS.length} generated</span>
          </div>
          {INSIGHTS.length === 0 ? (
            <div className="text-center py-8 text-slate-700">
              <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No insights yet.</p>
              <p className="text-xs mt-1 opacity-60">Generated after analysis runs complete.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {INSIGHTS.map((ins, i) => {
                const cfg = INSIGHT_TYPE_CONFIG[ins.type] || INSIGHT_TYPE_CONFIG.strategic;
                return (
                  <motion.div
                    key={ins.id}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.07 }}
                    className={`rounded-xl border p-3 ${cfg.bg}`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-base">{ins.icon ?? '💡'}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className={`text-[10px] font-bold uppercase ${cfg.text}`}>{ins.type}</p>
                          <span className="text-[10px] text-slate-600">·</span>
                          <span className={`text-[10px] font-semibold ${ins.impact === 'high' ? 'text-red-400' : 'text-amber-400'}`}>
                            {ins.impact} impact
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-200 leading-snug">{ins.title}</p>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{ins.summary}</p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Activity timeline */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-4 h-4 text-slate-400" />
          <p className="text-sm font-bold text-slate-100">Recent Activity</p>
        </div>
        {ACTIVITY.length === 0 ? (
          <div className="text-center py-8 text-slate-700">
            <Activity className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No recent activity yet.</p>
            <p className="text-xs mt-1 opacity-60">Activity appears after agent runs complete.</p>
          </div>
        ) : (
          <div className="relative">
            <div className="absolute left-5 top-0 bottom-0 w-px bg-slate-800" />
            <div className="space-y-3">
              {ACTIVITY.map((a, i) => (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="flex items-start gap-4 pl-1"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 z-10 text-sm">
                    {a.icon ?? '📋'}
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-300">{a.msg}</p>
                      <p className="text-[10px] text-slate-600 mt-0.5">{a.time}</p>
                    </div>
                    <span className={`text-[10px] font-bold flex-shrink-0 ${a.color ?? 'text-slate-400'}`}>{a.tag}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ExecutiveDashboard;
