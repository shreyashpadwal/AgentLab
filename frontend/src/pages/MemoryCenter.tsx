/**
 * MemoryCenter — Module 7 agent memory library.
 *
 * Shows all 3 memory types across 7 categories.
 * Features: search, filter by type/category, importance/confidence bars,
 * memory detail panel, tag cloud, access stats.
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, Search, Filter, Tag, Clock, Zap, Star,
  CheckCircle2, AlertCircle, RefreshCw, Database,
  TrendingUp, BookOpen, User, Globe, BarChart3,
  ChevronRight, Sparkles, Eye, Hash, X, Loader2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { apiClient } from '@/config/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Memory {
  id: string;
  memory_type: string;
  category: string;
  title: string;
  content: string;
  importance: number;
  confidence: number;
  access_count: number;
  source_agent: string | null;
  is_verified: boolean;
  tags: string[];
  created_at: string;
}

// ── Config ────────────────────────────────────────────────────────────────────

const CATEGORY_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  model_knowledge:    { label: 'Model Knowledge',    icon: BarChart3,  color: 'text-violet-400', bg: 'bg-violet-500/10 border-violet-500/20' },
  agent_learning:     { label: 'Agent Learning',     icon: Zap,        color: 'text-green-400',  bg: 'bg-green-500/10 border-green-500/20' },
  dataset_knowledge:  { label: 'Dataset Knowledge',  icon: Database,   color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20' },
  business_insight:   { label: 'Business Insight',   icon: TrendingUp, color: 'text-amber-400',  bg: 'bg-amber-500/10 border-amber-500/20' },
  research_knowledge: { label: 'Research Knowledge', icon: BookOpen,   color: 'text-cyan-400',   bg: 'bg-cyan-500/10 border-cyan-500/20' },
  user_preference:    { label: 'User Preference',    icon: User,       color: 'text-pink-400',   bg: 'bg-pink-500/10 border-pink-500/20' },
  cross_project:      { label: 'Cross-Project',      icon: Globe,      color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' },
};

const TYPE_CONFIG: Record<string, { label: string; dot: string }> = {
  long_term:        { label: 'Long-Term',     dot: 'bg-violet-500' },
  episodic:         { label: 'Episodic',      dot: 'bg-blue-500' },
  short_term:       { label: 'Short-Term',    dot: 'bg-amber-500' },
  user_preference:  { label: 'Preference',    dot: 'bg-pink-500' },
};

const AGENT_ICONS: Record<string, string> = {
  ml_engineer: '⚙️', analyst: '📊', researcher: '🔬', planner: '🗺️', reviewer: '✅',
};

// ── Sub-components ────────────────────────────────────────────────────────────

function ImportanceBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value * 100}%` }}
          transition={{ duration: 0.5 }}
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{Math.round(value * 100)}%</span>
    </div>
  );
}

function MemoryCard({
  memory, onClick, selected,
}: {
  memory: Memory;
  onClick: () => void;
  selected: boolean;
}) {
  const cfg = CATEGORY_CONFIG[memory.category] || CATEGORY_CONFIG.agent_learning;
  const typeCfg = TYPE_CONFIG[memory.memory_type] || TYPE_CONFIG.long_term;
  const Icon = cfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className={`rounded-2xl border cursor-pointer transition-all p-4 ${
        selected
          ? `${cfg.bg} border-current`
          : 'border-slate-700/60 bg-slate-900/60 hover:border-slate-600'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
          <Icon className={`w-4 h-4 ${cfg.color}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${typeCfg.dot}`} />
            <span className="text-[10px] text-slate-500">{typeCfg.label}</span>
            {memory.is_verified && <CheckCircle2 className="w-3 h-3 text-green-400 ml-auto flex-shrink-0" />}
          </div>
          <p className="text-sm font-semibold text-slate-100 leading-snug">{memory.title}</p>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">{memory.content}</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <p className="text-[10px] text-slate-600 mb-1">Importance</p>
          <ImportanceBar value={memory.importance} color="#8b5cf6" />
        </div>
        <div>
          <p className="text-[10px] text-slate-600 mb-1">Confidence</p>
          <ImportanceBar value={memory.confidence} color="#10b981" />
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3">
        <div className="flex flex-wrap gap-1 flex-1">
          {(memory.tags || []).slice(0, 3).map(t => (
            <span key={t} className="text-[10px] bg-slate-800/60 text-slate-500 border border-slate-700/40 px-1.5 py-0.5 rounded">
              {t}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-1 text-[10px] text-slate-600 flex-shrink-0">
          <Eye className="w-3 h-3" /> {memory.access_count}
        </div>
      </div>
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function MemoryCenter() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);

  const { data, isLoading, isError } = useQuery<Memory[]>({
    queryKey: ['memories'],
    queryFn: async () => {
      const res = await apiClient.get('/memories?limit=50');
      return res.data?.items ?? res.data ?? [];
    },
    onError: () => {
      toast.error('Failed to load memories');
    },
  } as any);

  const MEMORIES: Memory[] = data ?? [];

  const filtered = useMemo(() => {
    return MEMORIES.filter(m => {
      const matchesSearch = !search || (
        m.title.toLowerCase().includes(search.toLowerCase()) ||
        m.content.toLowerCase().includes(search.toLowerCase()) ||
        (m.tags || []).some(t => t.includes(search.toLowerCase()))
      );
      const matchesType = typeFilter === 'all' || m.memory_type === typeFilter;
      const matchesCat  = categoryFilter === 'all' || m.category === categoryFilter;
      return matchesSearch && matchesType && matchesCat;
    });
  }, [MEMORIES, search, typeFilter, categoryFilter]);

  const stats = {
    total: MEMORIES.length,
    longTerm: MEMORIES.filter(m => m.memory_type === 'long_term').length,
    episodic: MEMORIES.filter(m => m.memory_type === 'episodic').length,
    verified: MEMORIES.filter(m => m.is_verified).length,
    totalAccesses: MEMORIES.reduce((s, m) => s + m.access_count, 0),
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Brain className="w-6 h-6 text-violet-400" />
            Memory Center
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Persistent agent knowledge · {stats.total} memories · {stats.totalAccesses} total accesses
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        {[
          { label: 'Total',      value: stats.total,           color: 'text-slate-50' },
          { label: 'Long-Term',  value: stats.longTerm,        color: 'text-violet-400' },
          { label: 'Episodic',   value: stats.episodic,        color: 'text-blue-400' },
          { label: 'Verified',   value: stats.verified,        color: 'text-green-400' },
          { label: 'Accesses',   value: stats.totalAccesses,   color: 'text-amber-400' },
        ].map(stat => (
          <div key={stat.label} className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3 text-center">
            <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
            <p className="text-[11px] text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="flex-1 min-w-48 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search memories…"
            className="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-500/50 transition-all"
          />
        </div>

        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-2.5 text-sm text-slate-300 focus:outline-none cursor-pointer"
        >
          <option value="all">All Types</option>
          <option value="long_term">Long-Term</option>
          <option value="episodic">Episodic</option>
          <option value="user_preference">Preference</option>
        </select>

        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          className="bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-2.5 text-sm text-slate-300 focus:outline-none cursor-pointer"
        >
          <option value="all">All Categories</option>
          {Object.entries(CATEGORY_CONFIG).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>

        {(search || typeFilter !== 'all' || categoryFilter !== 'all') && (
          <button
            onClick={() => { setSearch(''); setTypeFilter('all'); setCategoryFilter('all'); }}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-700/60 text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            <X className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Memory list */}
        <div className="lg:col-span-2 space-y-3">
          <p className="text-xs text-slate-600">{filtered.length} memories</p>
          <AnimatePresence>
            {filtered.map((mem, i) => (
              <MemoryCard
                key={mem.id} memory={mem}
                selected={selectedMemory?.id === mem.id}
                onClick={() => setSelectedMemory(selectedMemory?.id === mem.id ? null : mem)}
              />
            ))}
          </AnimatePresence>
          {filtered.length === 0 && (
            <div className="text-center py-12 text-slate-700">
              <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">
                {MEMORIES.length === 0
                  ? 'No memories yet. Memories are created automatically when agents run.'
                  : 'No memories match your filters'}
              </p>
            </div>
          )}
        </div>

        {/* Detail / Category sidebar */}
        <div className="space-y-5">
          <AnimatePresence mode="wait">
            {selectedMemory ? (
              <motion.div
                key="detail"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="rounded-2xl border border-violet-500/20 bg-slate-900/60 p-5"
              >
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Memory Detail</p>
                  <button onClick={() => setSelectedMemory(null)} className="text-slate-600 hover:text-slate-400 transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {(() => {
                  const cfg = CATEGORY_CONFIG[selectedMemory.category] || CATEGORY_CONFIG.agent_learning;
                  const Icon = cfg.icon;
                  return (
                    <>
                      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${cfg.bg} ${cfg.color} mb-4`}>
                        <Icon className="w-3.5 h-3.5" /> {cfg.label}
                      </div>
                      <h3 className="text-sm font-bold text-slate-100 mb-3">{selectedMemory.title}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed border-l-2 border-violet-500/30 pl-3 mb-4">
                        {selectedMemory.content}
                      </p>
                      <div className="space-y-2 mb-4">
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                            <span>Importance</span><span>{Math.round(selectedMemory.importance * 100)}%</span>
                          </div>
                          <ImportanceBar value={selectedMemory.importance} color="#8b5cf6" />
                        </div>
                        <div>
                          <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                            <span>Confidence</span><span>{Math.round(selectedMemory.confidence * 100)}%</span>
                          </div>
                          <ImportanceBar value={selectedMemory.confidence} color="#10b981" />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {(selectedMemory.tags || []).map(t => (
                          <span key={t} className="flex items-center gap-1 text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
                            <Hash className="w-2.5 h-2.5" />{t}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-600 space-y-1 border-t border-slate-800 pt-3">
                        <div className="flex justify-between">
                          <span>Source</span>
                          <span>{selectedMemory.source_agent ? `${AGENT_ICONS[selectedMemory.source_agent] || '🤖'} ${selectedMemory.source_agent}` : '👤 user'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Accessed</span><span>{selectedMemory.access_count}×</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Verified</span>
                          <span className={selectedMemory.is_verified ? 'text-green-400' : 'text-slate-500'}>
                            {selectedMemory.is_verified ? '✓ Yes' : '○ Pending'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Created</span>
                          <span>{new Date(selectedMemory.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            ) : (
              <motion.div key="categories" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">By Category</p>
                  <div className="space-y-2.5">
                    {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
                      const count = MEMORIES.filter(m => m.category === key).length;
                      const Icon = cfg.icon;
                      return (
                        <button
                          key={key}
                          onClick={() => setCategoryFilter(categoryFilter === key ? 'all' : key)}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all ${
                            categoryFilter === key ? `${cfg.bg} border border-current` : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 ${cfg.color} flex-shrink-0`} />
                          <span className="text-xs text-slate-400 flex-1 text-left">{cfg.label}</span>
                          <span className="text-[10px] font-bold text-slate-500">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default MemoryCenter;
