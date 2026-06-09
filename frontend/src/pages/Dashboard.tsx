/**
 * Dashboard - Mission Control Center
 * Premium dashboard showing real stats, recent projects, and workspace overview.
 * All data comes from real API hooks — no mock data.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Zap,
  TrendingUp,
  FolderOpen,
  FileText,
  Rocket,
  Activity,
  ArrowRight,
  Plus,
  Upload,
  Settings,
  Clock,
  Database,
  Loader2,
} from 'lucide-react';
import { useGetCurrentUser } from '../hooks/useAuth';
import { useStats } from '../hooks/useStats';
import { useWorkspaces } from '../hooks/useWorkspaces';
import { useAllProjects } from '../hooks/useProjects';
import { Button } from '@/components/ui/buttons';
import {
  Card,
  CardBody,
  CardHeader,
  CardFooter,
  StatCard,
  EmptyState,
} from '@/components/ui/cards';


const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' },
  },
};

function formatDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function ProjectStatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; dot: string; label: string }> = {
    active:    { bg: 'bg-blue-500/10', text: 'text-blue-400', dot: 'bg-blue-400', label: 'Active' },
    running:   { bg: 'bg-violet-500/10', text: 'text-violet-400', dot: 'bg-violet-400', label: 'Running' },
    draft:     { bg: 'bg-slate-500/10', text: 'text-slate-400', dot: 'bg-slate-400', label: 'Draft' },
    completed: { bg: 'bg-green-500/10', text: 'text-green-400', dot: 'bg-green-400', label: 'Completed' },
    failed:    { bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400', label: 'Failed' },
    archived:  { bg: 'bg-amber-500/10', text: 'text-amber-400', dot: 'bg-amber-400', label: 'Archived' },
  };
  const s = map[status] || map.draft;
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1 ${s.bg} ${s.text}`}>
      <span className={`w-1 h-1 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

const Dashboard: React.FC = () => {
  const { data: currentUser } = useGetCurrentUser();
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: workspaces } = useWorkspaces();
  const { data: projects = [], isLoading: projectsLoading } = useAllProjects();

  // Show the 4 most recently updated projects
  const recentProjects = projects
    .slice()
    .sort((a, b) => {
      const aDate = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bDate = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return bDate - aDate;
    })
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-7xl mx-auto space-y-8"
      >
        {/* Hero Section */}
        <motion.div variants={itemVariants} className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-slate-50">
                Welcome back, {currentUser?.fullName?.split(' ')[0] || 'there'}! 👋
              </h1>
              <p className="text-slate-400 mt-1">Here's your data science command center</p>
            </div>
          </div>
        </motion.div>

        {/* Statistics Grid */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={<FolderOpen className="w-6 h-6 text-blue-400" />}
            label="Total Projects"
            value={statsLoading ? '…' : stats?.totalProjects ?? 0}
            color="blue"
          />
          <StatCard
            icon={<Rocket className="w-6 h-6 text-purple-400" />}
            label="Active Workspaces"
            value={statsLoading ? '…' : stats?.totalWorkspaces ?? 0}
            color="purple"
          />
          <StatCard
            icon={<FileText className="w-6 h-6 text-green-400" />}
            label="Reports Generated"
            value={statsLoading ? '…' : stats?.totalReports ?? 0}
            color="green"
          />
          <StatCard
            icon={<Activity className="w-6 h-6 text-amber-400" />}
            label="Agent Runs"
            value={statsLoading ? '…' : stats?.totalAgentRuns ?? 0}
            color="amber"
          />
        </motion.div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content - Left */}
          <div className="lg:col-span-2 space-y-8">
            {/* Recent Projects */}
            <motion.div variants={itemVariants}>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-50">Recent Projects</h2>
                  <p className="text-slate-400 text-sm mt-1">Your latest work across all workspaces</p>
                </div>
                <Link to="/projects" className="text-blue-400 hover:text-blue-300 font-medium text-sm flex items-center gap-1">
                  View all <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {projectsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
                </div>
              ) : recentProjects.length === 0 ? (
                <EmptyState
                  icon={<FolderOpen className="w-12 h-12 mx-auto" />}
                  title="No projects yet"
                  description="Create a workspace to get started with your first project"
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {recentProjects.map((project) => (
                    <motion.div
                      key={project.id}
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Link to={`/projects/${project.id}`}>
                        <Card interactive hover className="h-full">
                          <CardHeader className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-slate-50 truncate">
                                {project.name}
                              </h3>
                              <p className="text-xs text-slate-400 mt-0.5 truncate">
                                {project.workspaceName}
                              </p>
                            </div>
                            <ProjectStatusBadge status={project.status || 'draft'} />
                          </CardHeader>
                          <CardBody className="py-2">
                            <p className="text-sm text-slate-400 line-clamp-2">
                              {project.description || 'No description'}
                            </p>
                          </CardBody>
                          <CardFooter className="flex items-center justify-between text-xs text-slate-500">
                            <div className="flex items-center gap-3">
                              <span className="flex items-center gap-1">
                                <Database className="w-3 h-3" />
                                {project.datasetCount || 0}
                              </span>
                              <span className="flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {project.documentCount || 0}
                              </span>
                            </div>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(project.updatedAt || project.createdAt || '')}
                            </span>
                          </CardFooter>
                        </Card>
                      </Link>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>

            {/* Activity Timeline */}
            <motion.div variants={itemVariants}>
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-bold text-slate-50">Agent Activity</h2>
                <Link to="/agents" className="text-xs text-violet-400 hover:text-violet-300 font-medium flex items-center gap-1">
                  View monitor <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <Card>
                <CardBody>
                  {(stats?.totalAgentRuns ?? 0) === 0 ? (
                    <div className="py-8 text-center">
                      <Database className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                      <p className="text-slate-500 text-sm font-medium">No agent runs yet</p>
                      <p className="text-slate-600 text-xs mt-1">
                        Upload a dataset and run the AI agent team to see live activity here
                      </p>
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <Activity className="w-10 h-10 text-violet-400 mx-auto mb-3" />
                      <p className="text-slate-300 text-sm font-medium">
                        {stats?.totalAgentRuns} agent run{(stats?.totalAgentRuns ?? 0) !== 1 ? 's' : ''} completed
                      </p>
                      <Link to="/agents" className="text-violet-400 text-xs mt-2 inline-flex items-center gap-1 hover:text-violet-300">
                        View full history <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </CardBody>
              </Card>
            </motion.div>
          </div>


          {/* Sidebar - Right */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <motion.div variants={itemVariants}>
              <h3 className="text-lg font-bold text-slate-50 mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <Link to="/workspaces" className="block">
                  <Button variant="primary" size="md" fullWidth>
                    <Plus className="w-4 h-4" />
                    New Project
                  </Button>
                </Link>
                <Button variant="secondary" size="md" fullWidth>
                  <Upload className="w-4 h-4" />
                  Upload Dataset
                </Button>
                <Link to="/agents" className="block">
                  <Button variant="ghost" size="md" fullWidth>
                    <Settings className="w-4 h-4" />
                    Agent Monitor
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Workspaces Overview */}
            <motion.div variants={itemVariants}>
              <h3 className="text-lg font-bold text-slate-50 mb-4">Your Workspaces</h3>
              {workspaces && workspaces.length > 0 ? (
                <div className="space-y-2">
                  {workspaces.slice(0, 5).map((workspace) => (
                    <Link
                      key={workspace.id}
                      to={`/workspaces/${workspace.id}`}
                      className="block"
                    >
                      <Card hover interactive className="p-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-slate-50 truncate">
                              {workspace.name}
                            </h4>
                            <p className="text-xs text-slate-400 mt-1">
                              {workspace.project_count || workspace.projectCount || 0} projects
                            </p>
                          </div>
                          <div className="flex-shrink-0 w-8 h-8 rounded bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                            {workspace.name.charAt(0).toUpperCase()}
                          </div>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<FolderOpen className="w-12 h-12 mx-auto" />}
                  title="No workspaces yet"
                  description="Create your first workspace to get started"
                />
              )}
            </motion.div>

            {/* Quick Tips */}
            <motion.div variants={itemVariants}>
              <Card className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 border-blue-500/20">
                <CardBody>
                  <h4 className="font-semibold text-slate-50 mb-2 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-blue-400" />
                    Pro Tip
                  </h4>
                  <p className="text-sm text-slate-300">
                    Use keyboard shortcuts to speed up your workflow. Press <kbd className="px-2 py-1 bg-slate-800 rounded text-xs font-mono">Cmd+K</kbd> to search.
                  </p>
                </CardBody>
              </Card>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Dashboard;
