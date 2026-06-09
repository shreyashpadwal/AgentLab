/**
 * LearningDashboard — Module 7 agent intelligence & learning timeline.
 *
 * Shows:
 * - Knowledge growth chart (SVG area)
 * - Agent experience scores
 * - Learning event timeline
 * - Memory usage heatmap
 * - Cross-project insights panel
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, Zap, TrendingUp, BarChart3, Clock, Globe,
  CheckCircle2, Star, Sparkles, ArrowUpRight,
  Database, BookOpen, User, Activity, Target,
} from 'lucide-react';

// ── Simulated data ────────────────────────────────────────────────────────────

const KNOWLEDGE_GROWTH = [2, 3, 3, 4, 5, 5, 6, 8, 8, 10, 12, 14, 15, 16, 17, 18, 20, 22, 24, 26, 27, 28, 30];
const GROWTH_LABELS = ['Dec 1', '', '', '', 'Dec 5', '', '', '', 'Dec 9', '', '', '', 'Dec 13', '', 'Dec 15'];

const AGENT_EXPERIENCE = [
  { name: 'Planner',     emoji: '🗺️', xp: 87, runs: 12, memoriesCreated: 3,  memoriesUsed: 18, speciality: 'Strategy & Approach Detection' },
  { name: 'Analyst',     emoji: '📊', xp: 92, runs: 12, memoriesCreated: 8,  memoriesUsed: 24, speciality: 'Dataset Profiling & EDA' },
  { name: 'ML Engineer', emoji: '⚙️', xp: 95, runs: 12, memoriesCreated: 10, memoriesUsed: 21, speciality: 'Model Selection & Training' },
  { name: 'Researcher',  emoji: '🔬', xp: 83, runs: 12, memoriesCreated: 7,  memoriesUsed: 15, speciality: 'RAG Retrieval & Citations' },
  { name: 'Reviewer',    emoji: '✅', xp: 78, runs: 12, memoriesCreated: 4,  memoriesUsed: 12, speciality: 'Quality Assurance & Validation' },
  { name: 'Reporter',    emoji: '📝', xp: 71, runs: 12, memoriesCreated: 2,  memoriesUsed: 9,  speciality: 'Insight Synthesis & Reports' },
];

const LEARNING_EVENTS = [
  {
    id: '1', timestamp: '2025-12-15 12:05', event_type: 'insight_learned',
    agent: 'ML Engineer', emoji: '⚙️', impact: 'high',
    description: 'XGBoost identified as optimal model for telecom churn classification',
    detail: 'AUC-ROC: 0.9613 · Replaces RandomForest as default for this task type',
    memory_id: 'mem-001',
  },
  {
    id: '2', timestamp: '2025-12-15 11:50', event_type: 'memory_created',
    agent: 'Analyst', emoji: '📊', impact: 'medium',
    description: 'Dataset health profile stored for future reference',
    detail: 'customer_data.csv · 87k rows · Health: 84.5/100',
    memory_id: 'mem-003',
  },
  {
    id: '3', timestamp: '2025-12-15 11:30', event_type: 'memory_accessed',
    agent: 'Planner', emoji: '🗺️', impact: 'low',
    description: 'Retrieved 3 relevant memories before planning execution',
    detail: 'Model knowledge + cross-project + agent learning memories loaded',
    memory_id: null,
  },
  {
    id: '4', timestamp: '2025-12-15 11:00', event_type: 'insight_learned',
    agent: 'Researcher', emoji: '🔬', impact: 'high',
    description: '6-month retention intervention window confirmed across 3 documents',
    detail: '28% churn reduction proven · Evidence quality: High',
    memory_id: 'mem-004',
  },
  {
    id: '5', timestamp: '2025-12-14 16:45', event_type: 'model_improved',
    agent: 'ML Engineer', emoji: '⚙️', impact: 'medium',
    description: 'Optimal classification threshold learned: 0.37 (not default 0.50)',
    detail: 'Improves F1 by +4.2% on imbalanced churn datasets',
    memory_id: null,
  },
  {
    id: '6', timestamp: '2025-12-14 14:20', event_type: 'insight_learned',
    agent: 'Analyst', emoji: '📊', impact: 'high',
    description: 'Cross-project pattern: tenure <12m → 2.8× churn risk (verified)',
    detail: 'Confirmed across 4 independent churn prediction projects',
    memory_id: 'mem-002',
  },
  {
    id: '7', timestamp: '2025-12-13 10:00', event_type: 'memory_created',
    agent: 'Researcher', emoji: '🔬', impact: 'medium',
    description: 'SMOTE effectiveness stored from 47-paper meta-analysis',
    detail: '15-25% minority recall improvement · generalizes to all telecom datasets',
    memory_id: 'mem-005',
  },
  {
    id: '8', timestamp: '2025-12-12 09:30', event_type: 'memory_created',
    agent: 'ML Engineer', emoji: '⚙️', impact: 'high',
    description: 'Cross-project generalisation stored: class imbalance universal in churn',
    detail: '4 projects analysed · SMOTE k=5 optimal in all cases',
    memory_id: 'mem-007',
  },
];

const CROSS_PROJECT_INSIGHTS = [
  { insight: 'XGBoost wins on 100% of tabular classification tasks in this workspace', confidence: 0.95, usages: 4 },
  { insight: 'Tenure is top-3 predictor in every churn dataset analysed', confidence: 0.97, usages: 6 },
  { insight: 'Class imbalance (20-30%) is universal in churn prediction scenarios', confidence: 0.90, usages: 3 },
  { insight: 'SMOTE + stratified CV improves recall by 15-22% consistently', confidence: 0.88, usages: 5 },
];

// ── Sub-components ────────────────────────────────────────────────────────────

function KnowledgeGrowthChart() {
  const w = 560, h = 140;
  const maxV = Math.max(...KNOWLEDGE_GROWTH);
  const step = w / (KNOWLEDGE_GROWTH.length - 1);

  const points = KNOWLEDGE_GROWTH.map((v, i) => ({
    x: i * step, y: h - (v / maxV) * h * 0.9 + 10,
  }));

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD = `${pathD} L ${w} ${h} L 0 ${h} Z`;

  return (
    <div className="overflow-x-auto">
      <svg width={w} height={h + 24} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <motion.path d={areaD} fill="url(#growthGrad)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }} />
        <motion.path
          d={pathD} fill="none" stroke="#8b5cf6" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, ease: 'easeOut' }}
        />
        {points.map((p, i) => (
          <motion.circle key={i} cx={p.x} cy={p.y} r={3} fill="#8b5cf6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} />
        ))}
        {/* Labels */}
        {[0, 4, 8, 12, 14].map(i => (
          <text key={i} x={i * step} y={h + 18} textAnchor="middle" fill="#475569" fontSize={9} fontFamily="system-ui">
            {GROWTH_LABELS[i]}
          </text>
        ))}
      </svg>
    </div>
  );
}

