/**
 * ActivityFeed — GitHub-style agent activity timeline
 * Shows live agent events with rich visual design
 */

import React from 'react';
import { motion } from 'framer-motion';
import {
  Bot, CheckCircle2, AlertCircle, Play, ClipboardList,
  TrendingUp, FileText, Search, Eye, ArrowRight, Clock,
} from 'lucide-react';

/* ─── Types ─── */
export type ActivityType =
  | 'planner_start' | 'planner_complete'
  | 'analyst_start' | 'analyst_complete'
  | 'ml_start' | 'ml_complete'
  | 'researcher_start' | 'researcher_complete'
  | 'reviewer_start' | 'reviewer_complete' | 'reviewer_changes'
  | 'report_start' | 'report_complete'
  | 'error';

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  projectName?: string;
  meta?: string; // e.g. "accuracy: 94.2%"
}

/* ─── Config ─── */
const typeConfig: Record<ActivityType, {
  icon: React.ElementType;
  bg: string;
  text: string;
  ring: string;
  label: string;
}> = {
  planner_start:       { icon: ClipboardList, bg: 'bg-violet-500/15', text: 'text-violet-400', ring: 'ring-violet-500/30', label: 'Planner' },
  planner_complete:    { icon: ClipboardList, bg: 'bg-violet-500/20', text: 'text-violet-300', ring: 'ring-violet-500/40', label: 'Planner' },
  analyst_start:       { icon: Bot,           bg: 'bg-blue-500/15',   text: 'text-blue-400',   ring: 'ring-blue-500/30',   label: 'Analyst' },
  analyst_complete:    { icon: CheckCircle2,  bg: 'bg-blue-500/20',   text: 'text-blue-300',   ring: 'ring-blue-500/40',   label: 'Analyst' },
  ml_start:            { icon: TrendingUp,    bg: 'bg-indigo-500/15', text: 'text-indigo-400', ring: 'ring-indigo-500/30', label: 'ML Engineer' },
  ml_complete:         { icon: TrendingUp,    bg: 'bg-indigo-500/20', text: 'text-indigo-300', ring: 'ring-indigo-500/40', label: 'ML Engineer' },
  researcher_start:    { icon: Search,        bg: 'bg-cyan-500/15',   text: 'text-cyan-400',   ring: 'ring-cyan-500/30',   label: 'Researcher' },
  researcher_complete: { icon: Search,        bg: 'bg-cyan-500/20',   text: 'text-cyan-300',   ring: 'ring-cyan-500/40',   label: 'Researcher' },
  reviewer_start:      { icon: Eye,           bg: 'bg-amber-500/15',  text: 'text-amber-400',  ring: 'ring-amber-500/30',  label: 'Reviewer' },
  reviewer_complete:   { icon: CheckCircle2,  bg: 'bg-green-500/20',  text: 'text-green-300',  ring: 'ring-green-500/40',  label: 'Reviewer' },
  reviewer_changes:    { icon: AlertCircle,   bg: 'bg-orange-500/15', text: 'text-orange-400', ring: 'ring-orange-500/30', label: 'Reviewer' },
  report_start:        { icon: FileText,      bg: 'bg-purple-500/15', text: 'text-purple-400', ring: 'ring-purple-500/30', label: 'Report Writer' },
  report_complete:     { icon: FileText,      bg: 'bg-purple-500/25', text: 'text-purple-300', ring: 'ring-purple-500/50', label: 'Report Writer' },
  error:               { icon: AlertCircle,   bg: 'bg-red-500/15',    text: 'text-red-400',    ring: 'ring-red-500/30',    label: 'Error' },
};

