/**
 * DatasetCenter — Real dataset management with PostgreSQL backend
 * - Upload CSV/XLSX → POST /projects/{id}/datasets
 * - List datasets → GET /projects/{id}/datasets  
 * - Preview → GET /datasets/{id}/preview
 * - Delete → DELETE /datasets/{id}
 */

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Database, Upload, Search, SortAsc, Eye, Trash2,
  RefreshCw, X, Download, AlertCircle, CheckCircle2,
  Clock, Filter, BarChart3, Table, Hash, Type, Calendar,
  Loader2,
} from 'lucide-react';
import { FileUpload } from '@/components/FileUpload';
import apiClient from '@/config/api';
import toast from 'react-hot-toast';

/* ─── Types ─── */
interface ColumnMeta {
  name: string;
  dtype: string;
  null_count: number;
  unique_count?: number;
  sample_values?: (string | number)[];
}

interface Dataset {
  id: string;
  name: string;
  original_filename: string;
  file_size: number;
  file_type: string;
  row_count?: number;
  column_count?: number;
  columns_meta?: ColumnMeta[];
  version: number;
  is_latest: boolean;
  status: 'ready' | 'processing' | 'error';
  created_at: string;
}

interface PreviewData {
  columns: string[];
  rows: Record<string, unknown>[];
  total_rows: number;
  page: number;
  page_size: number;
}

/* ─── Helpers ─── */
function formatBytes(b: number) {
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

function dtypeIcon(dtype: string) {
  if (dtype === 'integer' || dtype === 'float' || dtype === 'int64' || dtype === 'float64') return Hash;
  if (dtype === 'datetime' || dtype === 'datetime64[ns]') return Calendar;
  return Type;
}

function StatusBadge({ status }: { status: Dataset['status'] }) {
  if (status === 'ready') return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/15 px-2 py-0.5 rounded-full">
      <CheckCircle2 className="w-2.5 h-2.5" />Ready
    </span>
  );
  if (status === 'processing') return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full">
      <RefreshCw className="w-2.5 h-2.5 animate-spin" />Processing
    </span>
  );
  return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-500/15 px-2 py-0.5 rounded-full">
      <AlertCircle className="w-2.5 h-2.5" />Error
    </span>
  );
}