const EVENT_STYLE: Record<string, { color: string; bg: string; icon: React.ElementType; label: string }> = {
  insight_learned: { color: 'text-violet-400', bg: 'bg-violet-500/20', icon: Sparkles, label: 'Insight' },
  memory_created:  { color: 'text-green-400',  bg: 'bg-green-500/20',  icon: Brain,    label: 'Memory' },
  memory_accessed: { color: 'text-blue-400',   bg: 'bg-blue-500/20',   icon: BookOpen, label: 'Retrieved' },
  model_improved:  { color: 'text-amber-400',  bg: 'bg-amber-500/20',  icon: TrendingUp,label: 'Improved' },
};

const IMPACT_BADGE: Record<string, string> = {
  high:   'bg-red-500/15 text-red-400',
  medium: 'bg-amber-500/15 text-amber-400',
  low:    'bg-green-500/15 text-green-400',
};

// ── Main page ─────────────────────────────────────────────────────────────────

export function LearningDashboard() {
  const [activeTab, setActiveTab] = useState<'timeline' | 'agents' | 'cross'>('timeline');

  const TABS = [
    { id: 'timeline', label: 'Timeline',       icon: Clock },
    { id: 'agents',   label: 'Agent XP',       icon: Brain },
    { id: 'cross',    label: 'Cross-Project',  icon: Globe },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
          <Activity className="w-6 h-6 text-green-400" />
          Learning Dashboard
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Agent intelligence · 30 memories · 8 learning events this week
        </p>
      </div>

      {/* Knowledge growth card */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Knowledge Growth</p>
            <p className="text-sm text-slate-300 mt-0.5">Total memories over time (Dec 2025)</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-violet-400">30</p>
            <p className="text-xs text-green-400 flex items-center gap-1 justify-end">
              <ArrowUpRight className="w-3 h-3" /> +85% vs last month
            </p>
          </div>
        </div>
        <KnowledgeGrowthChart />
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Learning Events',  value: '8',    sub: 'this week',   color: 'text-violet-400', icon: Sparkles },
          { label: 'Memories Created', value: '30',   sub: 'all time',    color: 'text-green-400',  icon: Brain },
          { label: 'Memories Used',    value: '99',   sub: 'total access',color: 'text-blue-400',   icon: BookOpen },
          { label: 'Cross-Project',    value: '4',    sub: 'insights',    color: 'text-amber-400',  icon: Globe },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <Icon className={`w-4 h-4 flex-shrink-0 ${stat.color}`} />
              <div>
                <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                <p className="text-[11px] text-slate-500">{stat.label}</p>
                <p className="text-[10px] text-slate-700">{stat.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-slate-900/60 rounded-xl p-1 border border-slate-800/60">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center ${
                activeTab === tab.id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {/* Timeline */}
          {activeTab === 'timeline' && (
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-[22px] top-0 bottom-0 w-px bg-slate-800" />

              <div className="space-y-4">
                {LEARNING_EVENTS.map((event, i) => {
                  const cfg = EVENT_STYLE[event.event_type] || EVENT_STYLE.memory_created;
                  const Icon = cfg.icon;
                  return (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="flex gap-4 pl-1"
                    >
                      {/* Timeline dot */}
                      <div className={`w-9 h-9 rounded-full ${cfg.bg} flex items-center justify-center flex-shrink-0 z-10 border border-slate-800`}>
                        <Icon className={`w-4 h-4 ${cfg.color}`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 rounded-xl border border-slate-700/60 bg-slate-900/60 p-4">
                        <div className="flex items-start justify-between gap-3 mb-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm">{event.emoji}</span>
                            <span className="text-xs font-semibold text-slate-300">{event.agent}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
                              {cfg.label}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${IMPACT_BADGE[event.impact]}`}>
                              {event.impact}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-600 flex-shrink-0">{event.timestamp}</span>
                        </div>
                        <p className="text-sm text-slate-200 font-medium">{event.description}</p>
                        <p className="text-xs text-slate-500 mt-1">{event.detail}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Agent XP */}
          {activeTab === 'agents' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AGENT_EXPERIENCE.map((agent, i) => (
                <motion.div
                  key={agent.name}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-2xl">{agent.emoji}</span>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-100">{agent.name}</p>
                      <p className="text-xs text-slate-500">{agent.speciality}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-violet-400">{agent.xp}</p>
                      <p className="text-[10px] text-slate-600">XP</p>
                    </div>
                  </div>

                  {/* XP bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                      <span>Experience Level</span><span>{agent.xp}/100</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${agent.xp}%` }}
                        transition={{ duration: 0.8, delay: i * 0.07 }}
                        className="h-full rounded-full"
                        style={{
                          background: `linear-gradient(to right, #8b5cf6, #6366f1)`,
                          boxShadow: `0 0 8px rgba(139,92,246,0.4)`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Runs',     value: agent.runs },
                      { label: 'Created',  value: agent.memoriesCreated },
                      { label: 'Used',     value: agent.memoriesUsed },
                    ].map(stat => (
                      <div key={stat.label} className="text-center rounded-lg bg-slate-800/40 py-2">
                        <p className="text-sm font-bold text-slate-200">{stat.value}</p>
                        <p className="text-[10px] text-slate-600">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {/* Cross-project */}
          {activeTab === 'cross' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-5 mb-4">
                <div className="flex items-start gap-3">
                  <Globe className="w-5 h-5 text-orange-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-orange-300">Cross-Project Intelligence</p>
                    <p className="text-xs text-slate-400 mt-1">
                      These insights were automatically learned by analysing patterns across all completed projects.
                      They are stored as global long-term memories and improve all future agent runs.
                    </p>
                  </div>
                </div>
              </div>

              {CROSS_PROJECT_INSIGHTS.map((insight, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-8 h-8 rounded-xl bg-orange-500/15 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-4 h-4 text-orange-400" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-100">{insight.insight}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <div className="flex-1">
                          <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                            <span>Confidence</span><span>{Math.round(insight.confidence * 100)}%</span>
                          </div>
                          <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${insight.confidence * 100}%` }}
                              transition={{ duration: 0.6, delay: i * 0.08 }}
                              className="h-full bg-orange-400 rounded-full"
                            />
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 flex-shrink-0">
                          Used in {insight.usages} projects
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default LearningDashboard;
