/**
 * DocumentCenter — Real document management with PostgreSQL backend
 * - Upload PDF/DOCX/TXT → POST /projects/{id}/documents
 * - List documents → GET /projects/{id}/documents
 * - View/preview text → GET /documents/{id}/content
 * - Delete → DELETE /documents/{id}
 */

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Upload, Search, X, Eye, Trash2,
  RefreshCw, Clock, CheckCircle2, AlertCircle,
  BookOpen, FileCode, Building2, ClipboardList, FolderOpen,
  Loader2,
} from 'lucide-react';
import { FileUpload } from '@/components/FileUpload';
import apiClient from '@/config/api';
import toast from 'react-hot-toast';

/* ─── Types ─── */
type DocCategory = 'business_report' | 'research_paper' | 'company_doc' | 'requirements' | 'other';
type DocStatus = 'ready' | 'processing' | 'error';

interface Document {
  id: string;
  name: string;
  original_filename: string;
  file_size: number;
  file_type: string;
  category: DocCategory;
  text_preview?: string;
  status: DocStatus;
  created_at: string;
  char_count?: number;
  chunk_count?: number;
}

/* ─── Category config ─── */
const CATEGORIES: Record<DocCategory, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  business_report: { label: 'Business Report', icon: Building2,    color: 'text-blue-400',   bg: 'bg-blue-500/15' },
  research_paper:  { label: 'Research Paper',  icon: BookOpen,     color: 'text-violet-400', bg: 'bg-violet-500/15' },
  company_doc:     { label: 'Company Doc',     icon: FileCode,     color: 'text-green-400',  bg: 'bg-green-500/15' },
  requirements:    { label: 'Requirements',    icon: ClipboardList, color: 'text-amber-400', bg: 'bg-amber-500/15' },
  other:           { label: 'Other',           icon: FolderOpen,   color: 'text-slate-400',  bg: 'bg-slate-700/60' },
};

const FILE_TYPE_COLORS: Record<string, string> = {
  pdf:  'text-red-400 bg-red-500/15',
  docx: 'text-blue-400 bg-blue-500/15',
  txt:  'text-slate-400 bg-slate-700/60',
};

/* ─── Helpers ─── */
function formatBytes(b: number) {
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }: { status: DocStatus }) {
  if (status === 'ready') return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/15 px-1.5 py-0.5 rounded-full">
      <CheckCircle2 className="w-2.5 h-2.5" />Ready
    </span>
  );
  if (status === 'processing') return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded-full">
      <RefreshCw className="w-2.5 h-2.5 animate-spin" />Processing
    </span>
  );
  return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded-full">
      <AlertCircle className="w-2.5 h-2.5" />Error
    </span>
  );
}

