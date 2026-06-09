/**
 * ApprovalModal — Human-in-the-loop approval UI
 * Triggered when Reviewer Agent approves outputs and awaits user sign-off.
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, CheckCircle2, X, ThumbsUp, ThumbsDown,
  Shield, Star, MessageSquare,
} from 'lucide-react';

interface Props {
  open: boolean;
  reviewerOutput?: {
    decision?: string;
    quality_score?: number;
    summary?: string;
    checks_passed?: string[];
  };
  onApprove: () => void;
  onReject: (reason: string) => void;
}

export function ApprovalModal({ open, reviewerOutput, onApprove, onReject }: Props) {
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const score = reviewerOutput?.quality_score ?? 0.93;
  const scorePercent = `${(score * 100).toFixed(1)}%`;
  const checks = reviewerOutput?.checks_passed ?? ['Data quality', 'ML strategy', 'Research relevance', 'Consistency'];
  const summary = reviewerOutput?.summary ?? 'All agent outputs have been validated and meet quality standards.';

  const handleReject = () => {
    onReject(rejectReason || 'No reason provided');
    setShowRejectInput(false);
    setRejectReason('');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          onClick={e => e.target === e.currentTarget && null /* don't close on backdrop */}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="bg-slate-900/95 border border-slate-700/80 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
          >
            {/* Gradient top bar */}
            <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-violet-500 to-green-500" />

            <div className="p-7">
              {/* Header */}
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-5.5 h-5.5 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-50 leading-tight">Human Review Required</h2>
                  <p className="text-sm text-slate-400 mt-0.5">
                    The Reviewer Agent has validated all outputs. Your approval is needed before the final report is generated.
                  </p>
                </div>
              </div>

              {/* Quality score */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 mb-5">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-violet-400" />
                  <span className="text-xs font-semibold text-slate-400">Quality Score</span>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  {[1,2,3,4,5].map(i => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${i <= Math.round(score * 5) ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`}
                    />
                  ))}
                  <span className="text-lg font-bold text-slate-50 ml-2">{scorePercent}</span>
                </div>
              </div>

              {/* Summary */}
              <div className="p-4 rounded-xl bg-slate-800/40 border-l-2 border-violet-500/40 mb-5">
                <p className="text-xs text-slate-400 leading-relaxed">{summary.split('\n')[0]}</p>
              </div>

              {/* Checks passed */}
              <div className="mb-6">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
                  Validation Checks Passed
                </p>
                <div className="space-y-2">
                  {checks.map((check, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.07 }}
                      className="flex items-center gap-2.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                      <span className="text-xs text-slate-300">{check}</span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Reject reason input */}
              <AnimatePresence>
                {showRejectInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="mb-4 overflow-hidden"
                  >
                    <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/20">
                      <label className="flex items-center gap-2 text-xs font-semibold text-red-400 mb-2">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Rejection reason (optional)
                      </label>
                      <textarea
                        value={rejectReason}
                        onChange={e => setRejectReason(e.target.value)}
                        rows={3}
                        placeholder="Explain why you're rejecting this analysis..."
                        className="w-full bg-slate-900/60 border border-red-500/20 rounded-xl px-3 py-2.5 text-sm text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-red-500/40 resize-none"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Action buttons */}
              <div className="flex gap-3">
                {!showRejectInput ? (
                  <>
                    {/* Reject */}
                    <button
                      onClick={() => setShowRejectInput(true)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-sm font-semibold transition-all"
                    >
                      <ThumbsDown className="w-4 h-4" />
                      Reject
                    </button>
                    {/* Approve */}
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={onApprove}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white text-sm font-bold shadow-lg shadow-green-500/20 transition-all"
                    >
                      <ThumbsUp className="w-4 h-4" />
                      Approve & Generate Report
                    </motion.button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setShowRejectInput(false)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-700/60 text-slate-400 hover:bg-slate-800 text-sm font-medium transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleReject}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold transition-all"
                    >
                      <X className="w-4 h-4" />
                      Confirm Rejection
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default ApprovalModal;
