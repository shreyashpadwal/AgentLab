export type ProjectStatus = "draft" | "running" | "completed" | "failed" | "active" | "archived";

export interface Project {
  id: string;
  name: string;
  description?: string;
  status?: ProjectStatus;
  workspaceId?: string;
  workspace_id?: string;
  workspaceName?: string;
  workspace_name?: string;
  datasetCount?: number;
  dataset_count?: number;
  documentCount?: number;
  document_count?: number;
  agentRunCount?: number;
  agent_run_count?: number;
  reportCount?: number;
  report_count?: number;
  createdAt?: string;
  created_at?: string;
  createdBy?: string;
  created_by?: string;
  updatedAt?: string;
  updated_at?: string;
}


export interface ProjectCreate {
  name: string;
  description?: string;
  workspaceId?: string;
}

export interface ProjectUpdate {
  name?: string;
  description?: string;
  status?: ProjectStatus;
}
