/**
 * KnowledgeCenter — Module 6 RAG knowledge library.
 *
 * Features:
 * - Document list with index status badges
 * - Health/completeness summary
 * - Live semantic search bar
 * - Citation results panel with similarity scores
 * - Chunk explorer per document
 * - Index/reindex actions
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, Search, Database, FileText, CheckCircle2,
  Clock, AlertCircle, Zap, BarChart3, ChevronRight,
  RefreshCw, Loader2, Tag, Hash, FileSearch, Sparkles,
  ArrowUpRight, BookMarked,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface IndexedDoc {
  id: string;
  fileName: string;
  fileType?: string;
  category?: string;
  pageCount?: number;
  chunkCount?: number;
  totalTokens?: number;
  indexStatus?: string;
  isIndexed?: boolean;
  indexedAt?: string;
  summary?: string;
  keyTopics?: string[];
}

// ── Sub-components ────────────────────────────────────────────────────────────

function IndexStatusBadge({ status }: { status: string }) {
  const MAP: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
    indexed:    { label: 'Indexed',    cls: 'bg-green-500/15 text-green-400 border-green-500/20', icon: CheckCircle2 },
    processing: { label: 'Processing', cls: 'bg-violet-500/15 text-violet-400 border-violet-500/20', icon: Loader2 },
    pending:    { label: 'Pending',    cls: 'bg-amber-500/15 text-amber-400 border-amber-500/20', icon: Clock },
    failed:     { label: 'Failed',     cls: 'bg-red-500/15 text-red-400 border-red-500/20', icon: AlertCircle },
  };
  const cfg = MAP[status] || MAP.pending;
  const Icon = cfg.icon;
  return (
    <span className={`flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
      <Icon className={`w-3 h-3 ${status === 'processing' ? 'animate-spin' : ''}`} />
      {cfg.label}
    </span>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const MAP: Record<string, string> = {
    business_report: 'bg-blue-500/15 text-blue-400',
    research_paper:  'bg-violet-500/15 text-violet-400',
    annual_report:   'bg-amber-500/15 text-amber-400',
    documentation:   'bg-cyan-500/15 text-cyan-400',
  };
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${MAP[category] || 'bg-slate-700 text-slate-400'}`}>
      {category?.replace('_', ' ')}
    </span>
  );
}

function SimilarityBar({ score }: { score: number }) {
  const color = score > 0.9 ? '#10b981' : score > 0.8 ? '#3b82f6' : '#f59e0b';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score * 100}%` }}
          transition={{ duration: 0.6 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
      <span className="text-[11px] font-mono font-bold" style={{ color }}>
        {(score * 100).toFixed(1)}%
      </span>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function KnowledgeCenter() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<IndexedDoc | null>(null);
  const [isIndexing, setIsIndexing] = useState<string | null>(null);

  const { data, isLoading } = useQuery<IndexedDoc[]>({
    queryKey: ['rag-documents'],
    queryFn: async () => {
      const res = await apiClient.get('/rag/documents?limit=50');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {
      toast.error('Failed to load knowledge base documents');
    },
  } as any);

  const INDEXED_DOCS: IndexedDoc[] = data ?? [];

  const KB_SUMMARY = {
    totalDocuments: INDEXED_DOCS.length,
    indexedDocuments: INDEXED_DOCS.filter(d => d.indexStatus === 'indexed' || d.isIndexed).length,
    totalChunks: INDEXED_DOCS.reduce((s, d) => s + (d.chunkCount ?? 0), 0),
    recentQueries: 0,
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    apiClient.post('/rag/search', { query: searchQuery, limit: 5 })
      .then(res => {
        setSearchResults(res.data?.results ?? res.data ?? []);
      })
      .catch(() => {
        toast.error('Search failed');
        setSearchResults([]);
      })
      .finally(() => setIsSearching(false));
  };

  const handleIndex = (docId: string) => {
    setIsIndexing(docId);
    apiClient.post(`/rag/documents/${docId}/reindex`)
      .catch(() => toast.error('Reindex failed'))
      .finally(() => setIsIndexing(null));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-cyan-400" />
            Knowledge Center
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            FAISS vector store · sentence-transformers embeddings · {KB_SUMMARY.totalChunks} chunks indexed
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-violet-500/30 text-violet-400 hover:bg-violet-500/10 text-sm font-semibold transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reindex All
        </motion.button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Documents',  value: KB_SUMMARY.totalDocuments,  icon: FileText, color: 'text-cyan-400' },
          { label: 'Indexed',    value: KB_SUMMARY.indexedDocuments, icon: CheckCircle2, color: 'text-green-400' },
          { label: 'Chunks',     value: KB_SUMMARY.totalChunks,     icon: Hash, color: 'text-violet-400' },
          { label: 'Queries',    value: KB_SUMMARY.recentQueries,   icon: Search, color: 'text-blue-400' },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-4 flex items-center gap-3">
              <Icon className={`w-5 h-5 flex-shrink-0 ${stat.color}`} />
              <div>
                <p className="text-xl font-bold text-slate-50">{stat.value}</p>
                <p className="text-[11px] text-slate-500">{stat.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Semantic Search */}
      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 mb-6">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
          Semantic Search
        </p>
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder='Try: "customer churn prediction" or "feature importance analysis"'
              className="w-full bg-slate-800/60 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/50 transition-all"
            />
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-40 text-white text-sm font-semibold transition-all"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isSearching ? 'Searching…' : 'Search'}
          </motion.button>
        </div>

        {/* Preset queries */}
        <div className="flex flex-wrap gap-2 mt-3">
          {[
            'customer churn prediction',
            'XGBoost performance benchmarks',
            'feature importance analysis',
            'retention intervention strategies',
          ].map(q => (
            <button
              key={q}
              onClick={() => { setSearchQuery(q); }}
              className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-700/60 text-slate-500 hover:text-slate-300 hover:border-slate-600 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Document list */}
        <div className="lg:col-span-2 space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
            Indexed Documents
          </p>
          {INDEXED_DOCS.length === 0 ? (
            <div className="text-center py-12 text-slate-700">
              <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No documents indexed yet.</p>
              <p className="text-xs mt-1 opacity-60">Upload documents in your project to build the knowledge base.</p>
            </div>
          ) : (
            INDEXED_DOCS.map((doc, i) => (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                onClick={() => setSelectedDoc(selectedDoc?.id === doc.id ? null : doc)}
                className={`rounded-2xl border cursor-pointer transition-all p-4 ${
                  selectedDoc?.id === doc.id
                    ? 'border-cyan-500/40 bg-cyan-500/5'
                    : 'border-slate-700/60 bg-slate-900/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-100 truncate">{doc.fileName}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <IndexStatusBadge status={doc.indexStatus ?? (doc.isIndexed ? 'indexed' : 'pending')} />
                      {doc.category && <CategoryBadge category={doc.category} />}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3">
                  {[
                    { label: 'Pages', value: doc.pageCount ?? '—' },
                    { label: 'Chunks', value: doc.chunkCount ?? '—' },
                    { label: 'Tokens', value: doc.totalTokens ? `${(doc.totalTokens / 1000).toFixed(1)}k` : '—' },
                  ].map(item => (
                    <div key={item.label} className="text-center">
                      <p className="text-xs font-bold text-slate-200">{item.value}</p>
                      <p className="text-[10px] text-slate-600">{item.label}</p>
                    </div>
                  ))}
                </div>

                {/* Key topics */}
                {doc.keyTopics && doc.keyTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {doc.keyTopics.slice(0, 4).map(topic => (
                      <span key={topic} className="text-[10px] bg-slate-800/60 text-slate-500 border border-slate-700/40 px-1.5 py-0.5 rounded">
                        {topic}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between mt-3">
                  <button
                    onClick={e => { e.stopPropagation(); handleIndex(doc.id); }}
                    className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-cyan-400 transition-colors"
                  >
                    {isIndexing === doc.id
                      ? <><Loader2 className="w-3 h-3 animate-spin" /> Reindexing…</>
                      : <><RefreshCw className="w-3 h-3" /> Reindex</>
                    }
                  </button>
                  <ChevronRight className={`w-3.5 h-3.5 text-slate-600 transition-transform ${selectedDoc?.id === doc.id ? 'rotate-90' : ''}`} />
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Right panel: search results OR doc detail */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {/* Search Results */}
            {searchResults && !selectedDoc && (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-slate-700/60 bg-slate-900/60 overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-800/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileSearch className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-semibold text-slate-100">Search Results</h3>
                    <span className="text-[10px] text-slate-500">{searchResults.length} citations</span>
                  </div>
                  <button onClick={() => setSearchResults(null)} className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
                    Clear
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-slate-600">
                    <Search className="w-8 h-8 mb-2 opacity-30" />
                    <p className="text-sm">No results found</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {searchResults.map((result: any, i: number) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.06 }}
                        className="p-5 hover:bg-slate-800/20 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-base">
                                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                              </span>
                              <p className="text-sm font-semibold text-slate-100 truncate">{result.fileName ?? result.source ?? result.document_name}</p>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {result.category && <CategoryBadge category={result.category} />}
                              <span className="text-[10px] text-slate-600">
                                {result.pageNumber && `Page ${result.pageNumber}`}{result.chunkIndex && ` · Chunk #${result.chunkIndex}`}
                              </span>
                            </div>
                          </div>
                        </div>
                        {result.similarityScore != null && <SimilarityBar score={result.similarityScore} />}
                        {result.excerpt && (
                          <p className="text-xs text-slate-400 mt-3 leading-relaxed border-l-2 border-cyan-500/30 pl-3">
                            "{result.excerpt}"
                          </p>
                        )}
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* Document Detail */}
            {selectedDoc && (
              <motion.div
                key="doc-detail"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-cyan-500/20 bg-slate-900/60 overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-800/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookMarked className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-semibold text-slate-100 truncate">{selectedDoc.fileName}</h3>
                  </div>
                  <button onClick={() => setSelectedDoc(null)} className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
                    Close
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* Summary */}
                  {selectedDoc.summary && (
                    <div>
                      <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-2">Document Summary</p>
                      <p className="text-sm text-slate-300 leading-relaxed">{selectedDoc.summary}</p>
                    </div>
                  )}

                  {/* Stats grid */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Pages', value: selectedDoc.pageCount ?? '—' },
                      { label: 'Chunks', value: selectedDoc.chunkCount ?? '—' },
                      { label: 'Tokens', value: selectedDoc.totalTokens ? `${(selectedDoc.totalTokens / 1000).toFixed(1)}k` : '—' },
                    ].map(item => (
                      <div key={item.label} className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-3 text-center">
                        <p className="text-lg font-bold text-slate-50">{item.value}</p>
                        <p className="text-[10px] text-slate-500">{item.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Key topics */}
                  {selectedDoc.keyTopics && selectedDoc.keyTopics.length > 0 && (
                    <div>
                      <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-2">Key Topics</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedDoc.keyTopics.map(topic => (
                          <span key={topic} className="flex items-center gap-1 text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2.5 py-1 rounded-lg">
                            <Tag className="w-3 h-3" /> {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Indexed info */}
                  {selectedDoc.indexedAt && (
                    <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-500">
                      <span>Indexed: {new Date(selectedDoc.indexedAt).toLocaleDateString()}</span>
                      <IndexStatusBadge status={selectedDoc.indexStatus ?? (selectedDoc.isIndexed ? 'indexed' : 'pending')} />
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Empty state */}
            {!searchResults && !selectedDoc && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center h-64 rounded-2xl border border-dashed border-slate-700/60 text-slate-700"
              >
                <Search className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm">Enter a query above or select a document</p>
                <p className="text-xs mt-1 opacity-60">Semantic search across all indexed knowledge</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default KnowledgeCenter;
