/**
 * ReportLibrary — Module 9: professional report management centre.
 *
 * Features:
 * - Report cards with quality scores, status badges, model performance
 * - Version history viewer
 * - Markdown preview panel
 * - Download / Pin controls
 * - Search + filter
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Download, Star, StarOff, Search, Filter,
  Clock, CheckCircle2, AlertCircle, RefreshCw, Eye,
  ChevronRight, BarChart3, X, History, Bookmark,
  ExternalLink, Copy, Share2, Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Report {
  id: string;
  title: string;
  type?: string;
  status?: string;
  qualityScore?: number;
  quality_score?: number;
  decision?: string;
  wordCount?: number;
  word_count?: number;
  generationMs?: number;
  downloadCount?: number;
  download_count?: number;
  isPinned?: boolean;
  is_pinned?: boolean;
  createdAt?: string;
  created_at?: string;
  model?: { name: string; auc: number; accuracy: number };
  keyFindings?: string[];
  key_findings?: string[];
  businessImpact?: string;
  business_impact?: string;
  versions?: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  ready:      { label: 'Ready',      cls: 'text-green-400 bg-green-500/10 border-green-500/20', icon: CheckCircle2 },
  generating: { label: 'Generating', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20', icon: RefreshCw },
  failed:     { label: 'Failed',     cls: 'text-red-400 bg-red-500/10 border-red-500/20', icon: AlertCircle },
};

const DECISION_CONFIG: Record<string, string> = {
  auto_approved: 'text-green-400',
  human_review:  'text-amber-400',
  rejected:      'text-red-400',
};

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 90 ? 'text-green-400 bg-green-500/10 border-green-500/20'
              : score >= 80 ? 'text-blue-400 bg-blue-500/10 border-blue-500/20'
              : score >= 70 ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
              : 'text-red-400 bg-red-500/10 border-red-500/20';
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${color}`}>
      {score.toFixed(1)}
    </span>
  );
}

// Helper to normalise field names between snake_case and camelCase
function normalise(r: Report): Required<Pick<Report,
  'title'|'type'|'status'|'decision'|'isPinned'|'createdAt'|'versions'
>> & {
  qualityScore: number; wordCount: number; downloadCount: number;
  keyFindings: string[]; businessImpact: string;
  model: { name: string; auc: number; accuracy: number };
} {
  return {
    title:         r.title ?? '',
    type:          r.type ?? 'full',
    status:        r.status ?? 'ready',
    decision:      r.decision ?? '',
    isPinned:      r.isPinned ?? r.is_pinned ?? false,
    createdAt:     r.createdAt ?? r.created_at ?? '',
    versions:      r.versions ?? 1,
    qualityScore:  r.qualityScore ?? r.quality_score ?? 0,
    wordCount:     r.wordCount ?? r.word_count ?? 0,
    downloadCount: r.downloadCount ?? r.download_count ?? 0,
    keyFindings:   r.keyFindings ?? r.key_findings ?? [],
    businessImpact:r.businessImpact ?? r.business_impact ?? '',
    model:         r.model ?? { name: '—', auc: 0, accuracy: 0 },
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function ReportLibrary() {
  const [selected, setSelected] = useState<Report | null>(null);
  const [previewMode, setPreviewMode] = useState<'detail' | 'markdown' | 'versions'>('detail');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const { data, isLoading } = useQuery<Report[]>({
    queryKey: ['reports'],
    queryFn: async () => {
      const res = await apiClient.get('/reports?limit=50');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {
      toast.error('Failed to load reports');
    },
  } as any);

  const REPORTS: Report[] = data ?? [];

  const filtered = useMemo(() => REPORTS.filter(r => {
    const matchSearch = !search || r.title.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === 'all' || r.type === typeFilter;
    return matchSearch && matchType;
  }), [REPORTS, search, typeFilter]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-blue-400" />
            Report Library
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {REPORTS.length} reports · {REPORTS.reduce((s, r) => s + (r.downloadCount ?? r.download_count ?? 0), 0)} total downloads
          </p>
        </div>
      </div>

      {/* Search + filter */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search reports…"
            className="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50"
          />
        </div>
        {['all', 'full', 'quick', 'executive_summary'].map(f => (
          <button key={f} onClick={() => setTypeFilter(f)}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              typeFilter === f ? 'bg-blue-600 text-white' : 'border border-slate-700/60 text-slate-500 hover:text-slate-300'
            }`}>
            {f === 'all' ? 'All' : f.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Report list */}
        <div className="xl:col-span-2 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-slate-700">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm">
                {REPORTS.length === 0
                  ? 'No reports yet. Reports are generated after agent runs complete and are approved.'
                  : 'No reports match your filters.'}
              </p>
            </div>
          ) : (
            filtered.map((rep, i) => {
              const n = normalise(rep);
              const scfg = STATUS_CONFIG[n.status] || STATUS_CONFIG.ready;
              const SIcon = scfg.icon;
              return (
                <motion.div
                  key={rep.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  onClick={() => { setSelected(selected?.id === rep.id ? null : rep); setPreviewMode('detail'); }}
                  className={`rounded-2xl border cursor-pointer transition-all p-4 ${
                    selected?.id === rep.id
                      ? 'border-blue-500/40 bg-blue-500/5'
                      : 'border-slate-700/60 bg-slate-900/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {n.isPinned && <Bookmark className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-1" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-100 leading-snug pr-2">{n.title}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {n.qualityScore > 0 && <ScoreBadge score={n.qualityScore} />}
                        <span className={`flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${scfg.cls}`}>
                          <SIcon className="w-2.5 h-2.5" /> {scfg.label}
                        </span>
                        {n.decision && (
                          <span className={`text-[10px] capitalize ${DECISION_CONFIG[n.decision] || 'text-slate-500'}`}>
                            {n.decision.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 mt-3 text-[11px] text-slate-600">
                    <span>{n.createdAt ? new Date(n.createdAt).toLocaleDateString() : '—'}</span>
                    <span>·</span>
                    <span>{n.wordCount.toLocaleString()} words</span>
                    <span>·</span>
                    <span>{n.versions} version{n.versions > 1 ? 's' : ''}</span>
                    <span className="ml-auto flex items-center gap-1">
                      <Download className="w-3 h-3" /> {n.downloadCount}
                    </span>
                  </div>

                  {/* Model mini-stats */}
                  <div className="flex items-center gap-3 mt-2.5 pt-2.5 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-600">Best model:</span>
                    <span className="text-[10px] font-bold text-violet-400">{n.model.name}</span>
                    {n.model.auc > 0 && (
                      <>
                        <span className="text-[10px] text-slate-600">AUC</span>
                        <span className="text-[10px] font-bold text-green-400">{n.model.auc}</span>
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Detail / Preview panel */}
        <div className="xl:col-span-3">
          <AnimatePresence mode="wait">
            {selected ? (() => {
              const n = normalise(selected);
              return (
                <motion.div
                  key={selected.id}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  className="space-y-4"
                >
                  {/* Tab bar */}
                  <div className="flex gap-1 bg-slate-900/60 rounded-xl p-1 border border-slate-800/60">
                    {[
                      { id: 'detail',   label: 'Details',  icon: FileText },
                      { id: 'markdown', label: 'Preview',  icon: Eye },
                      { id: 'versions', label: 'Versions', icon: History },
                    ].map(t => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          onClick={() => setPreviewMode(t.id as any)}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium flex-1 justify-center transition-all ${
                            previewMode === t.id ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Detail */}
                  {previewMode === 'detail' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div>
                            <h3 className="text-sm font-bold text-slate-100">{n.title}</h3>
                            <p className="text-xs text-slate-500 mt-1">{n.createdAt ? new Date(n.createdAt).toLocaleDateString() : '—'} · {n.wordCount.toLocaleString()} words</p>
                          </div>
                          <div className="flex gap-2">
                            <button className="w-8 h-8 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center hover:bg-slate-700/40 transition-colors">
                              <Download className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                            <button className="w-8 h-8 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center hover:bg-slate-700/40 transition-colors">
                              <Share2 className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 mb-4">
                          {[
                            { label: 'Quality', value: n.qualityScore > 0 ? n.qualityScore.toFixed(1) : '—', color: 'text-green-400' },
                            { label: 'AUC-ROC', value: n.model.auc > 0 ? n.model.auc.toFixed(4) : '—', color: 'text-violet-400' },
                            { label: 'Downloads', value: String(n.downloadCount), color: 'text-blue-400' },
                          ].map(s => (
                            <div key={s.label} className="text-center rounded-xl bg-slate-800/40 py-3">
                              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                              <p className="text-[10px] text-slate-600">{s.label}</p>
                            </div>
                          ))}
                        </div>

                        {n.keyFindings.length > 0 && (
                          <div className="mb-4">
                            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2">Key Findings</p>
                            <div className="space-y-1.5">
                              {n.keyFindings.map((f, i) => (
                                <div key={i} className="flex items-start gap-2 text-xs text-slate-400">
                                  <span className="text-green-400 flex-shrink-0 mt-0.5">•</span>{f}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {n.businessImpact && (
                          <div className="rounded-xl bg-slate-800/30 border border-slate-700/40 p-3">
                            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Business Impact</p>
                            <p className="text-xs text-slate-300">{n.businessImpact}</p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* Markdown preview */}
                  {previewMode === 'markdown' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60">
                          <span className="text-xs text-slate-500 font-mono">report.md</span>
                          <button className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300">
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                        </div>
                        <div className="p-5 max-h-[60vh] overflow-y-auto">
                          <div className="text-center py-8 text-slate-600">
                            <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                            <p className="text-sm">Markdown preview not available</p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Versions */}
                  {previewMode === 'versions' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-800/60">
                          <p className="text-sm font-bold text-slate-100 flex items-center gap-2">
                            <History className="w-4 h-4 text-slate-400" />
                            Version History
                          </p>
                        </div>
                        <div className="p-4 text-center text-slate-600 py-10">
                          <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">{n.versions} version{n.versions > 1 ? 's' : ''} available</p>
                          <p className="text-xs mt-1 opacity-60">Version details not available from API</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              );
            })() : (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center h-80 rounded-2xl border border-dashed border-slate-700/60 text-slate-700">
                <FileText className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">Select a report to preview</p>
                <p className="text-xs mt-1 opacity-60">Details · Markdown · Version history</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default ReportLibrary;
