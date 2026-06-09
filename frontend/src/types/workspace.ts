export interface Workspace {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  projectCount?: number;
  project_count?: number;
  memberCount?: number;
  member_count?: number;
  ownerId?: string;
  owner_id?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

export interface WorkspaceCreate {
  name: string;
  description?: string;
}

export interface WorkspaceUpdate {
  name?: string;
  description?: string;
}
