/**
 * FileUpload — drag-and-drop file upload component
 * Supports progress simulation, file validation, and multi-file queue
 */

import React, { useCallback, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, CheckCircle2, AlertCircle, FileText, Database, File } from 'lucide-react';

export interface UploadFile {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
}

interface FileUploadProps {
  accept: string[];          // e.g. ['.csv', '.xlsx']
  maxSizeMB?: number;
  multiple?: boolean;
  label?: string;
  sublabel?: string;
  onFilesSelected: (files: File[]) => Promise<void>;
  uploading?: boolean;
}

function getFileIcon(filename: string) {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (['csv', 'xlsx', 'xls'].includes(ext || '')) return Database;
  if (['pdf', 'docx', 'txt'].includes(ext || '')) return FileText;
  return File;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileUpload({
  accept,
  maxSizeMB = 100,
  multiple = false,
  label = 'Drop files here',
  sublabel,
  onFilesSelected,
  uploading = false,
}: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const [queue, setQueue] = useState<UploadFile[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const acceptStr = accept.join(',');

  const validateFiles = (files: File[]): { valid: File[]; errors: string[] } => {
    const valid: File[] = [];
    const errors: string[] = [];
    for (const f of files) {
      const ext = '.' + (f.name.split('.').pop() || '').toLowerCase();
      if (!accept.includes(ext)) {
        errors.push(`${f.name}: unsupported type`);
        continue;
      }
      if (f.size > maxSizeMB * 1024 * 1024) {
        errors.push(`${f.name}: exceeds ${maxSizeMB}MB`);
        continue;
      }
      valid.push(f);
    }
    return { valid, errors };
  };

  const handleFiles = useCallback(async (raw: FileList | File[]) => {
    const files = Array.from(raw);
    const { valid, errors } = validateFiles(files);

    if (errors.length) {
      const errItems: UploadFile[] = errors.map((e, i) => ({
        id: `err-${Date.now()}-${i}`,
        file: { name: e, size: 0 } as File,
        status: 'error',
        progress: 0,
        error: e,
      }));
      setQueue(prev => [...prev, ...errItems]);
    }

    if (!valid.length) return;

    const newItems: UploadFile[] = valid.map(f => ({
      id: `${Date.now()}-${f.name}`,
      file: f,
      status: 'uploading',
      progress: 0,
    }));

    setQueue(prev => [...prev, ...newItems]);

    // Simulate progress while actual upload runs
    const timers: ReturnType<typeof setInterval>[] = [];
    newItems.forEach(item => {
      const t = setInterval(() => {
        setQueue(prev => prev.map(q =>
          q.id === item.id && q.status === 'uploading'
            ? { ...q, progress: Math.min(q.progress + 15, 90) }
            : q
        ));
      }, 200);
      timers.push(t);
    });

    try {
      await onFilesSelected(valid);
      timers.forEach(clearInterval);
      setQueue(prev => prev.map(q =>
        newItems.find(n => n.id === q.id)
          ? { ...q, status: 'done', progress: 100 }
          : q
      ));
    } catch {
      timers.forEach(clearInterval);
      setQueue(prev => prev.map(q =>
        newItems.find(n => n.id === q.id)
          ? { ...q, status: 'error', progress: 0, error: 'Upload failed' }
          : q
      ));
    }
  }, [accept, maxSizeMB, onFilesSelected]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const removeItem = (id: string) => setQueue(prev => prev.filter(q => q.id !== id));
  const clearDone = () => setQueue(prev => prev.filter(q => q.status !== 'done'));

  const hasDone = queue.some(q => q.status === 'done');

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <motion.div
        animate={dragOver ? { scale: 1.01 } : { scale: 1 }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${
          dragOver
            ? 'border-violet-400 bg-violet-500/10'
            : 'border-slate-700 bg-slate-800/30 hover:border-slate-600 hover:bg-slate-800/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={acceptStr}
          multiple={multiple}
          className="sr-only"
          onChange={e => e.target.files && handleFiles(e.target.files)}
        />
        <motion.div
          animate={dragOver ? { y: -4 } : { y: 0 }}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
            dragOver ? 'bg-violet-500/20 text-violet-400' : 'bg-slate-700/60 text-slate-400'
          }`}
        >
          <Upload className="w-6 h-6" />
        </motion.div>
        <div className="text-center">
          <p className={`font-semibold text-sm ${dragOver ? 'text-violet-300' : 'text-slate-200'}`}>
            {dragOver ? 'Release to upload' : label}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {sublabel || `${accept.join(', ')} · max ${maxSizeMB}MB`}
          </p>
          <p className="text-xs text-violet-400 mt-2 font-medium">Click to browse</p>
        </div>
      </motion.div>

      {/* Upload queue */}
      <AnimatePresence>
        {queue.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-400 font-medium">{queue.length} file(s)</p>
              {hasDone && (
                <button onClick={clearDone} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">
                  Clear completed
                </button>
              )}
            </div>

            {queue.map(item => {
              const Icon = getFileIcon(item.file.name);
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700/60"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    item.status === 'done' ? 'bg-green-500/15 text-green-400' :
                    item.status === 'error' ? 'bg-red-500/15 text-red-400' :
                    'bg-violet-500/15 text-violet-400'
                  }`}>
                    {item.status === 'done' ? <CheckCircle2 className="w-4 h-4" /> :
                     item.status === 'error' ? <AlertCircle className="w-4 h-4" /> :
                     <Icon className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate">{item.file.name}</p>
                    {item.status === 'error' ? (
                      <p className="text-xs text-red-400">{item.error}</p>
                    ) : item.status === 'done' ? (
                      <p className="text-xs text-green-400">Uploaded successfully</p>
                    ) : (
                      <>
                        <div className="mt-1 h-1 bg-slate-700 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full"
                            animate={{ width: `${item.progress}%` }}
                            transition={{ duration: 0.3 }}
                          />
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">{item.progress}%</p>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] text-slate-600">{formatBytes(item.file.size)}</span>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-slate-600 hover:text-slate-400 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default FileUpload;
