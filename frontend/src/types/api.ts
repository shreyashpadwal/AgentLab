export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  message: string;
  statusCode: number;
  errors?: Record<string, string[]>;
}

export interface ActivityItem {
  id: string;
  type: "project_created" | "dataset_uploaded" | "analysis_completed" | "report_generated" | "agent_run";
  title: string;
  description: string;
  timestamp: string;
  projectName?: string;
  workspaceName?: string;
}
