/**
 * MLDashboard — Module 5 ML engine dashboard.
 *
 * Shows: model leaderboard, best model metrics, feature importance,
 * business insights panel, training config summary.
 *
 * Tab: Train | Leaderboard | Insights
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cpu, Trophy, Zap, Brain, CheckCircle2, AlertCircle,
  BarChart3, Sparkles, Target, Clock, Play, Loader2,
  ChevronRight, TrendingUp, Shield, ArrowUpRight, BookOpen,
} from 'lucide-react';
import {
  HorizontalBar, GaugeArc, RankBadge,
} from '@/components/charts/AnalyticsCharts';
import toast from 'react-hot-toast';

// ── Simulated state ──────────────────────────────────────────────────────────

const ML_RESULTS = {
  status: 'completed',
  taskType: 'classification',
  targetColumn: 'Churn',
  bestModelName: 'XGBoost',
  trainingDurationMs: 12_400,
  trainSize: 72_000,
  testSize: 18_000,

  bestMetrics: {
    accuracy:  0.9142,
    f1_score:  0.9087,
    precision: 0.9103,
    recall:    0.9072,
    roc_auc:   0.9613,
  },

  leaderboard: [
    { rank: 1, model_name: 'XGBoost',           primary_metric: 0.9613, is_best: true,
      metrics: { accuracy: 0.9142, f1_score: 0.9087, precision: 0.9103, recall: 0.9072, roc_auc: 0.9613, training_time_ms: 3200 } },
    { rank: 2, model_name: 'Random Forest',      primary_metric: 0.9341, is_best: false,
      metrics: { accuracy: 0.8847, f1_score: 0.8792, precision: 0.8820, recall: 0.8764, roc_auc: 0.9341, training_time_ms: 5800 } },
    { rank: 3, model_name: 'Decision Tree',      primary_metric: 0.8715, is_best: false,
      metrics: { accuracy: 0.8512, f1_score: 0.8440, precision: 0.8487, recall: 0.8395, roc_auc: 0.8715, training_time_ms: 420 } },
    { rank: 4, model_name: 'Logistic Regression',primary_metric: 0.8442, is_best: false,
      metrics: { accuracy: 0.8193, f1_score: 0.8101, precision: 0.8165, recall: 0.8039, roc_auc: 0.8442, training_time_ms: 680 } },
  ],

  featureImportance: [
    { rank: 1, feature: 'tenure',          importance: 0.3124, importance_pct: 18.5 },
    { rank: 2, feature: 'MonthlyCharges',  importance: 0.2891, importance_pct: 17.1 },
    { rank: 3, feature: 'TotalCharges',    importance: 0.2013, importance_pct: 11.9 },
    { rank: 4, feature: 'Contract',        importance: 0.1872, importance_pct: 11.1 },
    { rank: 5, feature: 'InternetService', importance: 0.1423, importance_pct: 8.4  },
    { rank: 6, feature: 'PaymentMethod',   importance: 0.0981, importance_pct: 5.8  },
    { rank: 7, feature: 'PaperlessBilling',importance: 0.0834, importance_pct: 4.9  },
    { rank: 8, feature: 'TechSupport',     importance: 0.0723, importance_pct: 4.3  },
  ],

  businessInsights: [
    { insight: 'XGBoost achieves 91.4% accuracy and AUC-ROC of 0.961, indicating strong discriminative ability for churn prediction.', category: 'performance', confidence: 0.97 },
    { insight: 'Customers with tenure < 12 months are 3.2× more likely to churn — early engagement programs could significantly reduce attrition.', category: 'action', confidence: 0.93 },
    { insight: 'High monthly charges (> $70) combined with month-to-month contracts are the strongest joint churn indicator.', category: 'feature', confidence: 0.91 },
    { insight: 'Tech Support lack correlates with +28% churn probability. Bundled support upsells may improve retention by 12–18%.', category: 'action', confidence: 0.88 },
    { insight: 'Model F1-score of 0.909 across all thresholds — suitable for production deployment with monitoring.', category: 'performance', confidence: 0.95 },
    { insight: 'Online payment methods reduce churn by 15% vs electronic check — suggest payment method switching incentives.', category: 'action', confidence: 0.85 },
  ],

  preprocessingPipeline: {
    numeric_columns: ['tenure', 'MonthlyCharges', 'TotalCharges', 'SeniorCitizen'],
    categorical_columns: ['Contract', 'InternetService', 'PaymentMethod', 'PaperlessBilling'],
    steps: ['SimpleImputer(median)', 'StandardScaler', 'OneHotEncoder(handle_unknown=ignore)', 'SMOTE(k=5)'],
  },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, color = '' }: {
  label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4">
      <p className="text-[11px] text-slate-500 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${color || 'text-slate-50'}`}>{value}</p>
      {sub && <p className="text-xs text-slate-600 mt-0.5">{sub}</p>}
    </div>
  );
}

const INSIGHT_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  performance: { icon: Trophy,     color: 'text-violet-400', bg: 'bg-violet-500/10 border-violet-500/20' },
  action:      { icon: Zap,        color: 'text-green-400',  bg: 'bg-green-500/10 border-green-500/20' },
  feature:     { icon: TrendingUp, color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20' },
  risk:        { icon: AlertCircle,color: 'text-amber-400',  bg: 'bg-amber-500/10 border-amber-500/20' },
};

// ── Train Form ────────────────────────────────────────────────────────────────

function TrainPanel({ onStart }: { onStart: () => void }) {
  const [target, setTarget] = useState('Churn');
  const [taskType, setTaskType] = useState('auto');
  const [tuneHyper, setTuneHyper] = useState(false);

  return (
    <div className="max-w-2xl space-y-5">
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-6 space-y-5">
        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-2">Target Column *</label>
          <input
            value={target}
            onChange={e => setTarget(e.target.value)}
            placeholder="e.g. Churn, price, fraud"
            className="w-full bg-slate-800/60 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-violet-500/50 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-400 mb-2">Task Type</label>
          <div className="grid grid-cols-3 gap-2">
            {['auto', 'classification', 'regression'].map(t => (
              <button
                key={t}
                onClick={() => setTaskType(t)}
                className={`py-2.5 rounded-xl border text-sm font-medium capitalize transition-all ${
                  taskType === t
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'border-slate-700/60 text-slate-400 hover:border-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 py-3 px-4 rounded-xl border border-slate-700/60 bg-slate-800/20">
          <input
            type="checkbox"
            id="tune"
            checked={tuneHyper}
            onChange={e => setTuneHyper(e.target.checked)}
            className="w-4 h-4 accent-violet-500"
          />
          <label htmlFor="tune" className="text-sm text-slate-300 cursor-pointer">
            Enable hyperparameter tuning (RandomizedSearch CV — adds ~3min)
          </label>
        </div>

        <div className="rounded-xl bg-slate-800/30 border border-slate-700/40 p-4">
          <p className="text-xs font-semibold text-slate-400 mb-2">Models that will be trained</p>
          <div className="flex flex-wrap gap-2">
            {['XGBoost', 'Random Forest', 'Decision Tree', 'Logistic Regression'].map(m => (
              <span key={m} className="text-[11px] bg-slate-800 text-slate-400 border border-slate-700/60 px-2.5 py-1 rounded-lg">
                {m}
              </span>
            ))}
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
          onClick={onStart}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-violet-500/20 transition-all"
        >
          <Play className="w-4 h-4" /> Start Training
        </motion.button>
      </div>

      {/* Pipeline preview */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Preprocessing Pipeline</p>
        <div className="space-y-2">
          {ML_RESULTS.preprocessingPipeline.steps.map((step, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-violet-500/20 text-violet-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                {i + 1}
              </span>
              <span className="text-xs font-mono text-slate-400">{step}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function MLDashboard() {
  const [activeTab, setActiveTab] = useState<'train' | 'leaderboard' | 'insights'>('leaderboard');
  const [isTraining, setIsTraining] = useState(false);
  const d = ML_RESULTS;

  const handleStart = () => {
    setIsTraining(true);
    toast('🤖 Training 4 models in parallel...', { icon: '⚡' });
    setTimeout(() => {
      setIsTraining(false);
      setActiveTab('leaderboard');
      toast.success('✅ Training complete! XGBoost won with AUC-ROC 0.9613', { duration: 5000 });
    }, 5000);
  };

  const TABS = [
    { id: 'train',       label: 'Configure',  icon: Target },
    { id: 'leaderboard', label: 'Leaderboard',icon: Trophy },
    { id: 'insights',    label: 'Insights',   icon: Brain  },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Cpu className="w-6 h-6 text-violet-400" />
            ML Engine
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            AutoML · 4 models · XGBoost selected as best ·
            Target: <span className="text-violet-400 font-semibold">{d.targetColumn}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs font-bold text-green-400 bg-green-500/10 border border-green-500/20 px-3 py-1.5 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" /> Training complete
          </span>
          <span className="text-xs text-slate-500">{(d.trainingDurationMs / 1000).toFixed(1)}s</span>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        <MetricCard label="Best Model"   value="XGBoost"  color="text-violet-400" />
        <MetricCard label="AUC-ROC"      value={d.bestMetrics.roc_auc.toFixed(4)}  color="text-green-400" />
        <MetricCard label="Accuracy"     value={`${(d.bestMetrics.accuracy * 100).toFixed(1)}%`} />
        <MetricCard label="F1 Score"     value={d.bestMetrics.f1_score.toFixed(4)} />
        <MetricCard label="Train / Test" value={`${(d.trainSize/1000).toFixed(0)}k / ${(d.testSize/1000).toFixed(0)}k`} sub="80/20 split" />
        <MetricCard label="Duration"     value={`${(d.trainingDurationMs/1000).toFixed(1)}s`} sub="all 4 models" />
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

      {/* Tab content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {/* Train */}
          {activeTab === 'train' && (
            isTraining ? (
              <div className="flex flex-col items-center justify-center py-24 gap-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                >
                  <Loader2 className="w-12 h-12 text-violet-400" />
                </motion.div>
                <div className="text-center">
                  <p className="text-lg font-semibold text-slate-200">Training models in parallel…</p>
                  <p className="text-sm text-slate-500 mt-1">XGBoost · RandomForest · DecisionTree · LogisticRegression</p>
                </div>
                <div className="space-y-2 w-72">
                  {['XGBoost', 'RandomForest', 'DecisionTree', 'Logistic Reg'].map((m, i) => (
                    <div key={m} className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 w-28 flex-shrink-0">{m}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-violet-500 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 4, delay: i * 0.4, ease: 'easeInOut' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <TrainPanel onStart={handleStart} />
            )
          )}

          {/* Leaderboard */}
          {activeTab === 'leaderboard' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Leaderboard table */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800/60 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-semibold text-slate-100">Model Leaderboard</h3>
                  <span className="text-[10px] text-slate-500 ml-auto">Ranked by AUC-ROC</span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {d.leaderboard.map((entry, i) => (
                    <motion.div
                      key={entry.model_name}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className={`p-5 ${entry.is_best ? 'bg-violet-500/5' : ''}`}
                    >
                      <div className="flex items-center gap-4 mb-3">
                        <RankBadge rank={entry.rank} />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-100">{entry.model_name}</p>
                            {entry.is_best && (
                              <span className="text-[10px] font-bold text-violet-400 bg-violet-500/15 border border-violet-500/20 px-2 py-0.5 rounded-full">
                                Best Model
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Training time: {(entry.metrics.training_time_ms / 1000).toFixed(1)}s
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-slate-50">{(entry.primary_metric * 100).toFixed(1)}%</p>
                          <p className="text-[10px] text-slate-500">AUC-ROC</p>
                        </div>
                      </div>

                      {/* Metric bar */}
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${entry.primary_metric * 100}%` }}
                          transition={{ duration: 0.8, delay: 0.3 + i * 0.1 }}
                          className={`h-full rounded-full ${entry.is_best ? 'bg-violet-500' : 'bg-slate-600'}`}
                        />
                      </div>

                      {/* Sub-metrics */}
                      <div className="grid grid-cols-4 gap-2 mt-3">
                        {[
                          ['Acc', entry.metrics.accuracy],
                          ['F1', entry.metrics.f1_score],
                          ['Prec', entry.metrics.precision],
                          ['Recall', entry.metrics.recall],
                        ].map(([label, val]: any) => (
                          <div key={label} className="text-center">
                            <p className="text-[10px] text-slate-600">{label}</p>
                            <p className="text-xs font-semibold text-slate-300">{(val * 100).toFixed(1)}%</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Feature Importance */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Zap className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm font-semibold text-slate-100">Feature Importance</h3>
                  <span className="text-[10px] text-slate-500 ml-auto">XGBoost SHAP</span>
                </div>
                <HorizontalBar
                  items={d.featureImportance.map(f => ({
                    label: f.feature,
                    value: f.importance_pct,
                  }))}
                  unit="%"
                />
                <p className="text-xs text-slate-600 mt-4">
                  Tenure and MonthlyCharges together account for 35.6% of model decisions.
                </p>
              </div>
            </div>
          )}

          {/* Insights */}
          {activeTab === 'insights' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Insights panel */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <div className="flex items-center gap-2 mb-5">
                  <Brain className="w-4 h-4 text-violet-400" />
                  <h3 className="text-sm font-semibold text-slate-100">AI-Generated Business Insights</h3>
                  <span className="text-[10px] text-slate-500 ml-auto">6 findings</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {d.businessInsights.map((ins, i) => {
                    const cfg = INSIGHT_CONFIG[ins.category] || INSIGHT_CONFIG.performance;
                    const Icon = cfg.icon;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08 }}
                        className={`p-4 rounded-xl border ${cfg.bg}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                            <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1.5">
                              <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>
                                {ins.category}
                              </span>
                              <span className="text-[10px] text-slate-600">
                                {(ins.confidence * 100).toFixed(0)}% confidence
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">{ins.insight}</p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Preprocessing summary */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Shield className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm font-semibold text-slate-100">Preprocessing Pipeline</h3>
                </div>
                <div className="space-y-2.5">
                  {d.preprocessingPipeline.steps.map((step, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                      <span className="text-xs font-mono text-slate-400">{step}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800/60 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] text-slate-500 mb-1">Numeric cols</p>
                    <div className="flex flex-wrap gap-1">
                      {d.preprocessingPipeline.numeric_columns.map(c => (
                        <span key={c} className="text-[10px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded">{c}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 mb-1">Categorical cols</p>
                    <div className="flex flex-wrap gap-1">
                      {d.preprocessingPipeline.categorical_columns.map(c => (
                        <span key={c} className="text-[10px] bg-violet-500/10 text-violet-400 px-1.5 py-0.5 rounded">{c}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick metric summary */}
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="w-4 h-4 text-green-400" />
                  <h3 className="text-sm font-semibold text-slate-100">Best Model — Full Metrics</h3>
                </div>
                <div className="space-y-3">
                  {Object.entries(d.bestMetrics).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-3">
                      <span className="text-xs text-slate-400 w-24 flex-shrink-0 capitalize">{k.replace('_', ' ')}</span>
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${v * 100}%` }}
                          transition={{ duration: 0.7 }}
                          className="h-full bg-green-500 rounded-full"
                        />
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-200 w-14 text-right flex-shrink-0">
                        {(v * 100).toFixed(2)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default MLDashboard;
