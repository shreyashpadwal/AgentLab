import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Project } from "@/types/project";

interface ProjectStore {
  currentProjectId: string | null;
  recentProjects: Project[];
  setCurrentProject: (id: string) => void;
  clearCurrentProject: () => void;
  setRecentProjects: (projects: Project[]) => void;
}

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set) => ({
      currentProjectId: null,
      recentProjects: [],

      setCurrentProject: (id: string) => {
        set({ currentProjectId: id });
      },

      clearCurrentProject: () => {
        set({ currentProjectId: null });
      },

      setRecentProjects: (projects: Project[]) => {
        set({ recentProjects: projects.slice(0, 5) }); // Keep only 5 recent
      },
    }),
    {
      name: "project-storage",
      partialize: (state) => ({
        currentProjectId: state.currentProjectId,
        recentProjects: state.recentProjects,
      }),
    }
  )
);