/* ─── Document Card ─── */
function DocumentCard({ doc, onPreview, onDelete }: {
  doc: Document;
  onPreview: (d: Document) => void;
  onDelete: (d: Document) => void;
}) {
  const cat = CATEGORIES[doc.category] || CATEGORIES.other;
  const CatIcon = cat.icon;
  const ftClass = FILE_TYPE_COLORS[doc.file_type] || 'text-slate-400 bg-slate-700';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      className="group rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 hover:border-slate-600 transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${ftClass}`}>
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-slate-50 text-sm leading-snug line-clamp-1">{doc.name}</p>
            <p className="text-xs text-slate-500 truncate">{doc.original_filename}</p>
          </div>
        </div>
        <StatusBadge status={doc.status} />
      </div>

      {/* Category + size */}
      <div className="flex items-center gap-2 mb-3">
        <span className={`flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-lg ${cat.bg} ${cat.color}`}>
          <CatIcon className="w-2.5 h-2.5" />
          {cat.label}
        </span>
        <span className="text-[10px] text-slate-500 uppercase font-bold">{doc.file_type}</span>
        <span className="text-[10px] text-slate-600 ml-auto">{formatBytes(doc.file_size)}</span>
      </div>

      {/* Text preview */}
      {doc.text_preview && (
        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-3 p-2 bg-slate-800/40 rounded-lg border-l-2 border-slate-700">
          {doc.text_preview}
        </p>
      )}

      {/* Chunk count */}
      {doc.chunk_count !== undefined && doc.chunk_count > 0 && (
        <p className="text-[10px] text-violet-400 mb-2">
          {doc.chunk_count} vector chunks indexed
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
        <button
          onClick={() => onPreview(doc)}
          disabled={doc.status !== 'ready'}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800/60 hover:bg-violet-500/10 hover:text-violet-400 text-slate-400 text-xs font-medium transition-all disabled:opacity-40"
        >
          <Eye className="w-3.5 h-3.5" />
          View
        </button>
        <button
          onClick={() => onDelete(doc)}
          className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800/60 hover:bg-red-500/10 hover:text-red-400 text-slate-400 text-xs font-medium transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[10px] text-slate-600 mt-2 flex items-center gap-1">
        <Clock className="w-2.5 h-2.5" />
        {new Date(doc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
      </p>
    </motion.div>
  );
}

/* ─── Document Viewer Modal ─── */
function DocumentViewer({ doc, onClose }: { doc: Document; onClose: () => void }) {
  const [content, setContent] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);

  useEffect(() => {
    setLoadingContent(true);
    apiClient.get(`/documents/${doc.id}/content`)
      .then(r => setContent(r.data?.text || r.data?.content || null))
      .catch(() => setContent(doc.text_preview || 'Content not available'))
      .finally(() => setLoadingContent(false));
  }, [doc.id]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${FILE_TYPE_COLORS[doc.file_type] || 'text-slate-400 bg-slate-700'}`}>
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-50 text-sm">{doc.name}</h2>
              <p className="text-xs text-slate-500">
                {doc.file_type.toUpperCase()} · {formatBytes(doc.file_size)}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {loadingContent ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
              <span className="ml-2 text-slate-400 text-sm">Loading document...</span>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-800/40 border border-slate-700/60 p-5 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-mono text-xs">
              {content || 'No content available'}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─── Main component ─── */
interface DocumentCenterProps {
  projectId?: string;
}

export function DocumentCenter({ projectId: propProjectId }: DocumentCenterProps) {
  const { id: paramProjectId } = useParams();
  const projectId = propProjectId || paramProjectId;

  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<DocCategory | 'all'>('all');
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewDoc, setViewDoc] = useState<Document | null>(null);

  const loadDocuments = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const response = await apiClient.get(`/projects/${projectId}/documents`);
      setDocs(response.data?.items || []);
    } catch (err) {
      console.error('Failed to load documents', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [projectId]);

  const filtered = docs.filter(d => {
    const matchSearch =
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.original_filename.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'all' || d.category === catFilter;
    return matchSearch && matchCat;
  });

  const handleUpload = async (files: File[]) => {
    if (!projectId) {
      toast.error('No project selected');
      return;
    }
    setUploading(true);
    let uploaded = 0;
    for (const file of files) {
      const form = new FormData();
      form.append('file', file);
      try {
        await apiClient.post(`/projects/${projectId}/documents`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        uploaded++;
      } catch (err: any) {
        toast.error(`Failed to upload ${file.name}: ${err?.response?.data?.detail || 'Upload failed'}`);
      }
    }
    setUploading(false);
    setShowUpload(false);
    if (uploaded > 0) {
      toast.success(`${uploaded} document${uploaded > 1 ? 's' : ''} uploaded!`);
      await loadDocuments();
    }
  };

  const handleDelete = async (doc: Document) => {
    if (!confirm(`Delete document "${doc.name}"? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/documents/${doc.id}`);
      setDocs(prev => prev.filter(d => d.id !== doc.id));
      toast.success(`"${doc.name}" deleted`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete document');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-violet-400" />
            Document Center
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {loading ? 'Loading...' : `${docs.length} document${docs.length !== 1 ? 's' : ''} · PDF, DOCX, TXT supported`}
          </p>
        </div>
        <button
          onClick={() => setShowUpload(v => !v)}
          disabled={!projectId}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 transition-all shadow-lg shadow-violet-500/20 disabled:opacity-40"
        >
          <Upload className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {/* Upload zone */}
      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="p-5 rounded-2xl border border-violet-500/20 bg-violet-500/5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-slate-50 text-sm">Upload Documents</h3>
                <button onClick={() => setShowUpload(false)} className="text-slate-500 hover:text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <FileUpload
                accept={['.pdf', '.docx', '.txt']}
                maxSizeMB={50}
                multiple
                label="Drop PDF, DOCX, or TXT files here"
                sublabel="Supports PDF, DOCX, TXT · Max 50MB · Text extracted automatically for RAG"
                onFilesSelected={handleUpload}
                uploading={uploading}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="pl-9 pr-4 py-2.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-violet-500/50 transition-all w-64"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setCatFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${catFilter === 'all' ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30' : 'text-slate-500 hover:text-slate-300 border border-slate-700/60'}`}
          >
            All
          </button>
          {(Object.keys(CATEGORIES) as DocCategory[]).map(cat => {
            const c = CATEGORIES[cat];
            const Icon = c.icon;
            return (
              <button
                key={cat}
                onClick={() => setCatFilter(cat)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${catFilter === cat ? `${c.bg} ${c.color} border border-current/30` : 'text-slate-500 hover:text-slate-300 border border-slate-700/60'}`}
              >
                <Icon className="w-3 h-3" />
                {c.label}
              </button>
            );
          })}
        </div>
        <button
          onClick={loadDocuments}
          className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-slate-400 hover:text-slate-200 text-sm transition-colors ml-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Document grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          <span className="ml-3 text-slate-400">Loading documents...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-600">
          <FileText className="w-12 h-12 mb-3 opacity-30" />
          <p className="font-medium">
            {docs.length === 0 ? 'No documents yet' : 'No documents match your filters'}
          </p>
          <p className="text-sm mt-1">
            {docs.length === 0
              ? 'Upload PDF, DOCX, or TXT files for RAG-powered research'
              : 'Try a different search or category'
            }
          </p>
          {docs.length === 0 && projectId && (
            <button
              onClick={() => setShowUpload(true)}
              className="mt-4 px-4 py-2 rounded-xl text-sm text-violet-400 border border-violet-500/30 hover:bg-violet-500/10 transition-colors"
            >
              Upload your first document
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(doc => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              onPreview={setViewDoc}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Document viewer */}
      <AnimatePresence>
        {viewDoc && <DocumentViewer doc={viewDoc} onClose={() => setViewDoc(null)} />}
      </AnimatePresence>
    </div>
  );
}

export default DocumentCenter;
