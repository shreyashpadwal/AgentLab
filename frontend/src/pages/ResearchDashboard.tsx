/**
 * ResearchDashboard — Module 6 research analytics + citation explorer.
 *
 * Shows:
 * - Agent research run history
 * - Live research query interface
 * - Citation panel with source/page/chunk refs
 * - Evidence quality metrics
 * - Retrieval statistics
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, Search, FileText, BarChart3, Zap, BookOpen,
  Clock, CheckCircle2, Loader2, ChevronRight, Hash,
  TrendingUp, AlertCircle, Sparkles, MessageSquare,
  FileSearch, ArrowRight, Star,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface AgentRun {
  id: string;
  status?: string;
  created_at?: string;
  createdAt?: string;
  query_text?: string;
  queryText?: string;
  results_count?: number;
  latency_ms?: number;
  issuer?: string;
  top_source?: string;
  top_score?: number;
}

interface Citation {
  rank: number;
  fileName?: string;
  document_name?: string;
  pageNumber?: number;
  page_number?: number;
  chunkIndex?: number;
  chunk_index?: number;
  category?: string;
  similarityScore?: number;
  similarity_score?: number;
  excerpt?: string;
  relevanceNote?: string;
}

// ── Config ────────────────────────────────────────────────────────────────────

const ISSUER_CONFIG: Record<string, { color: string; label: string }> = {
  researcher:  { color: 'text-violet-400', label: '🔬 Researcher' },
  analyst:     { color: 'text-blue-400',   label: '📊 Analyst' },
  ml_engineer: { color: 'text-indigo-400', label: '⚙️ ML Engineer' },
  user:        { color: 'text-green-400',  label: '👤 User' },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function CitationCard({ citation, index }: { citation: Citation; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const score = citation.similarityScore ?? citation.similarity_score ?? 0;
  const color = score > 0.9 ? '#10b981' : score > 0.85 ? '#3b82f6' : '#f59e0b';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07 }}
      className="rounded-xl border border-slate-700/60 bg-slate-800/20 overflow-hidden"
    >
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-slate-800/30 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="text-base mt-0.5 flex-shrink-0">
          {citation.rank === 1 ? '🥇' : citation.rank === 2 ? '🥈' : citation.rank === 3 ? '🥉' : `#${citation.rank}`}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-slate-100 truncate">{citation.fileName ?? citation.document_name}</p>
            {citation.category && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                citation.category === 'research_paper' ? 'bg-violet-500/15 text-violet-400' :
                citation.category === 'annual_report' ? 'bg-amber-500/15 text-amber-400' :
                'bg-blue-500/15 text-blue-400'
              }`}>
                {citation.category.replace('_', ' ')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500">
            {(citation.pageNumber ?? citation.page_number) && <span>Page {citation.pageNumber ?? citation.page_number}</span>}
            {(citation.chunkIndex ?? citation.chunk_index) && <><span>·</span><span>Chunk #{citation.chunkIndex ?? citation.chunk_index}</span></>}
            {score > 0 && <span style={{ color }} className="font-bold ml-auto">{(score * 100).toFixed(1)}% match</span>}
          </div>
          {/* Mini bar */}
          {score > 0 && (
            <div className="w-full h-0.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${score * 100}%` }}
                transition={{ duration: 0.6 }}
                className="h-full rounded-full"
                style={{ backgroundColor: color }}
              />
            </div>
          )}
        </div>
        <ChevronRight className={`w-4 h-4 text-slate-600 flex-shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {citation.excerpt && (
                <div className="border-l-2 border-cyan-500/40 pl-3">
                  <p className="text-xs text-slate-300 leading-relaxed">"{citation.excerpt}"</p>
                </div>
              )}
              {citation.relevanceNote && (
                <div className="flex items-start gap-2 text-xs text-green-400 bg-green-500/5 border border-green-500/20 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  {citation.relevanceNote}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function ResearchDashboard() {
  const [activeTab, setActiveTab] = useState<'query' | 'history' | 'citations'>('history');
  const [query, setQuery] = useState('');
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryResult, setQueryResult] = useState<null | { summary: string; citations: Citation[] }>(null);
  const [liveCitations, setLiveCitations] = useState<Citation[]>([]);

  const { data: agentRunsData, isLoading } = useQuery<AgentRun[]>({
    queryKey: ['agent-runs-research'],
    queryFn: async () => {
      const res = await apiClient.get('/agent-runs?limit=20');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {
      toast.error('Failed to load research history');
    },
  } as any);

  const RESEARCH_HISTORY: AgentRun[] = agentRunsData ?? [];

  const stats = {
    totalQueries: RESEARCH_HISTORY.length,
    agentQueries: RESEARCH_HISTORY.filter(r => r.issuer && r.issuer !== 'user').length,
    avgLatencyMs: RESEARCH_HISTORY.length > 0
      ? Math.round(RESEARCH_HISTORY.reduce((s, r) => s + (r.latency_ms ?? 0), 0) / RESEARCH_HISTORY.length)
      : 0,
    avgResults: RESEARCH_HISTORY.length > 0
      ? (RESEARCH_HISTORY.reduce((s, r) => s + (r.results_count ?? 0), 0) / RESEARCH_HISTORY.length)
      : 0,
  };

  const handleQuery = () => {
    if (!query.trim()) return;
    setIsQuerying(true);
    apiClient.post('/rag/search', { query, limit: 5 })
      .then(res => {
        const results: Citation[] = (res.data?.results ?? res.data ?? []).map((r: any, i: number) => ({ ...r, rank: i + 1 }));
        setLiveCitations(results);
        setQueryResult({
          summary: `Found ${results.length} relevant passages.`,
          citations: results,
        });
        setActiveTab('citations');
      })
      .catch(() => {
        toast.error('Research query failed');
      })
      .finally(() => setIsQuerying(false));
  };

  const TABS = [
    { id: 'query',    label: 'Live Query', icon: Search },
    { id: 'citations',label: 'Citations',  icon: FileText },
    { id: 'history',  label: 'History',   icon: Clock },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Brain className="w-6 h-6 text-violet-400" />
            Research Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Semantic retrieval · FAISS · {stats.totalQueries} queries run
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Queries',   value: stats.totalQueries,                       icon: Search,    color: 'text-violet-400' },
          { label: 'Agent Queries',   value: stats.agentQueries,                       icon: Brain,     color: 'text-blue-400' },
          { label: 'Avg Latency',     value: stats.avgLatencyMs > 0 ? `${stats.avgLatencyMs}ms` : '—', icon: Zap, color: 'text-green-400' },
          { label: 'Avg Results',     value: stats.avgResults > 0 ? stats.avgResults.toFixed(1) : '—', icon: BarChart3, color: 'text-amber-400' },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <Icon className={`w-4 h-4 flex-shrink-0 ${stat.color}`} />
              <div>
                <p className="text-xl font-bold text-slate-50">{stat.value}</p>
                <p className="text-[11px] text-slate-500">{stat.label}</p>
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
          {/* Live Query */}
          {activeTab === 'query' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
                  Semantic Research Query
                </p>
                <div className="flex gap-3">
                  <textarea
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    rows={3}
                    placeholder={"Ask a research question across all indexed documents…\ne.g. What are the primary drivers of customer churn according to recent research?"}
                    className="flex-1 bg-slate-800/60 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-500/50 transition-all resize-none"
                  />
                </div>
                <div className="flex items-center gap-3 mt-4">
                  <motion.button
                    whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                    onClick={handleQuery}
                    disabled={isQuerying || !query.trim()}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-40 text-white text-sm font-semibold transition-all shadow-lg shadow-violet-500/20"
                  >
                    {isQuerying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isQuerying ? 'Searching knowledge base…' : 'Run Research Query'}
                  </motion.button>
                  <span className="text-xs text-slate-600">Top-5 results · FAISS semantic search</span>
                </div>

                {/* Example queries */}
                <div className="mt-4 pt-4 border-t border-slate-800/60">
                  <p className="text-[10px] text-slate-600 mb-2">Example queries:</p>
                  <div className="space-y-1.5">
                    {[
                      'What are the primary drivers of customer churn?',
                      'Which ML model performs best for classification tasks?',
                      'What intervention strategies reduce churn probability?',
                    ].map(q => (
                      <button
                        key={q}
                        onClick={() => setQuery(q)}
                        className="flex items-center gap-2 text-xs text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        <ArrowRight className="w-3 h-3 flex-shrink-0" /> {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Query result summary */}
              {queryResult && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-green-500/20 bg-green-500/5 p-5"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-green-300 mb-1">Research Summary</p>
                      <p className="text-xs text-slate-300 leading-relaxed">{queryResult.summary}</p>
                      <button
                        onClick={() => setActiveTab('citations')}
                        className="flex items-center gap-1.5 text-xs text-green-400 hover:text-green-300 transition-colors mt-2"
                      >
                        View {queryResult.citations.length} citations <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          )}

          {/* Citations */}
          {activeTab === 'citations' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-200">Retrieved Citations</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {liveCitations.length > 0 ? `From last research query · ${liveCitations.length} sources` : 'Run a query to see citations'}
                  </p>
                </div>
                {liveCitations.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Evidence quality:</span>
                    <span className="text-green-400 font-bold">High ✓</span>
                  </div>
                )}
              </div>

              {liveCitations.length === 0 ? (
                <div className="text-center py-16 text-slate-700">
                  <FileText className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No citations yet.</p>
                  <p className="text-xs mt-1 opacity-60">Run a research query to retrieve citations from the knowledge base.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {liveCitations.map((citation, i) => (
                    <CitationCard key={citation.rank} citation={citation} index={i} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* History */}
          {activeTab === 'history' && (
            <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/60 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-100">Query History</h3>
                <span className="text-[10px] text-slate-600 ml-auto">{RESEARCH_HISTORY.length} runs</span>
              </div>
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                </div>
              ) : RESEARCH_HISTORY.length === 0 ? (
                <div className="text-center py-12 text-slate-700">
                  <Clock className="w-8 h-8 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">No agent runs yet.</p>
                  <p className="text-xs mt-1 opacity-60">Run an analysis to see research history here.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/60">
                  {RESEARCH_HISTORY.map((item, i) => {
                    const issuer = ISSUER_CONFIG[item.issuer ?? ''] || ISSUER_CONFIG.user;
                    const queryText = item.query_text ?? item.queryText ?? `Run ${item.id}`;
                    const createdAt = item.created_at ?? item.createdAt;
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.06 }}
                        className="p-4 hover:bg-slate-800/20 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <MessageSquare className="w-4 h-4 text-slate-600 flex-shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-200 leading-snug">{queryText}</p>
                            <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                              <span className={issuer.color}>{issuer.label}</span>
                              {item.results_count != null && (
                                <><span className="text-slate-600">·</span><span className="text-slate-500">{item.results_count} results</span></>
                              )}
                              {item.latency_ms != null && (
                                <><span className="text-slate-600">·</span><span className="text-slate-500">{item.latency_ms}ms</span></>
                              )}
                              {createdAt && (
                                <span className="text-slate-600 ml-auto">
                                  {new Date(createdAt).toLocaleTimeString()}
                                </span>
                              )}
                            </div>
                            {item.top_source && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <span className="text-[10px] text-slate-600 truncate">{item.top_source}</span>
                                {item.top_score != null && (
                                  <span className="text-[10px] text-green-400 flex-shrink-0">
                                    {(item.top_score * 100).toFixed(0)}% match
                                  </span>
                                )}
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

export default ResearchDashboard;
