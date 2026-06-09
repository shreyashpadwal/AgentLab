import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "@/config/api";
import type { Workspace, WorkspaceCreate, WorkspaceUpdate } from "@/types/workspace";

interface WorkspaceListResponse {
  workspaces: Workspace[];
  total?: number;
}

// ──────────────────────────────────────────────────
// Workspace Hooks
// ──────────────────────────────────────────────────

export const useWorkspaces = () => {
  return useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const response = await apiClient.get<WorkspaceListResponse>("/workspaces");
      return response.data.workspaces;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};

export const useWorkspace = (id: string | undefined) => {
  return useQuery({
    queryKey: ["workspace", id],
    queryFn: async () => {
      if (!id) throw new Error("Workspace ID is required");
      const response = await apiClient.get<Workspace>(`/workspaces/${id}`);
      return response.data;
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateWorkspace = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: WorkspaceCreate) => {
      const response = await apiClient.post<Workspace>("/workspaces", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
};

export const useUpdateWorkspace = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: WorkspaceUpdate) => {
      const response = await apiClient.patch<Workspace>(`/workspaces/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      queryClient.invalidateQueries({ queryKey: ["workspace", id] });
    },
  });
};

export const useDeleteWorkspace = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/workspaces/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
};
