/**
 * InsightsDashboard — Module 9: business insights, recommendations, risk matrix.
 *
 * Three tabs:
 *  1. Insights   — strategic / operational / opportunity / risk cards
 *  2. Recommendations — ranked priority actions with evidence
 *  3. Risk Matrix — risk severity × probability grid + cards
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lightbulb, Target, AlertTriangle, Sparkles, ChevronRight,
  TrendingUp, Zap, Globe, BookOpen, BarChart3, CheckCircle2,
  Star, Clock, Shield, ArrowUpRight, Info, AlertCircle, Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Insight {
  id: string;
  type: string;
  impact: string;
  confidence: number;
  icon?: string;
  title: string;
  insight?: string;
  summary?: string;
  evidence?: string[];
  createdAt?: string;
  created_at?: string;
}

interface Recommendation {
  id: string;
  priority: number;
  label: string;
  title: string;
  description?: string;
  impact?: string;
  confidence: number;
  category?: string;
  outcome?: string;
  evidence?: string[];
  implemented?: boolean;
}

interface Risk {
  id: string;
  type: string;
  severity: string;
  probability: number;
  impact: string;
  title: string;
  description?: string;
  mitigation?: string;
}

interface ReportWithInsights {
  id: string;
  insights?: Insight[];
  recommendations?: Recommendation[];
  risks?: Risk[];
  key_findings?: string[];
  business_impact?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const INSIGHT_TYPE_CONFIG: Record<string, { label: string; bg: string; text: string; border: string }> = {
  strategic:   { label: 'Strategic',   bg: 'bg-violet-500/10', text: 'text-violet-400', border: 'border-violet-500/20' },
  operational: { label: 'Operational', bg: 'bg-blue-500/10',   text: 'text-blue-400',   border: 'border-blue-500/20' },
  opportunity: { label: 'Opportunity', bg: 'bg-amber-500/10',  text: 'text-amber-400',  border: 'border-amber-500/20' },
  risk:        { label: 'Risk',        bg: 'bg-red-500/10',    text: 'text-red-400',    border: 'border-red-500/20' },
};

const PRIORITY_CONFIG: Record<string, string> = {
  critical: 'text-red-400 bg-red-500/10 border-red-500/20',
  high:     'text-orange-400 bg-orange-500/10 border-orange-500/20',
  medium:   'text-amber-400 bg-amber-500/10 border-amber-500/20',
  low:      'text-green-400 bg-green-500/10 border-green-500/20',
};

const SEVERITY_CONFIG: Record<string, { color: string; dot: string }> = {
  critical: { color: 'text-red-400',   dot: 'bg-red-500' },
  high:     { color: 'text-orange-400',dot: 'bg-orange-500' },
  medium:   { color: 'text-amber-400', dot: 'bg-amber-500' },
  low:      { color: 'text-green-400', dot: 'bg-green-500' },
};

const RISK_TYPE_ICON: Record<string, string> = {
  model: '⚙️', data: '🗄️', business: '💼', knowledge: '📚', operational: '🔧',
};

// ── Main ──────────────────────────────────────────────────────────────────────

export function InsightsDashboard() {
  const [tab, setTab] = useState<'insights' | 'recommendations' | 'risks'>('insights');
  const [selectedInsight, setSelectedInsight] = useState<Insight | null>(null);
  const [insightTypeFilter, setInsightTypeFilter] = useState('all');

  // Fetch the latest reports which contain insights/recommendations/risks
  const { data: reportsData, isLoading } = useQuery<ReportWithInsights[]>({
    queryKey: ['reports-insights'],
    queryFn: async () => {
      const res = await apiClient.get('/reports?limit=5');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {
      toast.error('Failed to load insights data');
    },
  } as any);

  // Aggregate insights/recommendations/risks from all reports
  const INSIGHTS: Insight[] = (reportsData ?? []).flatMap(r => r.insights ?? []);
  const RECOMMENDATIONS: Recommendation[] = (reportsData ?? []).flatMap(r => r.recommendations ?? []);
  const RISKS: Risk[] = (reportsData ?? []).flatMap(r => r.risks ?? []);

  const filteredInsights = INSIGHTS.filter(i => insightTypeFilter === 'all' || i.type === insightTypeFilter);

  const TABS = [
    { id: 'insights',        label: 'Insights',        icon: Sparkles },
    { id: 'recommendations', label: 'Recommendations', icon: Target },
    { id: 'risks',           label: 'Risk Matrix',     icon: AlertTriangle },
  ] as const;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Lightbulb className="w-6 h-6 text-amber-400" />
            Insights Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Business intelligence · {INSIGHTS.length} insights · {RECOMMENDATIONS.length} recommendations · {RISKS.length} risks
          </p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'High-Impact',    value: INSIGHTS.filter(i => i.impact === 'high').length, color: 'text-red-400', icon: Zap },
          { label: 'Strategic',      value: INSIGHTS.filter(i => i.type === 'strategic').length, color: 'text-violet-400', icon: Globe },
          { label: 'P1-P2 Actions',  value: RECOMMENDATIONS.filter(r => r.priority <= 2).length, color: 'text-orange-400', icon: Target },
          { label: 'Open Risks',     value: RISKS.length, color: 'text-amber-400', icon: AlertTriangle },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <Icon className={`w-4 h-4 ${s.color}`} />
              <div>
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[11px] text-slate-500">{s.label}</p>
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
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center ${
                tab === t.id ? 'bg-amber-600 text-white' : 'text-slate-500 hover:text-slate-300'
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
          {/* Insights tab */}
          {tab === 'insights' && (
            <div>
              {/* Type filter */}
              <div className="flex gap-2 mb-4 flex-wrap">
                {['all', 'strategic', 'operational', 'opportunity', 'risk'].map(f => {
                  const cfg = INSIGHT_TYPE_CONFIG[f] || { text: 'text-slate-400', bg: '', border: '' };
                  return (
                    <button key={f} onClick={() => setInsightTypeFilter(f)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                        insightTypeFilter === f
                          ? `${cfg.bg} ${cfg.text} border ${cfg.border}`
                          : 'border border-slate-700/60 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  );
                })}
              </div>

              {filteredInsights.length === 0 ? (
                <div className="text-center py-16 text-slate-700">
                  <Lightbulb className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">
                    {INSIGHTS.length === 0
                      ? 'No insights yet. Insights are generated after agent runs complete and reports are approved.'
                      : 'No insights match the selected filter.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredInsights.map((ins, i) => {
                    const cfg = INSIGHT_TYPE_CONFIG[ins.type] || INSIGHT_TYPE_CONFIG.strategic;
                    const isSelected = selectedInsight?.id === ins.id;
                    return (
                      <motion.div
                        key={ins.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.07 }}
                        onClick={() => setSelectedInsight(isSelected ? null : ins)}
                        className={`rounded-2xl border cursor-pointer transition-all p-5 ${
                          isSelected ? `${cfg.bg} ${cfg.border} border` : 'border-slate-700/60 bg-slate-900/60 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <span className="text-2xl">{ins.icon ?? '💡'}</span>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                                {cfg.label}
                              </span>
                              <span className={`text-[10px] font-semibold ${ins.impact === 'high' ? 'text-red-400' : ins.impact === 'medium' ? 'text-amber-400' : 'text-green-400'}`}>
                                {ins.impact} impact
                              </span>
                              <span className="text-[10px] text-slate-600 ml-auto">{Math.round(ins.confidence * 100)}%</span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-100">{ins.title}</h3>
                          </div>
                        </div>

                        <p className={`text-xs text-slate-400 leading-relaxed ${isSelected ? '' : 'line-clamp-3'}`}>
                          {ins.insight ?? ins.summary}
                        </p>

                        <AnimatePresence>
                          {isSelected && ins.evidence && ins.evidence.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="mt-4 pt-4 border-t border-slate-800/60"
                            >
                              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2">Supporting Evidence</p>
                              <div className="space-y-1.5">
                                {ins.evidence.map((ev, j) => (
                                  <div key={j} className="flex items-start gap-2 text-xs text-slate-400">
                                    <span className={`flex-shrink-0 mt-0.5 ${cfg.text}`}>✓</span>{ev}
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Recommendations tab */}
          {tab === 'recommendations' && (
            <div className="space-y-4">
              {RECOMMENDATIONS.length === 0 ? (
                <div className="text-center py-16 text-slate-700">
                  <Target className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No recommendations yet. Generated after agent runs complete.</p>
                </div>
              ) : (
                RECOMMENDATIONS.map((rec, i) => {
                  const pCls = PRIORITY_CONFIG[rec.label] || PRIORITY_CONFIG.medium;
                  return (
                    <motion.div
                      key={rec.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5"
                    >
                      <div className="flex items-start gap-4">
                        {/* Priority badge */}
                        <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center flex-shrink-0 ${pCls}`}>
                          <span className="text-sm font-black">P{rec.priority}</span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${pCls}`}>
                                  {rec.label.toUpperCase()}
                                </span>
                                {rec.category && <span className="text-[10px] text-slate-500">{rec.category}</span>}
                              </div>
                              <h3 className="text-sm font-bold text-slate-100">{rec.title}</h3>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-bold text-violet-400">{Math.round(rec.confidence * 100)}%</p>
                              <p className="text-[10px] text-slate-600">confidence</p>
                            </div>
                          </div>

                          {rec.description && <p className="text-xs text-slate-400 mb-3">{rec.description}</p>}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {rec.impact && (
                              <div className="rounded-xl bg-slate-800/40 p-3">
                                <p className="text-[10px] font-semibold text-slate-500 uppercase mb-1">Expected Impact</p>
                                <p className="text-xs text-green-400">{rec.impact}</p>
                              </div>
                            )}
                            {rec.outcome && (
                              <div className="rounded-xl bg-slate-800/40 p-3">
                                <p className="text-[10px] font-semibold text-slate-500 uppercase mb-1">Expected Outcome</p>
                                <p className="text-xs text-slate-300 line-clamp-2">{rec.outcome}</p>
                              </div>
                            )}
                          </div>

                          {rec.evidence && rec.evidence.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-3">
                              {rec.evidence.slice(0, 2).map((ev, j) => (
                                <span key={j} className="text-[10px] bg-slate-800/60 text-slate-500 border border-slate-700/40 px-2 py-0.5 rounded-full">
                                  {ev}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}

          {/* Risk Matrix tab */}
          {tab === 'risks' && (
            <div>
              {/* 2×2 risk matrix visual */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 mb-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Risk Matrix (Probability × Impact)</p>
                <div className="grid grid-cols-2 gap-1 max-w-xs mx-auto mb-3">
                  {[
                    { label: 'High Prob / High Impact',  bg: 'bg-red-500/20 border-red-500/30',    icon: '🚨' },
                    { label: 'Low Prob / High Impact',   bg: 'bg-amber-500/20 border-amber-500/30',icon: '⚠️' },
                    { label: 'High Prob / Low Impact',   bg: 'bg-amber-500/20 border-amber-500/30',icon: '⚠️' },
                    { label: 'Low Prob / Low Impact',    bg: 'bg-green-500/20 border-green-500/30',icon: '✅' },
                  ].map((cell, i) => (
                    <div key={i} className={`h-16 rounded-xl border ${cell.bg} flex items-center justify-center text-xl`}>
                      {cell.icon}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 text-center max-w-xs mx-auto">
                  <span>Low Impact</span><span>High Impact</span>
                </div>
              </div>

              {RISKS.length === 0 ? (
                <div className="text-center py-12 text-slate-700">
                  <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No risks identified yet.</p>
                  <p className="text-xs mt-1 opacity-60">Risks are identified during analysis runs.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {RISKS.map((risk, i) => {
                    const scfg = SEVERITY_CONFIG[risk.severity] || SEVERITY_CONFIG.medium;
                    return (
                      <motion.div
                        key={risk.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08 }}
                        className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5"
                      >
                        <div className="flex items-start gap-4">
                          <div className="text-2xl flex-shrink-0">{RISK_TYPE_ICON[risk.type] || '⚠️'}</div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`w-2 h-2 rounded-full ${scfg.dot}`} />
                              <span className={`text-[10px] font-bold uppercase ${scfg.color}`}>
                                {risk.severity} severity
                              </span>
                              <span className="text-[10px] text-slate-600">·</span>
                              <span className="text-[10px] text-slate-500 capitalize">{risk.type} risk</span>
                              <span className="text-[10px] text-slate-600 ml-auto">
                                prob: {Math.round(risk.probability * 100)}%
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-100 mb-2">{risk.title}</h3>
                            {risk.description && <p className="text-xs text-slate-400 mb-3">{risk.description}</p>}
                            {risk.mitigation && (
                              <div className="flex items-start gap-2 text-xs text-green-400 bg-green-500/5 border border-green-500/20 rounded-xl px-3 py-2">
                                <Shield className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                <span><strong>Mitigation:</strong> {risk.mitigation}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default InsightsDashboard;
