import { useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api";

export interface DashboardStats {
  totalProjects: number;
  totalWorkspaces: number;
  totalReports: number;
  totalAgentRuns: number;
  totalDatasets: number;
}

export const useStats = () => {
  return useQuery({
    queryKey: ["stats"],
    queryFn: async () => {
      const response = await apiClient.get<DashboardStats>("/stats");
      return response.data;
    },
    staleTime: 30 * 1000, // refresh every 30 seconds so counts update after runs
    refetchInterval: 60 * 1000,
  });
};
