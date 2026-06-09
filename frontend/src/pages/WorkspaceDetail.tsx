/**
 * WorkspaceDetail Page — real database-backed
 * Individual workspace view with real projects from PostgreSQL
 */

import React, { useState, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  FolderOpen,
  Users,
  Calendar,
  Plus,
  Settings,
  Database,
  FileText,
  Clock,
  Loader2,
} from "lucide-react";
import { Card, CardBody, CardHeader, CardFooter, EmptyState } from "@/components/ui/cards";
import { Button } from "@/components/ui/buttons";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import { useWorkspaceProjects, useCreateProject, useDeleteProject } from "@/hooks/useProjects";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

export function WorkspaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Real data from API
  const { data: workspaces = [], isLoading: wsLoading } = useWorkspaces();
  const workspace = useMemo(() => workspaces.find((ws) => ws.id === id), [workspaces, id]);
  const { data: workspaceProjects = [], isLoading: projLoading } = useWorkspaceProjects(id);

  const createProject = useCreateProject(id || "");
  const deleteProject = useDeleteProject();

  const isLoading = wsLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    );
  }

  if (!isLoading && !workspace) {
    return (
      <div className="min-h-screen bg-slate-950 p-6 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-50 mb-2">Workspace not found</h2>
          <p className="text-slate-400 mb-4">This workspace doesn't exist or has been deleted.</p>
          <Link to="/workspaces" className="text-violet-400 hover:text-violet-300 font-medium">
            ← Back to Workspaces
          </Link>
        </div>
      </div>
    );
  }

  if (!workspace) return null;

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    workspaceProjects.forEach((p: any) => {
      const s = p.status || "draft";
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [workspaceProjects]);

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    setIsCreating(true);
    try {
      await createProject.mutateAsync({
        name: newProjectName.trim(),
        description: newProjectDesc.trim() || undefined,
      });
      toast.success("Project created!");
      setShowCreateProject(false);
      setNewProjectName("");
      setNewProjectDesc("");
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create project");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteProject = async (projectId: string, projectName: string) => {
    if (!confirm(`Delete "${projectName}"? This cannot be undone.`)) return;
    try {
      await deleteProject.mutateAsync(projectId);
      toast.success("Project deleted");
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to delete project");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-7xl mx-auto space-y-6"
      >
        {/* Back nav */}
        <motion.div variants={itemVariants}>
          <Link
            to="/workspaces"
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Workspaces
          </Link>
        </motion.div>

        {/* Workspace Header */}
        <motion.div variants={itemVariants} className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-xl font-bold text-white flex-shrink-0">
              {workspace.name.charAt(0)}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-50">{workspace.name}</h1>
              {workspace.description && (
                <p className="text-slate-400 mt-1 max-w-2xl">{workspace.description}</p>
              )}
              <div className="flex items-center gap-4 mt-3 text-sm text-slate-500">
                <span className="flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4" />
                  {projLoading ? "..." : workspaceProjects.length} projects
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  {workspace.member_count || workspace.memberCount || 1} members
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  Created {formatDate(workspace.created_at || workspace.createdAt || "")}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="gradient" size="sm" onClick={() => setShowCreateProject(true)}>
              <Plus className="w-4 h-4" />
              New Project
            </Button>
          </div>
        </motion.div>

        {/* Stats Row */}
        <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Projects", value: projLoading ? "..." : workspaceProjects.length, color: "violet" },
            { label: "Active", value: projLoading ? "..." : (statusCounts.active || statusCounts.running || 0), color: "blue" },
            { label: "Completed", value: projLoading ? "..." : (statusCounts.completed || 0), color: "green" },
            { label: "Drafts", value: projLoading ? "..." : (statusCounts.draft || 0), color: "slate" },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardBody className="text-center py-4">
                <p className="text-2xl font-bold text-slate-50">{stat.value}</p>
                <p className="text-xs text-slate-400 mt-1">{stat.label}</p>
              </CardBody>
            </Card>
          ))}
        </motion.div>

        {/* Projects Section */}
        <motion.div variants={itemVariants}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-slate-50">Projects</h2>
          </div>

          {projLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
              <span className="ml-2 text-slate-400 text-sm">Loading projects...</span>
            </div>
          ) : workspaceProjects.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="w-12 h-12 mx-auto" />}
              title="No projects yet"
              description="Create your first project in this workspace to get started"
              action={{
                label: "Create Project",
                onClick: () => setShowCreateProject(true),
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workspaceProjects.map((project: any, index: number) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.08 }}
                  whileHover={{ y: -4 }}
                  className="group relative"
                >
                  <Link to={`/projects/${project.id}`}>
                    <Card interactive hover className="h-full flex flex-col">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold text-slate-50 flex-1 min-w-0 truncate">
                            {project.name}
                          </h3>
                          <StatusBadge status={project.status || "draft"} />
                        </div>
                        <p className="text-sm text-slate-400 mt-1 line-clamp-2">
                          {project.description || "No description"}
                        </p>
                      </CardHeader>

                      <CardBody className="flex items-center gap-4 py-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Database className="w-3.5 h-3.5" />
                          {project.dataset_count || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5" />
                          {project.document_count || 0}
                        </span>
                        <span className="flex items-center gap-1 ml-auto">
                          <Clock className="w-3 h-3" />
                          {formatDate(project.updated_at || project.created_at || "")}
                        </span>
                      </CardBody>
                    </Card>
                  </Link>
                  {/* Delete button overlay */}
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      handleDeleteProject(project.id, project.name);
                    }}
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 flex items-center justify-center transition-all z-10"
                    title="Delete project"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </motion.div>
              ))}

              {/* New Project Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: workspaceProjects.length * 0.08 }}
                whileHover={{ y: -4 }}
              >
                <button
                  onClick={() => setShowCreateProject(true)}
                  className="w-full h-full min-h-[160px]"
                >
                  <Card className="h-full border-dashed border-2 border-slate-600 bg-slate-800/30 flex items-center justify-center hover:border-violet-500/40 hover:bg-violet-500/5 transition-all">
                    <CardBody className="text-center">
                      <div className="w-12 h-12 rounded-xl bg-slate-700/50 flex items-center justify-center mx-auto mb-3">
                        <Plus className="w-6 h-6 text-slate-400" />
                      </div>
                      <p className="font-medium text-slate-400">New Project</p>
                    </CardBody>
                  </Card>
                </button>
              </motion.div>
            </div>
          )}
        </motion.div>

        {/* Create Project Modal */}
        {showCreateProject && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCreateProject(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-slate-700 rounded-xl p-6 w-full max-w-md shadow-2xl"
            >
              <h3 className="text-lg font-semibold text-slate-50 mb-4">Create New Project</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="e.g. Customer Churn Analysis"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Description (optional)
                  </label>
                  <textarea
                    value={newProjectDesc}
                    onChange={(e) => setNewProjectDesc(e.target.value)}
                    placeholder="Brief description of your project..."
                    rows={3}
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40 transition-all resize-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 mt-6">
                <Button variant="ghost" onClick={() => setShowCreateProject(false)}>
                  Cancel
                </Button>
                <Button
                  variant="gradient"
                  onClick={handleCreateProject}
                  disabled={!newProjectName.trim() || isCreating}
                >
                  {isCreating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {isCreating ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ─── Helpers ─── */

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; dot: string; label: string }> = {
    active:    { bg: "bg-blue-500/10", text: "text-blue-400", dot: "bg-blue-400", label: "Active" },
    running:   { bg: "bg-blue-500/10", text: "text-blue-400", dot: "bg-blue-400", label: "Running" },
    draft:     { bg: "bg-slate-500/10", text: "text-slate-400", dot: "bg-slate-400", label: "Draft" },
    completed: { bg: "bg-green-500/10", text: "text-green-400", dot: "bg-green-400", label: "Completed" },
    failed:    { bg: "bg-red-500/10", text: "text-red-400", dot: "bg-red-400", label: "Failed" },
    archived:  { bg: "bg-amber-500/10", text: "text-amber-400", dot: "bg-amber-400", label: "Archived" },
  };
  const s = map[status] || map.draft;
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 flex-shrink-0 ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default WorkspaceDetailPage;
