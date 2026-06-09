/**
 * NotificationDrawer — rich slide-in notification panel
 * Supports unread indicators, type-based icons, mark-as-read
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Bot, CheckCircle2, AlertCircle, FileText,
  Database, Zap, Bell, BellOff, ChevronRight,
} from 'lucide-react';

/* ─── Types ─── */
export type NotifType = 'agent_complete' | 'agent_error' | 'report_ready' | 'dataset_processed' | 'review_needed' | 'system';

export interface Notification {
  id: string;
  type: NotifType;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  projectName?: string;
  href?: string;
}

/* ─── Mock data ─── */
const INITIAL_NOTIFICATIONS: Notification[] = [
  { id: 'n1', type: 'agent_complete', title: 'Agent Run Completed', body: 'Customer Churn Prediction — XGBoost model trained with 94.2% accuracy.', timestamp: '2 min ago', read: false, projectName: 'Customer Churn Prediction', href: '/projects/proj_001' },
  { id: 'n2', type: 'report_ready', title: 'Report Generated', body: 'Sales Forecasting Q4 analysis report is ready to view and export.', timestamp: '18 min ago', read: false, projectName: 'Sales Forecasting Q4', href: '/projects/proj_002' },
  { id: 'n3', type: 'review_needed', title: 'Review Required', body: 'Fraud Detection Pipeline — Reviewer Agent has flagged 3 items for your attention.', timestamp: '1 hr ago', read: false, projectName: 'Fraud Detection Pipeline', href: '/projects/proj_003' },
  { id: 'n4', type: 'dataset_processed', title: 'Dataset Ready', body: 'Q4 regional sales data (2.3M rows) validated and indexed.', timestamp: '3 hr ago', read: true, projectName: 'Sales Forecasting Q4' },
  { id: 'n5', type: 'agent_error', title: 'Agent Error', body: 'NPS Analysis — Research Agent encountered an error parsing document corpus.', timestamp: '5 hr ago', read: true, projectName: 'NPS Analysis' },
  { id: 'n6', type: 'system', title: 'Welcome to ADS Team!', body: 'Your workspace is set up. Create your first project to get started.', timestamp: '2 days ago', read: true },
];

/* ─── Icon map ─── */
const typeConfig: Record<NotifType, { icon: React.ElementType; bg: string; text: string }> = {
  agent_complete: { icon: Bot, bg: 'bg-green-500/15', text: 'text-green-400' },
  agent_error: { icon: AlertCircle, bg: 'bg-red-500/15', text: 'text-red-400' },
  report_ready: { icon: FileText, bg: 'bg-violet-500/15', text: 'text-violet-400' },
  dataset_processed: { icon: Database, bg: 'bg-blue-500/15', text: 'text-blue-400' },
  review_needed: { icon: CheckCircle2, bg: 'bg-amber-500/15', text: 'text-amber-400' },
  system: { icon: Zap, bg: 'bg-slate-500/15', text: 'text-slate-400' },
};

/* ─── Props ─── */
interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

/* ─── Component ─── */
export function NotificationDrawer({ open, onClose }: NotificationDrawerProps) {
  const [notifications, setNotifications] = useState<Notification[]>(INITIAL_NOTIFICATIONS);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  const markRead = (id: string) => setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  const dismiss = (id: string) => setNotifications(prev => prev.filter(n => n.id !== id));

  const visible = filter === 'unread' ? notifications.filter(n => !n.read) : notifications;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.aside
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-sm bg-slate-900 border-l border-slate-700/60 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-slate-400" />
                <h2 className="font-semibold text-slate-50">Notifications</h2>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold bg-violet-500/20 text-violet-300 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs text-slate-500 hover:text-violet-400 transition-colors"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter tabs */}
            <div className="flex gap-1 px-5 py-3 border-b border-slate-800">
              {(['all', 'unread'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors capitalize ${
                    filter === f
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Notification list */}
            <div className="flex-1 overflow-y-auto">
              {visible.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-16 text-slate-600">
                  <BellOff className="w-10 h-10 mb-3 opacity-40" />
                  <p className="text-sm font-medium">No notifications</p>
                  <p className="text-xs mt-1 text-slate-700">
                    {filter === 'unread' ? 'All caught up!' : "You'll see updates here"}
                  </p>
                </div>
              ) : (
                <motion.div className="divide-y divide-slate-800/60">
                  <AnimatePresence initial={false}>
                    {visible.map(n => {
                      const cfg = typeConfig[n.type];
                      const Icon = cfg.icon;
                      return (
                        <motion.div
                          key={n.id}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                          transition={{ duration: 0.2 }}
                          className={`group relative px-5 py-4 hover:bg-slate-800/30 transition-colors cursor-pointer ${!n.read ? 'bg-violet-500/[0.04]' : ''}`}
                          onClick={() => markRead(n.id)}
                        >
                          {/* Unread dot */}
                          {!n.read && (
                            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-violet-500" />
                          )}

                          <div className="flex gap-3">
                            <div className={`w-9 h-9 rounded-xl ${cfg.bg} flex items-center justify-center flex-shrink-0 ${cfg.text}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className={`text-sm font-medium truncate ${n.read ? 'text-slate-300' : 'text-slate-50'}`}>
                                  {n.title}
                                </p>
                                <button
                                  onClick={e => { e.stopPropagation(); dismiss(n.id); }}
                                  className="opacity-0 group-hover:opacity-100 flex-shrink-0 text-slate-600 hover:text-slate-400 transition-all"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{n.body}</p>
                              <div className="flex items-center gap-2 mt-1.5">
                                {n.projectName && (
                                  <span className="text-[10px] text-violet-500/70 font-medium">{n.projectName}</span>
                                )}
                                <span className="text-[10px] text-slate-600">{n.timestamp}</span>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-slate-800 px-5 py-3">
              <button className="w-full flex items-center justify-center gap-2 py-2 text-sm text-slate-500 hover:text-slate-300 transition-colors">
                View all notifications
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* Hook to expose unread count */
export function useNotificationCount() {
  return INITIAL_NOTIFICATIONS.filter(n => !n.read).length;
}

export default NotificationDrawer;
