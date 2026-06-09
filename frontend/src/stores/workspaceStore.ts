import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Workspace } from "@/types/workspace";

interface WorkspaceStore {
  currentWorkspaceId: string | null;
  recentWorkspaces: Workspace[];
  setCurrentWorkspace: (id: string) => void;
  clearCurrentWorkspace: () => void;
  setRecentWorkspaces: (workspaces: Workspace[]) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set) => ({
      currentWorkspaceId: null,
      recentWorkspaces: [],

      setCurrentWorkspace: (id: string) => {
        set({ currentWorkspaceId: id });
      },

      clearCurrentWorkspace: () => {
        set({ currentWorkspaceId: null });
      },

      setRecentWorkspaces: (workspaces: Workspace[]) => {
        set({ recentWorkspaces: workspaces });
      },
    }),
    {
      name: "workspace-storage",
      partialize: (state) => ({
        currentWorkspaceId: state.currentWorkspaceId,
        recentWorkspaces: state.recentWorkspaces,
      }),
    }
  )
);
