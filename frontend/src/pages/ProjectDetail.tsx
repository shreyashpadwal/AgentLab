/**
 * ProjectDetail — Full project management hub (real database-backed)
 * Tabs: Overview | Datasets | Documents | Activity
 */

import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderOpen, Database, FileText, Activity, ChevronRight,
  Edit2, Archive, Trash2, MoreHorizontal, Tag, Calendar,
  Clock, CheckCircle2, AlertCircle, Play, BarChart3,
  ArrowRight, Zap, Bot, Loader2,
} from 'lucide-react';
import { useProject, useDeleteProject, useUpdateProject } from '@/hooks/useProjects';
import { DatasetCenter } from './DatasetCenter';
import { DocumentCenter } from './DocumentCenter';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '@/config/api';
import toast from 'react-hot-toast';

/* ─── Types ─── */
type Tab = 'overview' | 'datasets' | 'documents' | 'activity';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  draft:     { label: 'Draft',     color: 'text-slate-400',  bg: 'bg-slate-700/50',   icon: Clock },
  active:    { label: 'Active',    color: 'text-blue-400',   bg: 'bg-blue-500/15',    icon: Play },
  running:   { label: 'Running',   color: 'text-violet-400', bg: 'bg-violet-500/15',  icon: Zap },
  completed: { label: 'Completed', color: 'text-green-400',  bg: 'bg-green-500/15',   icon: CheckCircle2 },
  archived:  { label: 'Archived',  color: 'text-slate-500',  bg: 'bg-slate-800',      icon: Archive },
  failed:    { label: 'Failed',    color: 'text-red-400',    bg: 'bg-red-500/15',     icon: AlertCircle },
};