/* ─── Default mock data ─── */
export const DEFAULT_ACTIVITIES: ActivityItem[] = [
  { id: 'a1', type: 'planner_complete', title: 'Planner Created Execution Plan', description: 'Identified 5-phase workflow for churn prediction with feature engineering and XGBoost training.', timestamp: '10:12 AM', projectName: 'Customer Churn Prediction', meta: '5 phases · 12 tasks' },
  { id: 'a2', type: 'analyst_complete', title: 'Analyst Completed EDA', description: 'Detected 12 missing value columns, 3 outlier features, and strong correlation between tenure and churn rate.', timestamp: '10:15 AM', projectName: 'Customer Churn Prediction', meta: '47 features analyzed' },
  { id: 'a3', type: 'researcher_complete', title: 'Research Agent Indexed Documents', description: 'Processed 7 PDF documents using FAISS vector search. Found 14 relevant context passages.', timestamp: '10:18 AM', projectName: 'Customer Churn Prediction', meta: '14 passages · 7 docs' },
  { id: 'a4', type: 'ml_complete', title: 'ML Engineer Trained XGBoost Model', description: 'Model trained with 5-fold cross-validation. Precision: 0.91, Recall: 0.88, F1: 0.89, AUC: 0.94.', timestamp: '10:24 AM', projectName: 'Customer Churn Prediction', meta: 'AUC 0.94 · 3.2s' },
  { id: 'a5', type: 'reviewer_changes', title: 'Reviewer Requested Changes', description: 'Feature importance visualization missing. Bias check flagged class imbalance (73%/27%). Retraining needed.', timestamp: '10:26 AM', projectName: 'Customer Churn Prediction', meta: '3 items flagged' },
  { id: 'a6', type: 'ml_complete', title: 'ML Engineer Retrained with SMOTE', description: 'Applied SMOTE oversampling. New model: Precision 0.93, Recall 0.91, F1 0.92. Bias issue resolved.', timestamp: '10:29 AM', projectName: 'Customer Churn Prediction', meta: 'F1 +0.03 improvement' },
  { id: 'a7', type: 'reviewer_complete', title: 'Reviewer Approved Results', description: 'All checks passed. Statistical validity confirmed. Model approved for report generation.', timestamp: '10:31 AM', projectName: 'Customer Churn Prediction' },
  { id: 'a8', type: 'report_complete', title: 'Report Generated Successfully', description: 'Comprehensive 24-page report with charts, model metrics, feature importance, and business recommendations.', timestamp: '10:35 AM', projectName: 'Customer Churn Prediction', meta: '24 pages · PDF ready' },
];

/* ─── Props ─── */
interface ActivityFeedProps {
  activities?: ActivityItem[];
  compact?: boolean;
  maxItems?: number;
}

/* ─── Component ─── */
export function ActivityFeed({ activities = DEFAULT_ACTIVITIES, compact = false, maxItems }: ActivityFeedProps) {
  const items = maxItems ? activities.slice(0, maxItems) : activities;

  return (
    <div className="relative">
      {/* Timeline line */}
      <div className="absolute left-4 top-2 bottom-2 w-px bg-gradient-to-b from-violet-500/30 via-slate-700/50 to-transparent" />

      <motion.div
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
        className="space-y-0"
      >
        {items.map((item, index) => {
          const cfg = typeConfig[item.type];
          const Icon = cfg.icon;
          const isLast = index === items.length - 1;

          return (
            <motion.div
              key={item.id}
              variants={{ hidden: { opacity: 0, x: -16 }, visible: { opacity: 1, x: 0, transition: { duration: 0.35 } } }}
              className={`relative flex gap-4 group ${compact ? 'py-3' : 'py-4'} ${isLast ? '' : 'pb-2'}`}
            >
              {/* Icon node */}
              <div className="relative flex-shrink-0 z-10">
                <div className={`w-8 h-8 rounded-xl ${cfg.bg} ring-1 ${cfg.ring} flex items-center justify-center ${cfg.text} group-hover:scale-105 transition-transform`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pt-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold uppercase tracking-widest ${cfg.text}`}>
                        {cfg.label}
                      </span>
                      {item.projectName && (
                        <>
                          <span className="text-slate-700">·</span>
                          <span className="text-[10px] text-slate-600 truncate max-w-[120px]">{item.projectName}</span>
                        </>
                      )}
                    </div>
                    <p className={`font-medium text-slate-50 mt-0.5 ${compact ? 'text-xs' : 'text-sm'}`}>
                      {item.title}
                    </p>
                    {!compact && (
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                    {item.meta && (
                      <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-md bg-slate-800/60 border border-slate-700/60 text-[10px] font-mono text-slate-400`}>
                        {item.meta}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                    <Clock className="w-3 h-3 text-slate-600" />
                    <span className="text-[10px] text-slate-600 whitespace-nowrap">{item.timestamp}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

export default ActivityFeed;
