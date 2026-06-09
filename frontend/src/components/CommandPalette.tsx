/**
 * CommandPalette — Linear-style Cmd+K global search
 * Supports searching projects, workspaces, docs, and navigation
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, FolderOpen, Briefcase, FileText, Database,
  LayoutDashboard, Settings, User, ArrowRight, Bot,
  BarChart3, Command, CornerDownLeft, ChevronRight,
} from 'lucide-react';
import { useWorkspaces } from '@/hooks/useWorkspaces';

/* ─── Types ─── */
interface CommandItem {
  id: string;
  type: 'navigation' | 'project' | 'workspace' | 'action';
  label: string;
  description?: string;
  icon: React.ElementType;
  iconColor?: string;
  shortcut?: string;
  href?: string;
  action?: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

/* ─── Static items ─── */
const NAV_ITEMS: CommandItem[] = [
  { id: 'nav-dashboard', type: 'navigation', label: 'Dashboard', description: 'Mission control', icon: LayoutDashboard, iconColor: 'text-violet-400', href: '/dashboard', shortcut: 'G D' },
  { id: 'nav-workspaces', type: 'navigation', label: 'Workspaces', description: 'All your workspaces', icon: Briefcase, iconColor: 'text-blue-400', href: '/workspaces', shortcut: 'G W' },
  { id: 'nav-projects', type: 'navigation', label: 'Projects', description: 'All projects', icon: FolderOpen, iconColor: 'text-indigo-400', href: '/projects', shortcut: 'G P' },
  { id: 'nav-profile', type: 'navigation', label: 'Profile', description: 'Your profile', icon: User, iconColor: 'text-green-400', href: '/profile' },
  { id: 'nav-settings', type: 'navigation', label: 'Settings', description: 'App settings', icon: Settings, iconColor: 'text-slate-400', href: '/settings' },
  { id: 'nav-agents', type: 'navigation', label: 'Agent Monitor', description: 'Coming soon', icon: Bot, iconColor: 'text-amber-400', href: '/agents' },
  { id: 'nav-reports', type: 'navigation', label: 'Reports', description: 'Coming soon', icon: BarChart3, iconColor: 'text-green-400', href: '/reports' },
];

/* ─── Component ─── */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { data: workspaces = [] } = useWorkspaces();

  /* Build result list */
  const results: CommandItem[] = React.useMemo(() => {
    const q = query.toLowerCase().trim();

    const workspaceItems: CommandItem[] = workspaces
      .filter(w => !q || w.name.toLowerCase().includes(q) || (w.description || '').toLowerCase().includes(q))
      .slice(0, 5)
      .map(w => ({
        id: `ws-${w.id}`,
        type: 'workspace' as const,
        label: w.name,
        description: `${w.project_count || w.projectCount || 0} projects`,
        icon: Briefcase,
        iconColor: 'text-blue-400',
        href: `/workspaces/${w.id}`,
      }));

    const navItems = NAV_ITEMS.filter(n =>
      !q || n.label.toLowerCase().includes(q) || (n.description || '').toLowerCase().includes(q)
    );

    return [...navItems, ...workspaceItems];
  }, [query, workspaces]);

  /* Reset on open */
  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  /* Keep selected in view */
  useEffect(() => {
    setSelected(0);
  }, [results.length]);

  /* Keyboard navigation */
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!open) return;

    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected(s => Math.min(s + 1, results.length - 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected(s => Math.max(s - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const item = results[selected];
      if (item?.href) {
        navigate(item.href);
        onClose();
      } else if (item?.action) {
        item.action();
        onClose();
      }
    }
  }, [open, results, selected, navigate, onClose]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleSelect = (item: CommandItem) => {
    if (item.href) navigate(item.href);
    else item.action?.();
    onClose();
  };

  /* Group results */
  const grouped = React.useMemo(() => {
    const nav = results.filter(r => r.type === 'navigation');
    const ws = results.filter(r => r.type === 'workspace');
    const groups: { label: string; items: CommandItem[] }[] = [];
    if (nav.length) groups.push({ label: 'Navigation', items: nav });
    if (ws.length) groups.push({ label: 'Workspaces', items: ws });
    return groups;
  }, [results]);

  let globalIdx = 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Palette */}
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="pointer-events-auto w-full max-w-xl"
            >
              <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
                {/* Search input */}
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
                  <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search projects, workspaces, pages..."
                    className="flex-1 bg-transparent text-slate-50 placeholder:text-slate-500 text-sm outline-none"
                  />
                  {query && (
                    <button onClick={() => setQuery('')} className="text-xs text-slate-500 hover:text-slate-300 transition-colors px-1.5">
                      Clear
                    </button>
                  )}
                  <kbd className="hidden sm:flex items-center gap-1 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-500 font-mono">
                    Esc
                  </kbd>
                </div>

                {/* Results */}
                <div ref={listRef} className="max-h-[60vh] overflow-y-auto py-2">
                  {results.length === 0 ? (
                    <div className="flex flex-col items-center py-10 text-slate-500">
                      <Search className="w-8 h-8 mb-3 opacity-50" />
                      <p className="text-sm">No results for "{query}"</p>
                    </div>
                  ) : (
                    grouped.map(group => (
                      <div key={group.label}>
                        <p className="px-4 pt-3 pb-1 text-[10px] font-semibold text-slate-600 uppercase tracking-widest">
                          {group.label}
                        </p>
                        {group.items.map(item => {
                          const Icon = item.icon;
                          const isSelected = globalIdx === selected;
                          const idx = globalIdx++;
                          return (
                            <button
                              key={item.id}
                              onClick={() => handleSelect(item)}
                              onMouseEnter={() => setSelected(idx)}
                              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                                isSelected ? 'bg-violet-500/10' : 'hover:bg-slate-800/50'
                              }`}
                            >
                              <div className={`w-7 h-7 rounded-lg bg-slate-800 border border-slate-700/60 flex items-center justify-center flex-shrink-0 ${item.iconColor || 'text-slate-400'}`}>
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-slate-200 truncate">{item.label}</p>
                                {item.description && (
                                  <p className="text-xs text-slate-500 truncate">{item.description}</p>
                                )}
                              </div>
                              {item.shortcut && (
                                <span className="text-xs text-slate-600 font-mono hidden sm:block">{item.shortcut}</span>
                              )}
                              {isSelected && (
                                <CornerDownLeft className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-800 bg-slate-950/40">
                  <div className="flex items-center gap-3 text-[10px] text-slate-600">
                    <span className="flex items-center gap-1"><kbd className="font-mono">↑↓</kbd> navigate</span>
                    <span className="flex items-center gap-1"><kbd className="font-mono">↵</kbd> open</span>
                    <span className="flex items-center gap-1"><kbd className="font-mono">Esc</kbd> close</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-600">
                    <Command className="w-3 h-3" />
                    <span>K to open</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

export default CommandPalette;
