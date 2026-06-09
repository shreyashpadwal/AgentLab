/**
 * Sidebar Navigation
 * Animated sidebar with workspace switcher, full nav groups, and active highlighting.
 */

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  FolderOpen,
  Briefcase,
  Database,
  FileText,
  Bot,
  BarChart3,
  Settings,
  ChevronDown,
  Plus,
  Zap,
  LineChart,
  User,
  BookOpen,
  Brain,
  Sparkles,
  Activity,
  ShieldCheck,
  Target,
  Lightbulb,
} from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspaceStore';
import { useAuthStore } from '../../stores/authStore';
import { useWorkspaces } from '@/hooks/useWorkspaces';

interface SidebarProps {
  onClose?: () => void;
}

const SIDEBAR_W = 260;

export default function Sidebar({ onClose }: SidebarProps) {
  const location = useLocation();
  const { currentWorkspaceId } = useWorkspaceStore();
  const { user } = useAuthStore();
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const { data: workspaces = [] } = useWorkspaces();

  const isActive = (path: string) =>
    path === '/dashboard'
      ? location.pathname === '/dashboard'
      : location.pathname.startsWith(path);

  const navGroups = [
    {
      title: 'Main',
      items: [
        { icon: LayoutDashboard, label: 'Dashboard',  path: '/dashboard',  badge: null },
        { icon: Briefcase,       label: 'Workspaces', path: '/workspaces', badge: null },
        { icon: FolderOpen,      label: 'Projects',   path: '/projects',   badge: null },
      ],
    },
    {
      title: 'AI Workspace',
      items: [
        { icon: Database,  label: 'Datasets',       path: '/datasets',  badge: 'Soon' },
        { icon: FileText,  label: 'Documents',      path: '/documents', badge: 'Soon' },
        { icon: Bot,       label: 'Agent Monitor',  path: '/agents',    badge: 'New' },
        { icon: BarChart3, label: 'ML Engine',      path: '/ml',        badge: 'New' },
        { icon: BookOpen,  label: 'Knowledge Base', path: '/knowledge', badge: 'New' },
        { icon: Brain,     label: 'Research',       path: '/research',  badge: 'New' },
        { icon: Sparkles,   label: 'Memory Center',     path: '/memory',     badge: 'New' },
        { icon: Activity,   label: 'Learning',           path: '/learning',   badge: 'New' },
        { icon: ShieldCheck,label: 'Evaluation Center',  path: '/evaluation', badge: 'New' },
        { icon: BarChart3,  label: 'Reviewer QA',        path: '/reviewer',   badge: 'New' },
        { icon: Target,     label: 'Executive',          path: '/executive',  badge: 'New' },
        { icon: FileText,   label: 'Reports',            path: '/reports',    badge: 'New' },
        { icon: Lightbulb,  label: 'Insights',           path: '/insights',   badge: 'New' },
        { icon: LineChart,  label: 'Analytics',          path: '/analytics',  badge: 'Soon' },
      ],
    },
    {
      title: 'Account',
      items: [
        { icon: User,     label: 'Profile',  path: '/profile',  badge: null },
        { icon: Settings, label: 'Settings', path: '/settings', badge: null },
      ],
    },
  ];

  const avatarInitial = user?.fullName?.charAt(0)?.toUpperCase() || 'U';

  return (
    <motion.aside
      key="sidebar"
      initial={{ x: -SIDEBAR_W, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -SIDEBAR_W, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 35 }}
      style={{ width: SIDEBAR_W }}
      className="flex-shrink-0 bg-slate-900/95 border-r border-slate-800/80 flex flex-col overflow-hidden z-30 md:relative fixed inset-y-0 left-0"
    >
      {/* Logo / Brand */}
      <div className="px-4 py-4 border-b border-slate-800/80">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:shadow-violet-500/40 transition-shadow">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-50 leading-none">ADS Team</p>
            <p className="text-[10px] text-slate-500 mt-0.5">AI Data Science</p>
          </div>
        </Link>
      </div>

      {/* Workspace Switcher */}
      <div className="px-3 py-3 border-b border-slate-800/80">
        <button
          onClick={() => setWorkspaceOpen(v => !v)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/50 hover:bg-slate-800 text-slate-300 hover:text-slate-50 transition-colors text-sm font-medium"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-4 h-4 rounded bg-gradient-to-br from-violet-500 to-indigo-500 flex-shrink-0" />
            <span className="truncate">{workspaces[0]?.name || 'Workspaces'}</span>
          </div>
          <motion.div animate={{ rotate: workspaceOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="w-3.5 h-3.5 flex-shrink-0 text-slate-500" />
          </motion.div>
        </button>

        <AnimatePresence>
          {workspaceOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-1.5 space-y-0.5 px-1">
                {workspaces.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-slate-600">No workspaces yet</p>
                ) : (
                  workspaces.map(ws => (
                    <Link
                      key={ws.id}
                      to={`/workspaces/${ws.id}`}
                      onClick={onClose}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                        currentWorkspaceId === ws.id
                          ? 'bg-violet-500/15 text-violet-300'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="w-3 h-3 rounded-sm bg-gradient-to-br from-slate-600 to-slate-500 flex-shrink-0" />
                      <span className="truncate">{ws.name}</span>
                    </Link>
                  ))
                )}
                <button className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 hover:text-slate-400 transition-colors">
                  <Plus className="w-3 h-3" />
                  New Workspace
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {navGroups.map(group => (
          <div key={group.title}>
            <p className="px-2.5 text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1.5">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <motion.div
                    key={item.path}
                    whileHover={{ x: 2 }}
                    whileTap={{ x: 1 }}
                    transition={{ duration: 0.1 }}
                  >
                    <Link
                      to={item.path}
                      onClick={onClose}
                      className={`relative flex items-center justify-between px-2.5 py-2 rounded-xl transition-all text-sm ${
                        active
                          ? 'bg-violet-500/15 text-violet-300'
                          : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="sidebar-active"
                          className="absolute inset-0 rounded-xl bg-violet-500/10 border border-violet-500/20"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        />
                      )}
                      <div className="relative flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-violet-400' : ''}`} />
                        <span className="font-medium">{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="relative text-[9px] font-bold bg-slate-800 text-slate-500 border border-slate-700/60 px-1.5 py-0.5 rounded-md tracking-wide">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="px-3 py-3 border-t border-slate-800/80">
        <Link
          to="/profile"
          onClick={onClose}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-800/60 transition-colors group"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
            {avatarInitial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-300 group-hover:text-slate-50 truncate transition-colors">
              {user?.fullName || 'Your Account'}
            </p>
            <p className="text-[10px] text-slate-600 truncate">{user?.email || 'user@example.com'}</p>
          </div>
        </Link>
      </div>
    </motion.aside>
  );
}
