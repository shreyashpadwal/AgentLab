import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/config/api";
import type { Project, ProjectCreate, ProjectUpdate } from "@/types/project";

// ──────────────────────────────────────────────────
// Project Hooks
// ──────────────────────────────────────────────────

export const useWorkspaceProjects = (workspaceId: string | undefined) => {
  return useQuery({
    queryKey: ["projects", { workspaceId }],
    queryFn: async () => {
      if (!workspaceId) throw new Error("Workspace ID is required");
      const response = await apiClient.get<Project[]>(
        `/workspaces/${workspaceId}/projects`
      );
      return response.data;
    },
    enabled: !!workspaceId,
    staleTime: 2 * 60 * 1000,
  });
};

/**
 * Fetch all projects across all workspaces via /api/v1/projects
 * Falls back to returning [] if the endpoint is not available.
 */
export const useAllProjects = () => {
  return useQuery({
    queryKey: ["projects", "all"],
    queryFn: async () => {
      const response = await apiClient.get<Project[]>("/projects");
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
  });
};

export const useProject = (projectId: string | undefined) => {
  return useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      if (!projectId) throw new Error("Project ID is required");
      const response = await apiClient.get<Project>(`/projects/${projectId}`);
      return response.data;
    },
    enabled: !!projectId,
    staleTime: 0,               // Always refetch on mount
    refetchInterval: 10_000,    // Poll every 10s so counts update after uploads/runs
    refetchIntervalInBackground: false,
  });
};


export const useCreateProject = (workspaceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: ProjectCreate) => {
      const response = await apiClient.post<Project>(
        `/workspaces/${workspaceId}/projects`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["projects", { workspaceId }],
      });
      queryClient.invalidateQueries({ queryKey: ["projects", "all"] });
    },
  });
};

export const useUpdateProject = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: ProjectUpdate) => {
      const response = await apiClient.patch<Project>(`/projects/${projectId}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects", "all"] });
    },
  });
};

/**
 * Delete project — uses flat DELETE /projects/{id} route so no workspaceId needed.
 */
export const useDeleteProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      await apiClient.delete(`/projects/${projectId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });
};
