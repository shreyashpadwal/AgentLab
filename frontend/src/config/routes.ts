export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  DASHBOARD: "/dashboard",
  WORKSPACES: "/workspaces",
  WORKSPACE_DETAIL: "/workspaces/:id",
  PROJECTS: "/projects",
  PROJECT_DETAIL: "/projects/:id",
  PROFILE: "/profile",
  SETTINGS: "/settings",
} as const;

export function workspaceRoute(id: string): string {
  return `/workspaces/${id}`;
}

export function projectRoute(id: string): string {
  return `/projects/${id}`;
}
