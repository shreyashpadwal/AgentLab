"""Project endpoints - nested under workspaces for creation/listing, flat for detail."""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate
from app.services import project_service

router = APIRouter()


# -- Workspace-scoped endpoints ---------------------------

@router.get(
    "/workspaces/{workspace_id}/projects",
    response_model=List[ProjectResponse],
)
def list_workspace_projects(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ProjectResponse]:
    """List all projects in a workspace."""
    return project_service.get_workspace_projects(db, workspace_id, current_user.id)


@router.post(
    "/workspaces/{workspace_id}/projects",
    response_model=ProjectResponse,
    status_code=201,
)
def create_project(
    workspace_id: UUID,
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectResponse:
    """Create a project inside a workspace."""
    return project_service.create_project(db, workspace_id, current_user.id, payload)


# -- Flat project endpoints -------------------------------

@router.get("/projects", response_model=List[ProjectResponse])
def get_all_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ProjectResponse]:
    """Get all projects accessible to the current user (across all workspaces)."""
    from app.repositories import workspace_repo
    workspaces = workspace_repo.get_user_workspaces(db, current_user.id)
    all_projects = []
    for ws in workspaces:
        projects = project_service.get_workspace_projects(db, ws.id, current_user.id)
        all_projects.extend(projects)
    return all_projects


@router.get("/projects/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectResponse:
    """Get project details."""
    return project_service.get_project(db, project_id, current_user.id)


@router.patch("/projects/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectResponse:
    """Update a project."""
    return project_service.update_project(db, project_id, current_user.id, payload)


@router.delete("/projects/{project_id}", status_code=204)
def delete_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a project (flat route)."""
    project_service.delete_project(db, project_id, current_user.id)


@router.delete(
    "/workspaces/{workspace_id}/projects/{project_id}",
    status_code=204,
)
def delete_workspace_project(
    workspace_id: UUID,
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a project (workspace-scoped route). Returns 204 on success, 404 if not found, 403 if not owner."""
    project_service.delete_project(db, project_id, current_user.id)
