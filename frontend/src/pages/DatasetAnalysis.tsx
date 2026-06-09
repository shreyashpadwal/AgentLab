/**
 * DatasetAnalysis — Module 5 dataset intelligence dashboard.
 * 
 * Shows: health score gauge, column profiles, missing values,
 * outlier summary, correlation heatmap, feature importance,
 * target distribution.
 * 
 * Uses simulated data for frontend demo (real data comes from /datasets/{id}/analysis API).
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Database, Activity, AlertTriangle, BarChart2, Grid,
  Target, Zap, ChevronDown, ChevronUp, Info, CheckCircle2,
  TrendingUp, Shield, RefreshCw, Loader2, ArrowLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  GaugeArc, HorizontalBar, VerticalBar, DonutChart,
  CorrelationHeatmap, SeverityBadge,
} from '@/components/charts/AnalyticsCharts';

// ── Simulated data ────────────────────────────────────────────────────────────

const SAMPLE_ANALYSIS = {
  status: 'completed',
  datasetName: 'customer_data.csv',
  rowCount: 87_342,
  columnCount: 23,
  numericColumns: 15,
  categoricalColumns: 8,
  duplicateRows: 47,
  missingValuesPct: 4.2,
  healthScore: 84.5,
  healthGrade: 'B+',
  suggestedTask: 'classification',
  targetSuggestions: ['Churn', 'Contract', 'PaymentMethod'],

  columnProfiles: [
    { name: 'tenure',         dtype: 'int64',   missingPct: 0.0,  uniqueCount: 72,  mean: 32.4, std: 24.6, min: 0,   max: 72  },
    { name: 'MonthlyCharges', dtype: 'float64', missingPct: 2.1,  uniqueCount: 1_531, mean: 64.8, std: 30.1, min: 18.25, max: 118.75 },
    { name: 'TotalCharges',   dtype: 'float64', missingPct: 4.7,  uniqueCount: 6_531, mean: 2_283, std: 2_267, min: 18.8, max: 8_684 },
    { name: 'Contract',       dtype: 'object',  missingPct: 0.0,  uniqueCount: 3, topValues: [{ value: 'Month-to-month', count: 55_026 }, { value: 'Two year', count: 19_499 }, { value: 'One year', count: 12_817 }] },
    { name: 'InternetService',dtype: 'object',  missingPct: 1.3,  uniqueCount: 3 },
    { name: 'PaymentMethod',  dtype: 'object',  missingPct: 0.4,  uniqueCount: 4 },
    { name: 'Churn',          dtype: 'object',  missingPct: 0.0,  uniqueCount: 2, topValues: [{ value: 'No', count: 63_765 }, { value: 'Yes', count: 23_577 }] },
  ],

  missingAnalysis: [
    { column: 'tenure',         missingPct: 0.0, severity: 'none',   recommendation: 'No imputation needed' },
    { column: 'MonthlyCharges', missingPct: 2.1, severity: 'low',    recommendation: 'Median imputation' },
    { column: 'TotalCharges',   missingPct: 4.7, severity: 'low',    recommendation: 'Median imputation' },
    { column: 'InternetService',missingPct: 1.3, severity: 'low',    recommendation: 'Mode imputation' },
    { column: 'PaymentMethod',  missingPct: 0.4, severity: 'low',    recommendation: 'Mode imputation' },
    { column: 'StreamingTV',    missingPct: 8.9, severity: 'medium', recommendation: 'Mode imputation' },
    { column: 'StreamingMovies',missingPct: 9.2, severity: 'medium', recommendation: 'Mode imputation' },
    { column: 'OnlineSecurity', missingPct: 12.4,severity: 'medium', recommendation: 'Mode imputation + binary flag' },
    { column: 'DeviceProtection',missingPct:18.7,severity: 'high',   recommendation: 'Mode imputation + binary flag' },
    { column: 'TechSupport',    missingPct: 22.1,severity: 'high',   recommendation: 'Binary missingness indicator' },
  ],

  outlierAnalysis: [
    { column: 'MonthlyCharges', outlierCount: 312, outlierPct: 0.36, method: 'IQR', lowerBound: -18.0, upperBound: 139.5 },
    { column: 'TotalCharges',   outlierCount: 198, outlierPct: 0.23, method: 'IQR', lowerBound: -3_200, upperBound: 12_100 },
    { column: 'tenure',         outlierCount: 0,   outlierPct: 0.00, method: 'IQR', lowerBound: 0, upperBound: 110 },
  ],

  correlationColumns: ['tenure', 'MonthlyCharges', 'TotalCharges', 'SeniorCitizen', 'numServices'],
  correlationMatrix: [
    [1.00,  0.25,  0.83,  0.02,  0.31],
    [0.25,  1.00,  0.65, -0.08,  0.42],
    [0.83,  0.65,  1.00,  0.01,  0.38],
    [0.02, -0.08,  0.01,  1.00, -0.04],
    [0.31,  0.42,  0.38, -0.04,  1.00],
  ],

  featureImportance: [
    { feature: 'tenure',          importance: 0.3124, importancePct: 18.5 },
    { feature: 'MonthlyCharges',  importance: 0.2891, importancePct: 17.1 },
    { feature: 'TotalCharges',    importance: 0.2013, importancePct: 11.9 },
    { feature: 'Contract',        importance: 0.1872, importancePct: 11.1 },
    { feature: 'InternetService', importance: 0.1423, importancePct: 8.4  },
    { feature: 'PaymentMethod',   importance: 0.0981, importancePct: 5.8  },
    { feature: 'PaperlessBilling',importance: 0.0834, importancePct: 4.9  },
    { feature: 'TechSupport',     importance: 0.0723, importancePct: 4.3  },
  ],

  classDistribution: { 'No (Retained)': 63_765, 'Yes (Churned)': 23_577 },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionCard({ title, icon: Icon, children, badge }: {
  title: string; icon: React.ElementType; children: React.ReactNode; badge?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/60">
        <div className="flex items-center gap-2.5">
          <Icon className="w-4 h-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        </div>
        {badge && (
          <span className="text-[10px] text-slate-500 bg-slate-800/60 border border-slate-700/60 px-2 py-0.5 rounded-full">
            {badge}
          </span>
        )}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function StatCard({ label, value, sub, color = 'text-slate-50' }: {
  label: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4">
      <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-slate-600 mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export function DatasetAnalysis() {
  const [activeTab, setActiveTab] = useState<'overview' | 'missing' | 'outliers' | 'correlation' | 'features'>('overview');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const d = SAMPLE_ANALYSIS;

  const handleReanalyze = () => {
    setIsAnalyzing(true);
    setTimeout(() => setIsAnalyzing(false), 2400);
  };

  const TABS = [
    { id: 'overview',     label: 'Overview',     icon: BarChart2 },
    { id: 'missing',      label: 'Missing Data', icon: AlertTriangle },
    { id: 'outliers',     label: 'Outliers',     icon: Activity },
    { id: 'correlation',  label: 'Correlation',  icon: Grid },
    { id: 'features',     label: 'Features',     icon: Zap },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link to="/projects" className="text-slate-600 hover:text-slate-400 transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <span className="text-slate-600 text-sm">/</span>
            <span className="text-slate-500 text-sm">Dataset Intelligence</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Database className="w-6 h-6 text-blue-400" />
            {d.datasetName}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {d.rowCount.toLocaleString()} rows · {d.columnCount} columns ·
            Suggested task: <span className="text-violet-400 font-semibold capitalize">{d.suggestedTask}</span>
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={handleReanalyze}
          disabled={isAnalyzing}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold transition-all"
        >
          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {isAnalyzing ? 'Analysing…' : 'Re-analyse'}
        </motion.button>
      </div>

      {/* Top stat row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        <StatCard label="Rows" value={d.rowCount.toLocaleString()} />
        <StatCard label="Columns" value={d.columnCount} />
        <StatCard label="Numeric" value={d.numericColumns} />
        <StatCard label="Categorical" value={d.categoricalColumns} />
        <StatCard label="Duplicates" value={d.duplicateRows} sub="removed in preprocessing" />
        <StatCard label="Missing %" value={`${d.missingValuesPct}%`}
          color={d.missingValuesPct > 10 ? 'text-amber-400' : 'text-green-400'} />
      </div>

      {/* Health + type distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <div className="lg:col-span-1 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-6 flex flex-col items-center">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Dataset Health Score</p>
          <GaugeArc value={d.healthScore} grade={d.healthGrade} />
          <div className="mt-4 grid grid-cols-2 gap-2 w-full">
            {[
              { label: 'Missing data', ok: d.missingValuesPct < 10 },
              { label: 'Duplicates',   ok: d.duplicateRows < 1000 },
              { label: 'Class balance',ok: true },
              { label: 'Outliers',     ok: true },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-1.5 text-xs">
                <CheckCircle2 className={`w-3.5 h-3.5 ${item.ok ? 'text-green-400' : 'text-red-400'}`} />
                <span className="text-slate-400">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-1 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Column Type Distribution</p>
          <DonutChart
            segments={[
              { label: 'Numeric', value: d.numericColumns },
              { label: 'Categorical', value: d.categoricalColumns },
            ]}
          />
        </div>

        <div className="lg:col-span-1 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Target Distribution</p>
          <VerticalBar
            labels={Object.keys(d.classDistribution)}
            values={Object.values(d.classDistribution)}
            color="#8b5cf6"
            height={120}
          />
          <div className="mt-2 text-center text-[11px] text-slate-500">
            Class imbalance detected — consider SMOTE
          </div>
        </div>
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
          {/* Overview */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <SectionCard title="Column Profiles" icon={Database} badge={`${d.columnProfiles.length} columns`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-800">
                        {['Column', 'Type', 'Missing %', 'Unique', 'Stats'].map(h => (
                          <th key={h} className="px-3 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {d.columnProfiles.map((col, i) => (
                        <motion.tr
                          key={col.name}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}
                          className="border-t border-slate-800/60 hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="px-3 py-3 text-sm font-medium text-slate-200">{col.name}</td>
                          <td className="px-3 py-3">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              col.dtype.includes('int') || col.dtype.includes('float')
                                ? 'bg-blue-500/15 text-blue-400'
                                : 'bg-violet-500/15 text-violet-400'
                            }`}>
                              {col.dtype}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <span className={`text-sm ${col.missingPct > 10 ? 'text-amber-400 font-semibold' : 'text-slate-400'}`}>
                              {col.missingPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-3 py-3 text-sm text-slate-400">{col.uniqueCount?.toLocaleString()}</td>
                          <td className="px-3 py-3 text-xs text-slate-500">
                            {col.mean != null ? `μ=${col.mean} σ=${col.std}` :
                              col.topValues ? col.topValues.map((t: any) => t.value).join(', ') : '—'}
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}

          {/* Missing Data */}
          {activeTab === 'missing' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <SectionCard title="Missing Values by Column" icon={AlertTriangle}>
                <HorizontalBar
                  items={d.missingAnalysis
                    .filter(m => m.missingPct > 0)
                    .map(m => ({ label: m.column, value: m.missingPct, color: '#f59e0b' }))}
                  unit="%"
                />
              </SectionCard>
              <SectionCard title="Recommendations" icon={Info} badge="auto-generated">
                <div className="space-y-3">
                  {d.missingAnalysis.map((m, i) => (
                    <motion.div
                      key={m.column}
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-start gap-3 py-2 border-b border-slate-800/60 last:border-0"
                    >
                      <SeverityBadge severity={m.severity} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-200">{m.column}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{m.recommendation}</p>
                      </div>
                      <span className="text-xs font-mono text-slate-500 flex-shrink-0">{m.missingPct.toFixed(1)}%</span>
                    </motion.div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {/* Outliers */}
          {activeTab === 'outliers' && (
            <SectionCard title="Outlier Detection — IQR Method" icon={Activity} badge="IQR + Z-Score">
              <div className="space-y-4">
                {d.outlierAnalysis.map((o, i) => (
                  <motion.div
                    key={o.column}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="p-4 rounded-xl border border-slate-800/60 bg-slate-800/20"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-slate-200">{o.column}</h4>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          o.outlierPct > 5 ? 'bg-red-500/15 text-red-400' :
                          o.outlierPct > 1 ? 'bg-amber-500/15 text-amber-400' :
                          'bg-green-500/15 text-green-400'
                        }`}>
                          {o.outlierCount.toLocaleString()} outliers ({o.outlierPct.toFixed(2)}%)
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="text-slate-500">Method: <span className="text-slate-300">{o.method}</span></div>
                      <div className="text-slate-500">Lower: <span className="text-slate-300">{o.lowerBound}</span></div>
                      <div className="text-slate-500">Upper: <span className="text-slate-300">{o.upperBound}</span></div>
                    </div>
                    {o.outlierCount === 0 && (
                      <div className="flex items-center gap-1.5 mt-2 text-xs text-green-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> No outliers detected
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </SectionCard>
          )}

          {/* Correlation */}
          {activeTab === 'correlation' && (
            <div className="space-y-5">
              <SectionCard title="Feature Correlation Matrix" icon={Grid} badge="Pearson">
                <CorrelationHeatmap
                  columns={d.correlationColumns}
                  matrix={d.correlationMatrix}
                />
                <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm" style={{ background: '#10b981' }} /> Strong positive
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm" style={{ background: '#ef4444' }} /> Strong negative
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-slate-700" /> Near zero
                  </div>
                </div>
              </SectionCard>
              <SectionCard title="Key Correlations" icon={TrendingUp}>
                <div className="space-y-2">
                  {[
                    { a: 'tenure', b: 'TotalCharges', v: 0.83, type: 'positive' },
                    { a: 'MonthlyCharges', b: 'TotalCharges', v: 0.65, type: 'positive' },
                    { a: 'tenure', b: 'MonthlyCharges', v: 0.25, type: 'positive' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-800/60 last:border-0">
                      <span className="text-xs font-mono bg-slate-800 text-slate-300 px-2 py-1 rounded">{item.a}</span>
                      <span className="text-slate-600">×</span>
                      <span className="text-xs font-mono bg-slate-800 text-slate-300 px-2 py-1 rounded">{item.b}</span>
                      <span className={`ml-auto text-sm font-bold ${item.type === 'positive' ? 'text-green-400' : 'text-red-400'}`}>
                        r = {item.v.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {/* Feature Importance */}
          {activeTab === 'features' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <SectionCard title="Preliminary Feature Importance" icon={Zap} badge="Mutual Information">
                <HorizontalBar
                  items={d.featureImportance.map(f => ({
                    label: f.feature,
                    value: f.importancePct,
                  }))}
                  unit="%"
                />
                <p className="text-xs text-slate-600 mt-4">
                  Based on mutual information scores before model training. Final importance available after training.
                </p>
              </SectionCard>

              <SectionCard title="Target Column Suggestions" icon={Target}>
                <div className="space-y-3">
                  {d.targetSuggestions.map((col, i) => (
                    <motion.div
                      key={col}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className={`flex items-center gap-3 p-3.5 rounded-xl border transition-colors ${
                        i === 0
                          ? 'border-violet-500/30 bg-violet-500/5'
                          : 'border-slate-700/60 bg-slate-800/20'
                      }`}
                    >
                      <span className={`text-lg ${i === 0 ? '' : 'opacity-50'}`}>
                        {i === 0 ? '🎯' : '◎'}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-100">{col}</p>
                        <p className="text-xs text-slate-500">
                          {i === 0 ? 'Recommended target · Binary classification' : 'Alternative target'}
                        </p>
                      </div>
                      {i === 0 && (
                        <span className="ml-auto text-[10px] font-bold text-violet-400 bg-violet-500/15 px-2 py-0.5 rounded-full">
                          Recommended
                        </span>
                      )}
                    </motion.div>
                  ))}
                </div>
                <div className="mt-4 p-3 rounded-xl bg-blue-500/5 border border-blue-500/20">
                  <p className="text-xs text-blue-300 font-semibold mb-1">Suggested ML Task</p>
                  <p className="text-xs text-slate-400">
                    Binary classification detected based on 2 unique values in target column. 
                    Class imbalance: 73% / 27% — SMOTE recommended.
                  </p>
                </div>
              </SectionCard>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default DatasetAnalysis;
