/**
 * Projects Page — All Projects
 * Filterable, searchable project grid across all workspaces.
 * Uses real API data via useAllProjects and useWorkspaces hooks.
 */

import React, { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FolderOpen,
  Search,
  Grid3X3,
  List,
  Plus,
  Filter,
  ChevronRight,
  Clock,
  Database,
  FileText,
  Loader2,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { Card, CardBody, CardHeader, CardFooter, EmptyState } from "@/components/ui/cards";
import { Button } from "@/components/ui/buttons";
import { useAllProjects, useDeleteProject } from "@/hooks/useProjects";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import toast from "react-hot-toast";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const statusOptions: { label: string; value: string }[] = [
  { label: "All Statuses", value: "all" },
  { label: "Active", value: "active" },
  { label: "Draft", value: "draft" },
  { label: "Completed", value: "completed" },
  { label: "Archived", value: "archived" },
];

export function ProjectsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [workspaceFilter, setWorkspaceFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Real API data
  const { data: projects = [], isLoading, isError } = useAllProjects();
  const { data: workspaces = [] } = useWorkspaces();
  const { mutate: deleteProject, isPending: isDeleting } = useDeleteProject();

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.description || "").toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesWorkspace =
        workspaceFilter === "all" || p.workspaceId === workspaceFilter;
      return matchesSearch && matchesStatus && matchesWorkspace;
    });
  }, [projects, search, statusFilter, workspaceFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: projects.length };
    projects.forEach((p) => {
      const s = p.status || "draft";
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [projects]);

  const handleDelete = (
    e: React.MouseEvent,
    workspaceId: string,
    projectId: string,
    projectName: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete project "${projectName}"? This cannot be undone.`)) return;

    deleteProject(
      projectId,
      {
        onSuccess: () => toast.success(`Project "${projectName}" deleted`),
        onError: () => toast.error("Failed to delete project"),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          <p className="text-slate-400 text-sm">Loading projects…</p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AlertCircle className="w-10 h-10 text-red-400" />
          <p className="text-slate-300 font-medium">Failed to load projects</p>
          <p className="text-slate-500 text-sm">Check your connection and try again</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-7xl mx-auto space-y-6"
      >
        {/* Header */}
        <motion.div variants={itemVariants} className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-50">Projects</h1>
            <p className="text-slate-400 mt-1">
              {projects.length} project{projects.length !== 1 ? "s" : ""} across{" "}
              {workspaces.length} workspace{workspaces.length !== 1 ? "s" : ""}
            </p>
          </div>
          <Button
            variant="gradient"
            onClick={() => navigate("/workspaces")}
          >
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        </motion.div>

        {/* Filters Bar */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col sm:flex-row items-start sm:items-center gap-3"
        >
          {/* Search */}
          <div className="relative flex-1 w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500/40 transition-all text-sm"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg text-slate-300 text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} {statusCounts[opt.value] ? `(${statusCounts[opt.value]})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Workspace Filter */}
          <select
            value={workspaceFilter}
            onChange={(e) => setWorkspaceFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg text-slate-300 text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          >
            <option value="all">All Workspaces</option>
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>

          {/* View Toggle */}
          <div className="flex items-center border border-slate-700 rounded-lg overflow-hidden ml-auto">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 transition-colors ${
                viewMode === "grid"
                  ? "bg-slate-700 text-slate-50"
                  : "text-slate-400 hover:text-slate-50"
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 transition-colors ${
                viewMode === "list"
                  ? "bg-slate-700 text-slate-50"
                  : "text-slate-400 hover:text-slate-50"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </motion.div>

        {/* Empty state for new users */}
        {projects.length === 0 ? (
          <motion.div variants={itemVariants}>
            <EmptyState
              icon={<FolderOpen className="w-12 h-12 mx-auto" />}
              title="No projects yet"
              description="Create a workspace and start your first project to get going"
            />
          </motion.div>
        ) : filteredProjects.length === 0 ? (
          <motion.div variants={itemVariants}>
            <EmptyState
              icon={<Search className="w-12 h-12 mx-auto" />}
              title="No projects found"
              description="Try adjusting your filters or search query"
            />
          </motion.div>
        ) : viewMode === "grid" ? (
          <motion.div
            variants={containerVariants}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredProjects.map((project) => (
              <motion.div
                key={project.id}
                variants={itemVariants}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
              >
                <Link to={`/projects/${project.id}`}>
                  <Card interactive hover className="h-full flex flex-col">
                    <CardHeader className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-50 mb-1 truncate">
                          {project.name}
                        </h3>
                        <p className="text-sm text-slate-400 line-clamp-2">
                          {project.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                        <StatusBadge status={project.status || "draft"} />
                        {project.workspaceId && (
                          <button
                            onClick={(e) =>
                              handleDelete(
                                e,
                                project.workspaceId!,
                                project.id,
                                project.name
                              )
                            }
                            disabled={isDeleting}
                            className="p-1.5 rounded-md text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                            title="Delete project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </CardHeader>

                    <CardBody className="flex items-center gap-4 py-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Database className="w-3.5 h-3.5" />
                        {project.datasetCount || 0} datasets
                      </span>
                      <span className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {project.documentCount || 0} docs
                      </span>
                    </CardBody>

                    <CardFooter className="mt-auto flex items-center justify-between text-xs">
                      <span className="text-violet-400">{project.workspaceName}</span>
                      <span className="text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(project.updatedAt || project.createdAt || "")}
                      </span>
                    </CardFooter>
                  </Card>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        ) : (
          /* List view */
          <motion.div variants={containerVariants} className="space-y-2">
            {filteredProjects.map((project) => (
              <motion.div key={project.id} variants={itemVariants}>
                <Link to={`/projects/${project.id}`}>
                  <Card
                    interactive
                    hover
                    className="flex items-center gap-4 px-5 py-4"
                  >
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500/20 to-indigo-500/20 border border-violet-500/15 flex items-center justify-center flex-shrink-0">
                      <FolderOpen className="w-5 h-5 text-violet-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-slate-50 truncate">
                        {project.name}
                      </h3>
                      <p className="text-sm text-slate-500 truncate">
                        {project.workspaceName} · {project.datasetCount || 0} datasets · {project.documentCount || 0} docs
                      </p>
                    </div>
                    <StatusBadge status={project.status || "draft"} />
                    <span className="text-xs text-slate-500 hidden sm:block">
                      {formatDate(project.updatedAt || project.createdAt || "")}
                    </span>
                    {project.workspaceId && (
                      <button
                        onClick={(e) =>
                          handleDelete(
                            e,
                            project.workspaceId!,
                            project.id,
                            project.name
                          )
                        }
                        disabled={isDeleting}
                        className="p-1.5 rounded-md text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </Card>
                </Link>
              </motion.div>
            ))}
          </motion.div>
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
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default ProjectsPage;