/* ─── Stat mini card ─── */
function MiniStat({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: React.ElementType; color: string }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-xl border border-slate-700/60 bg-slate-800/40">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color} bg-current/10`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-lg font-bold text-slate-50">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

/* ─── Overview tab ─── */
function OverviewTab({ project }: { project: any }) {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      {/* Stats — real data */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="Datasets" value={project.dataset_count || 0} icon={Database} color="text-blue-400" />
        <MiniStat label="Documents" value={project.document_count || 0} icon={FileText} color="text-violet-400" />
        <MiniStat label="Agent Runs" value={project.agent_run_count || 0} icon={Bot} color="text-indigo-400" />
        <MiniStat label="Reports" value={project.report_count || 0} icon={BarChart3} color="text-green-400" />
      </div>

      {/* Description */}
      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-5">
        <h3 className="text-sm font-semibold text-slate-300 mb-2">Description</h3>
        <p className="text-sm text-slate-400 leading-relaxed">
          {project.description || 'No description provided. Click Edit to add a description.'}
        </p>
      </div>

      {/* Quick Actions */}
      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-5">
        <h3 className="text-sm font-semibold text-slate-300 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: 'Upload Dataset', desc: 'Add CSV or XLSX data', icon: Database, color: 'text-blue-400', bg: 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20', tab: 'datasets' as Tab },
            { label: 'Upload Document', desc: 'Add PDF, DOCX, or TXT', icon: FileText, color: 'text-violet-400', bg: 'bg-violet-500/10 hover:bg-violet-500/20 border-violet-500/20', tab: 'documents' as Tab },
            { label: 'Run AI Agents', desc: 'Start automated analysis', icon: Bot, color: 'text-indigo-400', bg: 'bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/20', agentNav: true },
            { label: 'View Reports', desc: 'See generated insights', icon: BarChart3, color: 'text-green-400', bg: 'bg-green-500/10 hover:bg-green-500/20 border-green-500/20', reportsNav: true },
          ].map(a => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                className={`relative flex items-center gap-3 p-4 rounded-xl border transition-all text-left ${a.bg}`}
                onClick={() => {
                  if ((a as any).tab) navigate(`/projects/${id}?tab=${(a as any).tab}`);
                  else if ((a as any).agentNav) navigate('/agents');
                  else if ((a as any).reportsNav) navigate('/reports');
                }}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-current/10 ${a.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-50">{a.label}</p>
                  <p className="text-xs text-slate-500">{a.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty activity state */}
      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-300">Recent Activity</h3>
        </div>
        {(project.agent_run_count || 0) === 0 ? (
          <div className="py-8 text-center">
            <Bot className="w-10 h-10 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-600 text-sm">No agent runs yet for this project</p>
            <button
              onClick={() => navigate('/agents')}
              className="mt-3 text-xs text-violet-400 hover:text-violet-300"
            >
              Go to Agent Monitor →
            </button>
          </div>
        ) : (
          <div className="py-6 text-center">
            <p className="text-slate-400 text-sm">
              {project.agent_run_count} agent run{project.agent_run_count !== 1 ? 's' : ''} completed
            </p>
            <button
              onClick={() => navigate('/agents')}
              className="mt-2 text-xs text-violet-400 hover:text-violet-300"
            >
              View in Agent Monitor →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Activity Tab ─── */
function ActivityTab({ projectId }: { projectId: string }) {
  const [activities, setActivities] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      apiClient.get(`/projects/${projectId}/agent-runs`, { params: { limit: 10 } }).catch(() => ({ data: { items: [] } })),
      apiClient.get(`/projects/${projectId}/activity`, { params: { limit: 20 } }).catch(() => ({ data: { items: [], total: 0 } })),
    ]).then(([runsRes, actRes]) => {
      const runs = (runsRes.data?.items || []).map((r: any) => ({
        id: r.id,
        type: 'agent_run',
        title: `Agent Run — ${r.status}`,
        description: r.objective || '',
        status: r.status,
        created_at: r.created_at || r.started_at,
      }));
      const acts = (Array.isArray(actRes.data) ? actRes.data : actRes.data?.items || []).map((a: any) => ({
        id: a.id,
        type: a.event_type || 'activity',
        title: a.title || a.event_type,
        description: a.description || '',
        created_at: a.created_at,
      }));
      // Merge and sort by date
      const all = [...runs, ...acts].sort((a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
      setActivities(all);
      setLoading(false);
    });
  }, [projectId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-6 text-center py-12">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin mx-auto" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-6">
      <h3 className="font-semibold text-slate-50 mb-4">Project Activity</h3>
      {activities.length === 0 ? (
        <div className="py-12 text-center">
          <Bot className="w-12 h-12 text-slate-700 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">
            No activity yet. Upload data and run AI agents to see activity here.
          </p>
          <Link
            to="/agents"
            className="inline-flex items-center gap-1 mt-4 text-sm text-violet-400 hover:text-violet-300"
          >
            Open Agent Monitor <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((act, i) => (
            <div
              key={act.id || i}
              className="flex items-start gap-3 p-3 rounded-xl border border-slate-700/40 bg-slate-800/20"
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                act.type === 'agent_run' ? 'bg-violet-500/15 text-violet-400'
                  : act.type === 'agent_run_completed' ? 'bg-green-500/15 text-green-400'
                  : act.type === 'agent_approval_requested' ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-slate-700/50 text-slate-400'
              }`}>
                {act.type === 'agent_run' ? <Bot className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-200">{act.title}</p>
                {act.description && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{act.description}</p>
                )}
                {act.status && (
                  <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    act.status === 'completed' ? 'bg-green-500/15 text-green-400'
                    : act.status === 'running' ? 'bg-violet-500/15 text-violet-400'
                    : act.status === 'failed' ? 'bg-red-500/15 text-red-400'
                    : act.status === 'awaiting_approval' ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-slate-700 text-slate-400'
                  }`}>
                    {act.status}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-600 flex-shrink-0 whitespace-nowrap">
                {act.created_at ? new Date(act.created_at).toLocaleString() : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


/* ─── Main component ─── */
export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: project, isLoading, error } = useProject(id);
  const deleteProject = useDeleteProject();
  const updateProject = useUpdateProject(id || '');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
        <span className="ml-3 text-slate-400">Loading project...</span>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-50 mb-2">Project not found</h2>
          <p className="text-slate-400 mb-4">This project doesn't exist or has been deleted.</p>
          <Link to="/projects" className="text-violet-400 hover:text-violet-300">← Back to Projects</Link>
        </div>
      </div>
    );
  }

  const status = STATUS_CONFIG[project.status || 'draft'] || STATUS_CONFIG['draft'];
  const StatusIcon = status.icon;

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'overview',   label: 'Overview',   icon: FolderOpen },
    { id: 'datasets',   label: 'Datasets',   icon: Database },
    { id: 'documents',  label: 'Documents',  icon: FileText },
    { id: 'activity',   label: 'Activity',   icon: Activity },
  ];

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!confirm(`Delete project "${project.name}"? This cannot be undone.`)) return;
    try {
      await deleteProject.mutateAsync(project.id);
      toast.success('Project deleted');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      navigate(-1);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete project');
    }
  };

  const handleArchive = async () => {
    setMenuOpen(false);
    try {
      await updateProject.mutateAsync({ status: 'archived' });
      toast.success('Project archived');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    } catch (err: any) {
      toast.error('Failed to archive project');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Project Header */}
      <div className="border-b border-slate-800/80 bg-slate-900/50 px-6 py-5">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
          <Link to="/workspaces" className="hover:text-slate-300 transition-colors">Workspaces</Link>
          <ChevronRight className="w-3 h-3" />
          {(project as any).workspace_id && (
            <>
              <Link to={`/workspaces/${(project as any).workspace_id}`} className="hover:text-slate-300 transition-colors">
                {(project as any).workspace_name || 'Workspace'}
              </Link>
              <ChevronRight className="w-3 h-3" />
            </>
          )}
          <span className="text-slate-400">{project.name}</span>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-500/10 border border-violet-500/20 flex items-center justify-center flex-shrink-0">
              <FolderOpen className="w-5 h-5 text-violet-400" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl font-bold text-slate-50">{project.name}</h1>
                <span className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${status.bg} ${status.color}`}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Created {project.created_at ? new Date(project.created_at).toLocaleDateString() : '—'}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Updated {project.updated_at ? new Date(project.updated_at).toLocaleDateString() : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-shrink-0 relative">
            <button
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 border border-slate-700/60 hover:bg-slate-800 transition-colors"
              onClick={() => toast('Edit coming soon', { icon: '✏️' })}
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              onClick={() => setMenuOpen(v => !v)}
              className="p-2 rounded-xl border border-slate-700/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute right-0 top-full mt-2 w-48 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl z-50 overflow-hidden p-1.5"
                  >
                    <button
                      onClick={handleArchive}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors hover:bg-slate-800 text-slate-300"
                    >
                      <Archive className="w-4 h-4" />
                      Archive Project
                    </button>
                    <button
                      onClick={handleDelete}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors hover:bg-slate-800 text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Project
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="border-b border-slate-800/80 bg-slate-900/30 px-6">
        <div className="flex gap-0">
          {tabs.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative flex items-center gap-2 px-4 py-3.5 text-sm font-medium transition-colors ${
                  active ? 'text-violet-400' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {active && (
                  <motion.div
                    layoutId="project-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-violet-500 rounded-t-full"
                    transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-6 max-w-6xl">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
          >
            {tab === 'overview'  && <OverviewTab project={project} />}
            {tab === 'datasets'  && <DatasetCenter projectId={id} />}
            {tab === 'documents' && <DocumentCenter projectId={id} />}
            {tab === 'activity'  && <ActivityTab projectId={id || ''} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default ProjectDetailPage;