/* ─── Dataset Card ─── */
function DatasetCard({ dataset, onPreview, onDelete }: {
  dataset: Dataset;
  onPreview: (d: Dataset) => void;
  onDelete: (d: Dataset) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      className="group relative rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 hover:border-slate-600 transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
            <Database className="w-5 h-5 text-blue-400" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-slate-50 text-sm truncate">{dataset.name}</p>
            <p className="text-xs text-slate-500 truncate">{dataset.original_filename}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <StatusBadge status={dataset.status} />
          <span className="text-[10px] font-bold text-slate-600 bg-slate-800 border border-slate-700/60 px-1.5 py-0.5 rounded-md">
            v{dataset.version}
          </span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: 'Rows', value: dataset.row_count?.toLocaleString() ?? '—' },
          { label: 'Columns', value: dataset.column_count?.toString() ?? '—' },
          { label: 'Size', value: formatBytes(dataset.file_size) },
        ].map(s => (
          <div key={s.label} className="rounded-xl bg-slate-800/50 px-3 py-2 text-center">
            <p className="text-sm font-bold text-slate-50">{s.value}</p>
            <p className="text-[10px] text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Column chips */}
      {dataset.columns_meta && dataset.columns_meta.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-4">
          {dataset.columns_meta.slice(0, 4).map(c => {
            const Icon = dtypeIcon(c.dtype);
            return (
              <span key={c.name} className="flex items-center gap-1 text-[10px] text-slate-400 bg-slate-800/60 border border-slate-700/60 px-2 py-0.5 rounded-lg">
                <Icon className="w-2.5 h-2.5 text-slate-600" />
                {c.name}
              </span>
            );
          })}
          {dataset.columns_meta.length > 4 && (
            <span className="text-[10px] text-slate-600 px-1.5">
              +{dataset.columns_meta.length - 4} more
            </span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-slate-800">
        <button
          onClick={() => onPreview(dataset)}
          disabled={dataset.status !== 'ready'}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800/60 hover:bg-violet-500/10 hover:text-violet-400 text-slate-400 text-xs font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </button>
        <button
          onClick={() => onDelete(dataset)}
          className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800/60 hover:bg-red-500/10 hover:text-red-400 text-slate-400 text-xs font-medium transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[10px] text-slate-600 mt-2 flex items-center gap-1">
        <Clock className="w-2.5 h-2.5" />
        {new Date(dataset.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
      </p>
    </motion.div>
  );
}

/* ─── Preview Modal ─── */
function PreviewModal({ dataset, onClose }: { dataset: Dataset; onClose: () => void }) {
  const [tab, setTab] = useState<'data' | 'schema'>('data');
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    if (tab === 'data') {
      setLoadingPreview(true);
      apiClient.get(`/datasets/${dataset.id}/preview?page=1&page_size=20`)
        .then(r => setPreview(r.data))
        .catch(() => {})
        .finally(() => setLoadingPreview(false));
    }
  }, [dataset.id, tab]);

  const columns = preview?.columns || [];
  const rows = preview?.rows || [];

  return (
    <AnimatePresence>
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
          className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center">
                <Database className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-50">{dataset.name}</h2>
                <p className="text-xs text-slate-500">
                  {dataset.row_count?.toLocaleString()} rows · {dataset.column_count} columns
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1 bg-slate-800/60 rounded-lg p-1">
                {(['data', 'schema'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                      tab === t ? 'bg-slate-700 text-slate-50' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {t === 'data' ? <><Table className="w-3 h-3 inline mr-1" />Data</> : <><BarChart3 className="w-3 h-3 inline mr-1" />Schema</>}
                  </button>
                ))}
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-auto p-4">
            {tab === 'data' ? (
              loadingPreview ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                  <span className="ml-2 text-slate-400 text-sm">Loading preview...</span>
                </div>
              ) : columns.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-600">
                  <Database className="w-10 h-10 mb-3 opacity-30" />
                  <p>No preview available</p>
                </div>
              ) : (
                <div className="overflow-auto rounded-xl border border-slate-700/60">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-800/60 border-b border-slate-700">
                        <th className="px-3 py-2 text-left text-slate-400 font-semibold w-10 text-center">#</th>
                        {columns.map(c => (
                          <th key={c} className="px-3 py-2 text-left text-slate-400 font-semibold whitespace-nowrap">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, i) => (
                        <tr key={i} className="border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors">
                          <td className="px-3 py-2 text-slate-600 text-center">{i + 1}</td>
                          {columns.map(c => (
                            <td key={c} className="px-3 py-2 text-slate-300 whitespace-nowrap font-mono">
                              {String(row[c] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="space-y-2">
                {dataset.columns_meta?.map(col => {
                  const Icon = dtypeIcon(col.dtype);
                  return (
                    <div key={col.name} className="flex items-center gap-4 px-4 py-3 rounded-xl bg-slate-800/40 border border-slate-700/60">
                      <Icon className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-200">{col.name}</p>
                        {col.sample_values && (
                          <p className="text-xs text-slate-500">{col.sample_values.slice(0, 3).join(', ')}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span className="px-2 py-0.5 rounded bg-slate-700/60 text-slate-400 font-mono">{col.dtype}</span>
                        <span>{col.null_count} nulls</span>
                        {col.unique_count !== undefined && <span>{col.unique_count.toLocaleString()} unique</span>}
                      </div>
                    </div>
                  );
                })}
                {(!dataset.columns_meta || dataset.columns_meta.length === 0) && (
                  <div className="py-12 text-center text-slate-600">
                    <p>Schema metadata not available</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-6 py-3 border-t border-slate-800 text-xs text-slate-600">
            {preview
              ? `Showing ${rows.length} of ${preview.total_rows.toLocaleString()} rows`
              : `${dataset.row_count?.toLocaleString() ?? '?'} total rows`
            }
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ─── Main component ─── */
interface DatasetCenterProps {
  projectId?: string;
}

export function DatasetCenter({ projectId: propProjectId }: DatasetCenterProps) {
  const { id: paramProjectId } = useParams();
  const projectId = propProjectId || paramProjectId;

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  // Load datasets from real API
  const loadDatasets = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const response = await apiClient.get(`/projects/${projectId}/datasets`);
      setDatasets(response.data?.items || []);
    } catch (err) {
      console.error('Failed to load datasets', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, [projectId]);

  const filtered = datasets.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.original_filename.toLowerCase().includes(search.toLowerCase())
  );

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
        await apiClient.post(`/projects/${projectId}/datasets`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        uploaded++;
      } catch (err: any) {
        toast.error(`Failed to upload ${file.name}: ${err?.response?.data?.detail || 'Unknown error'}`);
      }
    }
    setUploading(false);
    setShowUpload(false);
    if (uploaded > 0) {
      toast.success(`${uploaded} dataset${uploaded > 1 ? 's' : ''} uploaded!`);
      await loadDatasets(); // refresh from real API
    }
  };

  const handleDelete = async (ds: Dataset) => {
    if (!confirm(`Delete dataset "${ds.name}"? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/datasets/${ds.id}`);
      setDatasets(prev => prev.filter(d => d.id !== ds.id));
      toast.success(`Dataset "${ds.name}" deleted`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete dataset');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-50 flex items-center gap-2.5">
            <Database className="w-6 h-6 text-blue-400" />
            Dataset Center
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {loading ? 'Loading...' : `${datasets.length} dataset${datasets.length !== 1 ? 's' : ''} · ${datasets.filter(d => d.status === 'ready').length} ready`}
          </p>
        </div>
        <button
          onClick={() => setShowUpload(v => !v)}
          disabled={!projectId}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40"
        >
          <Upload className="w-4 h-4" />
          Upload Dataset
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
            <div className="p-5 rounded-2xl border border-blue-500/20 bg-blue-500/5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-slate-50 text-sm">Upload Datasets</h3>
                <button onClick={() => setShowUpload(false)} className="text-slate-500 hover:text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <FileUpload
                accept={['.csv', '.xlsx', '.xls']}
                maxSizeMB={100}
                multiple
                label="Drop CSV or XLSX files here"
                sublabel="Supports CSV, XLSX, XLS · Max 100MB per file · Auto extracts metadata"
                onFilesSelected={handleUpload}
                uploading={uploading}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search bar */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search datasets..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all"
          />
        </div>
        <button
          onClick={loadDatasets}
          className="flex items-center gap-2 px-3 py-2.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-slate-400 hover:text-slate-200 text-sm transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Dataset grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          <span className="ml-3 text-slate-400">Loading datasets...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-600">
          <Database className="w-12 h-12 mb-3 opacity-30" />
          <p className="font-medium">
            {datasets.length === 0 ? 'No datasets yet' : 'No datasets match your search'}
          </p>
          <p className="text-sm mt-1">
            {datasets.length === 0
              ? 'Upload a CSV or XLSX file to get started'
              : 'Try a different search term'
            }
          </p>
          {datasets.length === 0 && projectId && (
            <button
              onClick={() => setShowUpload(true)}
              className="mt-4 px-4 py-2 rounded-xl text-sm text-blue-400 border border-blue-500/30 hover:bg-blue-500/10 transition-colors"
            >
              Upload your first dataset
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(ds => (
            <DatasetCard
              key={ds.id}
              dataset={ds}
              onPreview={setPreviewDataset}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* Preview modal */}
      {previewDataset && (
        <PreviewModal dataset={previewDataset} onClose={() => setPreviewDataset(null)} />
      )}
    </div>
  );
}

export default DatasetCenter;
