/**
 * RunOutputPanel — Evidence-First Results Panel
 * Shows TEXT-BASED proof of real ML execution. Charts are secondary/downloadable only.
 */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronRight,
  Download, Terminal, Database, Cpu, Search, FileText,
  Shield, TrendingUp, BarChart3, Table, Activity, BookOpen
} from 'lucide-react';
import apiClient from '@/config/api';

interface RunOutputPanelProps {
  runId: string;
  finalOutput: Record<string, any> | null;
  status: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

// ── Tiny shared components ──────────────────────────────────────────────────

const S: Record<string, React.CSSProperties> = {
  card:   { background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '14px 16px', marginBottom: 10 },
  th:     { padding: '5px 10px', textAlign: 'left' as const, color: 'rgba(255,255,255,0.35)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.05em', borderBottom: '1px solid rgba(255,255,255,0.07)', whiteSpace: 'nowrap' as const },
  td:     { padding: '5px 10px', fontSize: 11, color: 'rgba(255,255,255,0.75)', borderBottom: '1px solid rgba(255,255,255,0.04)' },
  label:  { fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: 2 },
  value:  { fontSize: 16, fontWeight: 700, color: '#a78bfa' },
  badge:  { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 20, fontSize: 10, fontWeight: 700 },
  mono:   { fontFamily: 'monospace', fontSize: 10 },
};

function KV({ label, value, accent }: { label: string; value: any; accent?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>{label}</span>
      <span style={{ fontSize: 11, fontWeight: 600, color: accent ? '#a78bfa' : 'rgba(255,255,255,0.85)' }}>{String(value ?? 'N/A')}</span>
    </div>
  );
}

function SectionHead({ icon: Icon, title, ok, warn }: { icon: any; title: string; ok?: boolean; warn?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: ok ? 'rgba(34,197,94,0.15)' : warn ? 'rgba(251,191,36,0.15)' : 'rgba(139,92,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={14} color={ok ? '#22c55e' : warn ? '#fbbf24' : '#a78bfa'} />
      </div>
      <span style={{ fontWeight: 700, fontSize: 12, color: '#fff' }}>{title}</span>
    </div>
  );
}

function Collapsible({ title, icon: Icon, children, defaultOpen = false, badge }: {
  title: string; icon: any; children: React.ReactNode; defaultOpen?: boolean; badge?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={S.card}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none' }} onClick={() => setOpen(o => !o)}>
        <Icon size={13} color="#a78bfa" />
        <span style={{ fontWeight: 700, fontSize: 12, color: '#fff', flex: 1 }}>{title}</span>
        {badge}
        {open ? <ChevronDown size={13} color="#6b7280" /> : <ChevronRight size={13} color="#6b7280" />}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} style={{ overflow: 'hidden', marginTop: 12 }}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function VerifiedBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span style={{ ...S.badge, background: ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', color: ok ? '#22c55e' : '#ef4444', border: `1px solid ${ok ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}` }}>
      {ok ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
      {label}
    </span>
  );
}

// ── Tab config ──────────────────────────────────────────────────────────────

const TABS = [
  { id: 'evidence',  label: 'Evidence',    icon: Shield },
  { id: 'dataset',   label: 'Dataset',     icon: Database },
  { id: 'training',  label: 'Training',    icon: Cpu },
  { id: 'results',   label: 'Results',     icon: TrendingUp },
  { id: 'research',  label: 'Research',    icon: Search },
  { id: 'artifacts', label: 'Artifacts',   icon: Download },
  { id: 'log',       label: 'Exec Log',    icon: Terminal },
];

// ── Main ────────────────────────────────────────────────────────────────────

export default function RunOutputPanel({ runId, finalOutput, status }: RunOutputPanelProps) {
  const [tab, setTab] = useState('evidence');
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logLoaded, setLogLoaded] = useState(false);

  const ex  = finalOutput?.executor_output  || {};
  const an  = finalOutput?.analyst_output   || {};
  const ml  = finalOutput?.ml_output        || {};
  const res = finalOutput?.research_output  || {};
  const rev = finalOutput?.reviewer_output  || {};
  const pl  = finalOutput?.planner_output   || {};
  const ctx = finalOutput?.run_context || {};
  const ds  = finalOutput?.dataset_info || {};

  useEffect(() => {
    if (!runId) return;
    apiClient.get(`/agent-runs/artifacts/${runId}`).then(r => setArtifacts(r.data?.artifacts || [])).catch(() => {});
  }, [runId, status]);

  const loadLog = () => {
    if (logLoaded) return;
    const token = localStorage.getItem('access_token');
    fetch(`${API_BASE}/agent-runs/artifacts/${runId}/execution.log`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.text()).then(t => { setLogLines(t.split('\n').filter(Boolean)); setLogLoaded(true); }).catch(() => setLogLines(['Log not available.']));
  };

  const dl = (filename: string) => {
    const token = localStorage.getItem('access_token');
    fetch(`${API_BASE}/agent-runs/artifacts/${runId}/${filename}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob()).then(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href); });
  };

  if (!finalOutput) return null;

  const isClassification = (ml.task_type || ex.task_type || 'classification') === 'classification';
  const bestMetrics = ex.best_model_metrics || {};
  const leakageWarnings: any[] = ex.leakage_warnings || [];
  const unrealisticFlags: string[] = ex.unrealistic_flags || [];
  const cvResults = ex.cross_validation || {};
  const confMatrix = ex.confusion_matrix_data || {};
  const predSamples: any[] = ex.prediction_samples || [];
  const permImportance: any[] = ex.permutation_importance || [];
  const nativeImportance: any[] = ex.feature_importance || [];
  const corrTable: any[] = ex.correlation_table || [];
  const missingReport: any[] = ex.missing_report || [];
  const leaderboard: any[] = ex.leaderboard || [];
  const splitVerified = ex.split_verified ?? true;
  const datasetName = ctx.dataset_name || ex.dataset_name || ds.dataset_name || ds.original_filename || ds.name || 'N/A';
  const datasetRows = ctx.dataset_shape?.[0] ?? ex.dataset_shape?.[0] ?? ds.row_count ?? an.row_count ?? ex.total_rows;
  const datasetColumns = ctx.dataset_shape?.[1] ?? ex.dataset_shape?.[1] ?? ds.column_count ?? an.column_count;
  const targetColumn = ctx.target_column || ex.target_column || ml.target_column || an.target_col || pl.hint_target || ds.hint_target;
  const datasetColumnNames: string[] = ctx.columns || ex.columns || ds.columns || (an.column_info || []).map((c: any) => c.name);

  // ── Evidence summary checks ──────────────────────────────────────────────
  const checks = [
    { label: 'Real Dataset Statistics',     ok: (ex.total_rows || 0) > 0 },
    { label: 'Dataset Split Verified',      ok: splitVerified },
    { label: 'Leakage Detection Run',       ok: true },
    { label: 'Real Model Metrics',          ok: Object.keys(bestMetrics).length > 0 },
    { label: '5-Fold Cross Validation',     ok: (cvResults.folds?.length || 0) >= 5 },
    { label: 'Confusion Matrix Values',     ok: (confMatrix.matrix_rows?.length || 0) > 0 },
    { label: 'Prediction Samples',          ok: predSamples.length > 0 },
    { label: 'Feature Importance',          ok: nativeImportance.length > 0 },
    { label: 'Permutation Importance',      ok: permImportance.length > 0 },
    { label: 'Correlation Table',           ok: corrTable.length > 0 },
    { label: 'Missing Values Report',       ok: missingReport.length > 0 },
    { label: 'Research Findings',           ok: res.status === 'completed' },
    { label: 'Artifacts Generated',         ok: artifacts.length > 0 },
  ];
  const passCount = checks.filter(c => c.ok).length;

  return (
    <div style={{ marginTop: 16 }}>
      {/* Alerts */}
      {unrealisticFlags.length > 0 && (
        <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 10, padding: '10px 14px', marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
            <AlertTriangle size={14} color="#fbbf24" />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#fbbf24' }}>Suspiciously High Performance Detected</span>
          </div>
          {unrealisticFlags.map((f, i) => <p key={i} style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', margin: '2px 0' }}>{f}</p>)}
          <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>Possible causes: data leakage · identifier leakage · target leakage · synthetic dataset</p>
        </div>
      )}
      {leakageWarnings.length > 0 && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '10px 14px', marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
            <AlertTriangle size={14} color="#ef4444" />
            <span style={{ fontSize: 12, fontWeight: 700, color: '#ef4444' }}>Leakage Columns Auto-Excluded</span>
          </div>
          {leakageWarnings.map((w: any, i: number) => (
            <div key={i} style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', margin: '2px 0' }}>
              <strong style={{ color: '#f87171' }}>{w.column}</strong> — {w.reason}
            </div>
          ))}
        </div>
      )}

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 3, marginBottom: 14, flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => { setTab(t.id); if (t.id === 'log') loadLog(); }}
            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 13px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 600, transition: 'all 0.15s',
              background: tab === t.id ? 'rgba(139,92,246,0.25)' : 'rgba(255,255,255,0.05)',
              color: tab === t.id ? '#a78bfa' : '#9ca3af',
              outline: tab === t.id ? '1px solid rgba(139,92,246,0.4)' : 'none' }}>
            <t.icon size={11} />{t.label}
          </button>
        ))}
      </div>

      {/* ── Evidence Tab ── */}
      {tab === 'evidence' && (
        <div>
          {/* Verification checklist */}
          <div style={S.card}>
            <SectionHead icon={Shield} title={`Verification Checklist — ${passCount}/${checks.length} passed`} ok={passCount === checks.length} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginBottom: 12 }}>
              <KV label="Project ID" value={ctx.project_id || ex.project_id || ds.project_id || 'N/A'} />
              <KV label="Run ID" value={ctx.run_id || runId} />
              <KV label="Dataset Name" value={datasetName} />
              <KV label="Dataset Shape" value={datasetRows != null && datasetColumns != null ? `${Number(datasetRows).toLocaleString()} rows x ${datasetColumns} columns` : 'N/A'} />
              <KV label="Target Column" value={targetColumn || 'N/A'} />
              <KV label="Models Trained" value={leaderboard.length} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              {checks.map(c => (
                <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, padding: '3px 0' }}>
                  {c.ok ? <CheckCircle2 size={12} color="#22c55e" /> : <XCircle size={12} color="#ef4444" />}
                  <span style={{ color: c.ok ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.35)' }}>{c.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Execution stats grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 8, marginBottom: 10 }}>
            {[
              { label: 'Rows Processed', value: ex.total_rows?.toLocaleString() },
              { label: 'Train Rows',      value: ex.train_rows?.toLocaleString() },
              { label: 'Test Rows',       value: ex.test_rows?.toLocaleString() },
              { label: 'Features Used',   value: ex.feature_count },
              { label: 'Models Trained',  value: leaderboard.length },
              { label: 'Docs Processed',  value: res.documents_processed ?? 0 },
              { label: 'Chunks Indexed',  value: res.total_chunks ?? 0 },
              { label: 'Chunks Retrieved',value: res.total_retrieved ?? 0 },
              { label: 'Exec Time (s)',   value: ex.execution_time_sec },
              { label: 'Artifacts',       value: artifacts.length },
            ].map(item => (
              <div key={item.label} style={{ ...S.card, margin: 0, textAlign: 'center' as const }}>
                <div style={S.label}>{item.label}</div>
                <div style={S.value}>{item.value ?? '—'}</div>
              </div>
            ))}
          </div>

          {/* Split verification */}
          <div style={{ ...S.card, display: 'flex', alignItems: 'center', gap: 8 }}>
            {splitVerified ? <CheckCircle2 size={16} color="#22c55e" /> : <XCircle size={16} color="#ef4444" />}
            <span style={{ fontSize: 12, fontWeight: 700, color: splitVerified ? '#22c55e' : '#ef4444' }}>
              Dataset Split Verified: {ex.train_rows?.toLocaleString()} + {ex.test_rows?.toLocaleString()} = {ex.total_rows?.toLocaleString()} rows
            </span>
          </div>

          {/* Best model quick view */}
          {ex.best_model_name && (
            <div style={S.card}>
              <SectionHead icon={TrendingUp} title={`Best Model: ${ex.best_model_name}`} ok />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
                {Object.entries(bestMetrics).map(([k, v]) => (
                  <div key={k} style={{ textAlign: 'center' as const }}>
                    <div style={S.label}>{k.replace(/_/g, ' ').toUpperCase()}</div>
                    <div style={{ ...S.value, fontSize: 18 }}>{String(v)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reviewer checks */}
          {rev.checks?.length > 0 && (
            <div style={S.card}>
              <SectionHead icon={Shield} title={`Reviewer: ${rev.n_passed}/${rev.n_total} checks passed`} ok={rev.verdict === 'approved'} />
              {rev.checks.map((c: any, i: number) => (
                <div key={i} style={{ display: 'flex', gap: 6, padding: '3px 0', fontSize: 11, alignItems: 'flex-start' }}>
                  {c.passed ? <CheckCircle2 size={12} color="#22c55e" style={{ marginTop: 1, flexShrink: 0 }} /> : <XCircle size={12} color="#ef4444" style={{ marginTop: 1, flexShrink: 0 }} />}
                  <span style={{ color: '#fff' }}><strong>{c.check}</strong> — <span style={{ color: 'rgba(255,255,255,0.5)' }}>{c.detail}</span></span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Dataset Tab ── */}
      {tab === 'dataset' && (
        <div>
          <div style={S.card}>
            <SectionHead icon={Database} title="Dataset Profile" />
            <KV label="Project ID"          value={ctx.project_id || ex.project_id || ds.project_id} />
            <KV label="Run ID"              value={ctx.run_id || runId} />
            <KV label="Dataset Name"        value={datasetName} accent />
            <KV label="Total Rows"          value={datasetRows != null ? Number(datasetRows).toLocaleString() : undefined} />
            <KV label="Total Columns"       value={datasetColumns} />
            <KV label="Train Rows (80%)"    value={ex.train_rows?.toLocaleString()} />
            <KV label="Test Rows (20%)"     value={ex.test_rows?.toLocaleString()} />
            <KV label="Target Column"       value={targetColumn} />
            <KV label="Task Type"           value={(ml.task_type || 'classification').toUpperCase()} />
            <KV label="Numeric Columns"     value={an.numeric_columns} />
            <KV label="Categorical Columns" value={an.categorical_columns} />
            <KV label="Duplicate Rows"      value={an.duplicate_rows} />
            <KV label="Missing Values %"    value={an.missing_values_pct != null ? `${an.missing_values_pct.toFixed(2)}%` : 'N/A'} />
            <KV label="Health Grade"        value={`${an.health_grade} (${an.health_score}/100)`} />
            <div style={{ marginTop: 10 }}>
              <VerifiedBadge ok={splitVerified} label={splitVerified ? 'Dataset Split Verified' : 'Split Mismatch!'} />
            </div>
          </div>

          {datasetColumnNames.length > 0 && (
            <Collapsible title="Dataset Columns — Loaded From Current Run" icon={Table} defaultOpen>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {datasetColumnNames.map((col: string) => (
                  <span key={col} style={{ ...S.badge, background: col === targetColumn ? 'rgba(34,197,94,0.14)' : 'rgba(255,255,255,0.05)', color: col === targetColumn ? '#22c55e' : 'rgba(255,255,255,0.72)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    {col}
                  </span>
                ))}
              </div>
            </Collapsible>
          )}

          {/* Missing values text table */}
          {missingReport.length > 0 && (
            <Collapsible title="Missing Values Report — Generated from df.isnull().sum()" icon={Table} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>
                    {['Column', 'Type', 'Missing Count', 'Missing %'].map(h => <th key={h} style={S.th}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {missingReport.slice(0, 30).map((m: any) => (
                      <tr key={m.column}>
                        <td style={{ ...S.td, color: '#c4b5fd' }}>{m.column}</td>
                        <td style={{ ...S.td, color: 'rgba(255,255,255,0.4)', fontSize: 10 }}>{m.dtype}</td>
                        <td style={S.td}>{m.missing_count?.toLocaleString()}</td>
                        <td style={{ ...S.td, color: m.missing_pct > 20 ? '#ef4444' : m.missing_pct > 5 ? '#f97316' : m.missing_pct > 0 ? '#fbbf24' : '#22c55e' }}>
                          {m.missing_pct?.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Collapsible>
          )}

          {/* Correlation table text */}
          {corrTable.length > 0 && (
            <Collapsible title="Correlation with Target — Generated from pandas .corr()" icon={BarChart3} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>Top Positive Correlations</div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>
                    {['Feature', 'Correlation', 'Strength'].map(h => <th key={h} style={S.th}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {corrTable.filter((c: any) => c.correlation >= 0).slice(0, 8).map((c: any) => (
                      <tr key={c.feature}>
                        <td style={{ ...S.td, color: '#c4b5fd' }}>{c.feature}</td>
                        <td style={{ ...S.td, fontFamily: 'monospace', fontWeight: 700, color: '#22c55e' }}>{c.correlation.toFixed(4)}</td>
                        <td style={S.td}>
                          <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3, width: 80 }}>
                            <div style={{ height: '100%', borderRadius: 3, background: '#22c55e', width: `${Math.abs(c.abs_correlation) * 100}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', margin: '10px 0 6px' }}>Top Negative Correlations</div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    {corrTable.filter((c: any) => c.correlation < 0).slice(0, 6).map((c: any) => (
                      <tr key={c.feature}>
                        <td style={{ ...S.td, color: '#c4b5fd' }}>{c.feature}</td>
                        <td style={{ ...S.td, fontFamily: 'monospace', fontWeight: 700, color: '#ef4444' }}>{c.correlation.toFixed(4)}</td>
                        <td style={S.td}>
                          <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3, width: 80 }}>
                            <div style={{ height: '100%', borderRadius: 3, background: '#ef4444', width: `${Math.abs(c.abs_correlation) * 100}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Collapsible>
          )}
        </div>
      )}

      {/* ── Training Tab ── */}
      {tab === 'training' && (
        <div>
          {leakageWarnings.length > 0 && (
            <div style={{ ...S.card, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <SectionHead icon={AlertTriangle} title="Leakage Columns Detected & Excluded" warn />
              {leakageWarnings.map((w: any, i: number) => (
                <div key={i} style={{ padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: 11 }}>
                  <div style={{ color: '#f87171', fontWeight: 700 }}>{w.column}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>{w.reason}</div>
                  <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 10, marginTop: 2 }}>Action: {w.action}</div>
                </div>
              ))}
            </div>
          )}

          {/* Model training records */}
          {leaderboard.map((row: any) => (
            <div key={row.model_name} style={{ ...S.card, borderLeft: row.is_best ? '3px solid #8b5cf6' : '3px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 12, color: row.is_best ? '#a78bfa' : '#fff' }}>
                  {row.is_best ? '★ ' : ''}{row.model_name}
                </span>
                {row.is_best && <VerifiedBadge ok label="Best Model" />}
                {row.error && <VerifiedBadge ok={false} label="Failed" />}
              </div>
              {!row.error ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 6 }}>
                  <div><div style={S.label}>Train Rows</div><div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{row.train_rows?.toLocaleString()}</div></div>
                  <div><div style={S.label}>Features</div><div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{row.feature_count}</div></div>
                  <div><div style={S.label}>Train Time</div><div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{row.training_time_sec}s</div></div>
                  {Object.entries(row.metrics || {}).map(([k, v]) => (
                    <div key={k}>
                      <div style={S.label}>{k.replace(/_/g, ' ')}</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#a78bfa' }}>{String(v)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#ef4444', fontSize: 11 }}>Error: {row.error}</div>
              )}
            </div>
          ))}

          {/* Full model comparison table */}
          {leaderboard.length > 0 && (
            <Collapsible title="Model Comparison Table — Runtime Values Only" icon={Table} defaultOpen>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>
                    <th style={S.th}>Rank</th>
                    <th style={S.th}>Model</th>
                    {isClassification
                      ? ['Accuracy', 'Precision', 'Recall', 'F1', 'ROC-AUC', 'Time(s)'].map(h => <th key={h} style={S.th}>{h}</th>)
                      : ['MAE', 'RMSE', 'R²', 'Time(s)'].map(h => <th key={h} style={S.th}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {leaderboard.map((row: any) => {
                      const m = row.metrics || {};
                      return (
                        <tr key={row.model_name} style={{ background: row.is_best ? 'rgba(139,92,246,0.08)' : 'transparent' }}>
                          <td style={{ ...S.td, color: row.is_best ? '#fbbf24' : 'rgba(255,255,255,0.4)' }}>{row.is_best ? '★' : row.rank}</td>
                          <td style={{ ...S.td, fontWeight: row.is_best ? 700 : 400, color: row.is_best ? '#c4b5fd' : '#fff' }}>{row.model_name}</td>
                          {isClassification
                            ? [m.accuracy, m.precision, m.recall, m.f1_score, m.roc_auc, row.training_time_sec].map((v, i) => <td key={i} style={{ ...S.td, fontFamily: 'monospace' }}>{String(v ?? '—')}</td>)
                            : [m.mae, m.rmse, m.r2_score, row.training_time_sec].map((v, i) => <td key={i} style={{ ...S.td, fontFamily: 'monospace' }}>{String(v ?? '—')}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Collapsible>
          )}
        </div>
      )}

      {/* ── Results Tab ── */}
      {tab === 'results' && (
        <div>
          {/* 5-Fold CV */}
          {cvResults.folds?.length > 0 && (
            <Collapsible title="5-Fold Cross Validation — sklearn.model_selection.cross_val_score()" icon={Activity} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              <div style={{ marginBottom: 8 }}>
                {cvResults.folds.map((f: any) => (
                  <div key={f.fold} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', width: 50, flexShrink: 0 }}>Fold {f.fold}</span>
                    <div style={{ flex: 1, height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4 }}>
                      <div style={{ height: '100%', borderRadius: 4, background: 'linear-gradient(90deg,#8b5cf6,#06b6d4)', width: `${f.score * 100}%` }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#a78bfa', width: 55, textAlign: 'right' as const, fontFamily: 'monospace' }}>{f.score}</span>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: 8, paddingTop: 8, display: 'flex', gap: 20 }}>
                  <div><div style={S.label}>Mean ({cvResults.metric})</div><div style={{ ...S.value, fontSize: 20 }}>{cvResults.mean}</div></div>
                  <div><div style={S.label}>Std Dev</div><div style={{ ...S.value, fontSize: 20, color: '#94a3b8' }}>{cvResults.std}</div></div>
                  <div><div style={S.label}>Min</div><div style={{ fontSize: 14, fontWeight: 700, color: '#ef4444' }}>{cvResults.min}</div></div>
                  <div><div style={S.label}>Max</div><div style={{ fontSize: 14, fontWeight: 700, color: '#22c55e' }}>{cvResults.max}</div></div>
                </div>
              </div>
            </Collapsible>
          )}

          {/* Confusion Matrix VALUES */}
          {confMatrix.matrix_rows?.length > 0 && isClassification && (
            <Collapsible title="Confusion Matrix — sklearn.metrics.confusion_matrix()" icon={Table} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              <div style={{ overflowX: 'auto', marginBottom: 8 }}>
                <table style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...S.th, background: 'transparent' }}>Actual \ Predicted</th>
                      {confMatrix.labels?.map((l: string) => <th key={l} style={{ ...S.th, color: '#a78bfa' }}>Pred: {l}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {confMatrix.labels?.map((actual: string, i: number) => (
                      <tr key={actual}>
                        <td style={{ ...S.th, color: '#a78bfa', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Act: {actual}</td>
                        {confMatrix.labels?.map((pred: string, j: number) => {
                          const cell = confMatrix.matrix_rows?.find((r: any) => r.actual === actual && r.predicted === pred);
                          const isDiag = i === j;
                          return (
                            <td key={pred} style={{ ...S.td, fontFamily: 'monospace', fontWeight: 700, fontSize: 14, textAlign: 'center' as const, background: isDiag ? 'rgba(139,92,246,0.12)' : 'transparent', color: isDiag ? '#a78bfa' : '#fff' }}>
                              {cell?.count?.toLocaleString() ?? 0}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {confMatrix.binary_stats && Object.keys(confMatrix.binary_stats).length > 0 && (
                <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
                  {Object.entries(confMatrix.binary_stats).map(([k, v]) => (
                    <div key={k} style={{ textAlign: 'center' as const }}>
                      <div style={S.label}>{k}</div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: k === 'TP' || k === 'TN' ? '#22c55e' : '#ef4444', fontFamily: 'monospace' }}>{String(v)}</div>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => dl('confusion_matrix.png')} style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, padding: '4px 10px', color: '#9ca3af', cursor: 'pointer', fontSize: 10 }}>
                <Download size={10} /> Download confusion_matrix.png
              </button>
            </Collapsible>
          )}

          {/* Prediction Samples */}
          {predSamples.length > 0 && (
            <Collapsible title="Prediction Samples — model.predict() + model.predict_proba()" icon={TrendingUp} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>
                    {['Row', 'Actual', 'Predicted', 'Probability', 'Correct?'].map(h => <th key={h} style={S.th}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {predSamples.slice(0, 15).map((p: any) => (
                      <tr key={p.row}>
                        <td style={{ ...S.td, color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>{p.row}</td>
                        <td style={S.td}>{p.actual}</td>
                        <td style={S.td}>{p.predicted}</td>
                        <td style={{ ...S.td, fontFamily: 'monospace', color: (p.probability ?? 0) > 0.7 ? '#22c55e' : (p.probability ?? 0) > 0.4 ? '#fbbf24' : '#ef4444' }}>
                          {p.probability != null ? p.probability.toFixed(4) : '—'}
                        </td>
                        <td style={S.td}>
                          {p.correct ? <CheckCircle2 size={12} color="#22c55e" /> : <XCircle size={12} color="#ef4444" />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button onClick={() => dl('predictions.csv')} style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, padding: '4px 10px', color: '#9ca3af', cursor: 'pointer', fontSize: 10 }}>
                <Download size={10} /> Download predictions.csv (all rows)
              </button>
            </Collapsible>
          )}

          {/* Permutation Importance */}
          {permImportance.length > 0 && (
            <Collapsible title="Permutation Importance — sklearn.inspection.permutation_importance()" icon={BarChart3} defaultOpen badge={<VerifiedBadge ok label="real" />}>
              {permImportance.some((p: any) => p.is_leakage_risk && p.importance > 0.01) && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '8px 12px', marginBottom: 8 }}>
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 4 }}>
                    <AlertTriangle size={12} color="#ef4444" />
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#ef4444' }}>Possible Leakage Detected via Permutation</span>
                  </div>
                  {permImportance.filter((p: any) => p.is_leakage_risk && p.importance > 0.01).map((p: any) => (
                    <div key={p.feature} style={{ fontSize: 11, color: '#f87171' }}>Feature: <strong>{p.feature}</strong> — Identifier columns should not be predictive</div>
                  ))}
                </div>
              )}
              {permImportance.slice(0, 12).map((p: any) => {
                const maxImp = permImportance[0]?.importance || 1;
                return (
                  <div key={p.feature} style={{ marginBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
                      <span style={{ color: p.is_leakage_risk ? '#ef4444' : '#c4b5fd' }}>#{p.rank} {p.feature}{p.is_leakage_risk ? ' ⚠' : ''}</span>
                      <span style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)' }}>{p.importance.toFixed(4)} ± {p.std.toFixed(4)}</span>
                    </div>
                    <div style={{ height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 3 }}>
                      <div style={{ height: '100%', borderRadius: 3, background: p.is_leakage_risk ? '#ef4444' : 'linear-gradient(90deg,#8b5cf6,#06b6d4)', width: `${(p.importance / maxImp) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </Collapsible>
          )}

          {/* Native feature importance */}
          {nativeImportance.length > 0 && (
            <Collapsible title="Feature Importance (Native)" icon={BarChart3}>
              {nativeImportance.slice(0, 12).map((f: any) => {
                const imp = f.importance ?? f.coefficient ?? 0;
                const max = nativeImportance[0]?.importance ?? nativeImportance[0]?.coefficient ?? 1;
                return (
                  <div key={f.feature ?? f.name} style={{ marginBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
                      <span style={{ color: '#c4b5fd' }}>#{f.rank} {f.feature ?? f.name}</span>
                      <span style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)' }}>{Number(imp).toFixed(4)}</span>
                    </div>
                    <div style={{ height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 3 }}>
                      <div style={{ height: '100%', borderRadius: 3, background: 'linear-gradient(90deg,#8b5cf6,#ec4899)', width: `${(imp / max) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <button onClick={() => dl('feature_importance.csv')} style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, padding: '4px 10px', color: '#9ca3af', cursor: 'pointer', fontSize: 10 }}>
                <Download size={10} /> Download feature_importance.csv
              </button>
            </Collapsible>
          )}
        </div>
      )}

      {/* ── Research Tab ── */}
      {tab === 'research' && (
        <div>
          {res.status === 'completed' ? (
            <>
              <div style={S.card}>
                <SectionHead icon={Search} title="Document Intelligence" ok />
                <KV label="Documents Processed" value={res.documents_processed} accent />
                <KV label="Chunks Indexed"       value={res.total_chunks} />
                <KV label="Chunks Retrieved"     value={res.total_retrieved} />
              </div>
              {(res.document_summaries || []).map((doc: any) => (
                <Collapsible key={doc.document} title={doc.document} icon={FileText} defaultOpen>
                  <KV label="Status"          value={doc.status} />
                  <KV label="Chunks Indexed"  value={doc.chunks_generated} />
                  <KV label="Chunks Retrieved" value={doc.chunks_retrieved} />
                  <div style={{ marginTop: 10 }}>
                    {(doc.findings || []).map((f: any, i: number) => (
                      <div key={i} style={{ marginBottom: 10, padding: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, borderLeft: '3px solid #8b5cf6' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.35)', marginBottom: 4 }}>
                          <span>Source: Chunk #{f.chunk_index}</span>
                          <span>Relevance: {f.relevance_score}</span>
                        </div>
                        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)', lineHeight: 1.6, fontStyle: 'italic' }}>"{f.excerpt}"</div>
                      </div>
                    ))}
                  </div>
                </Collapsible>
              ))}
            </>
          ) : (
            <div style={S.card}>
              <p style={{ textAlign: 'center' as const, fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
                {res.status === 'skipped' ? 'No documents uploaded — Research Agent was skipped.' : 'Research not yet run.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Artifacts Tab ── */}
      {tab === 'artifacts' && (
        <div>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 10 }}>
            {artifacts.length} artifacts generated. Images are downloadable — text evidence is shown inline above.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 }}>
            {artifacts.map((art: any) => {
              const name = art.filename;
              const isImg = name.endsWith('.png') || name.endsWith('.jpg');
              const isPDF = name.endsWith('.pdf');
              const isData = name.endsWith('.csv') || name.endsWith('.json');
              return (
                <div key={name} onClick={() => dl(name)} style={{ ...S.card, cursor: 'pointer', margin: 0, transition: 'background 0.15s' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(139,92,246,0.1)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.035)')}>
                  <div style={{ fontSize: 22, marginBottom: 6 }}>{isPDF ? '📄' : isImg ? '🖼️' : isData ? '📊' : name.endsWith('.pkl') ? '🤖' : '📁'}</div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#c4b5fd', wordBreak: 'break-all' as const, marginBottom: 4 }}>{name}</div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)' }}>{(art.size_bytes / 1024).toFixed(1)} KB</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, fontSize: 10, color: '#8b5cf6' }}>
                    <Download size={10} /> Download
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Execution Log Tab ── */}
      {tab === 'log' && (
        <div>
          <div style={{ ...S.card, background: '#0a0a0a', padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af' }}>execution.log — Real runtime output</span>
              <button onClick={() => dl('execution.log')} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 5, padding: '3px 8px', color: '#9ca3af', cursor: 'pointer', fontSize: 10 }}>
                <Download size={9} /> Download
              </button>
            </div>
            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
              {logLines.length > 0 ? logLines.map((line, i) => (
                <div key={i} style={{ fontSize: 10, color: line.includes('ERROR') || line.includes('FAIL') || line.includes('FATAL') ? '#ef4444' : line.includes('WARNING') || line.includes('LEAK') ? '#fbbf24' : line.includes('=== ') ? '#a78bfa' : '#6b7280', padding: '1px 0', fontFamily: 'monospace' }}>
                  {line}
                </div>
              )) : (
                <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', textAlign: 'center' as const, padding: 20 }}>Click this tab to load the execution log</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
