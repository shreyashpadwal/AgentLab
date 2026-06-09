"""Workspace endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.workspace import (
    WorkspaceCreate,
    WorkspaceListResponse,
    WorkspaceResponse,
    WorkspaceUpdate,
)
from app.services import workspace_service

router = APIRouter()


@router.get("/", response_model=WorkspaceListResponse)
@router.get("", response_model=WorkspaceListResponse, include_in_schema=False)
def list_workspaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceListResponse:
    """List all workspaces the current user has access to."""
    return workspace_service.get_user_workspaces(db, current_user.id)


@router.post("/", response_model=WorkspaceResponse, status_code=201)
@router.post("", response_model=WorkspaceResponse, status_code=201, include_in_schema=False)
def create_workspace(
    payload: WorkspaceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    """Create a new workspace."""
    return workspace_service.create_workspace(db, current_user.id, payload)


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    """Get workspace details."""
    return workspace_service.get_workspace(db, workspace_id, current_user.id)


@router.patch("/{workspace_id}", response_model=WorkspaceResponse)
def update_workspace(
    workspace_id: UUID,
    payload: WorkspaceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    """Update a workspace (owner only)."""
    return workspace_service.update_workspace(db, workspace_id, current_user.id, payload)


@router.delete("/{workspace_id}", status_code=204)
def delete_workspace(
    workspace_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a workspace (owner only)."""
    workspace_service.delete_workspace(db, workspace_id, current_user.id)
