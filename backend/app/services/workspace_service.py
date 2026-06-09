"""Workspace service - business logic for workspace CRUD."""

import re
from typing import List
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenException, NotFoundException
from app.repositories import workspace_repo, project_repo
from app.schemas.workspace import (
    WorkspaceCreate,
    WorkspaceListResponse,
    WorkspaceResponse,
    WorkspaceUpdate,
)


def _slugify(name: str) -> str:
    """Convert a workspace name into a URL-safe slug."""
    slug = name.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-")
    return slug


def _unique_slug(db: Session, base_slug: str) -> str:
    """Append an incrementing suffix if the slug already exists."""
    slug = base_slug
    counter = 1
    while workspace_repo.get_by_slug(db, slug) is not None:
        slug = f"{base_slug}-{counter}"
        counter += 1
    return slug


def _to_response(db: Session, ws) -> WorkspaceResponse:
    """Convert a Workspace ORM object to a WorkspaceResponse schema."""
    return WorkspaceResponse(
        id=ws.id,
        name=ws.name,
        slug=ws.slug,
        description=ws.description,
        owner_id=ws.owner_id,
        project_count=project_repo.count_by_workspace(db, ws.id),
        member_count=workspace_repo.get_member_count(db, ws.id) + 1,  # +1 for owner
        created_at=ws.created_at,
        updated_at=ws.updated_at,
    )


def create_workspace(
    db: Session, user_id: UUID, payload: WorkspaceCreate
) -> WorkspaceResponse:
    """Create a workspace and add the creator as owner-member."""
    slug = _unique_slug(db, _slugify(payload.name))
    ws = workspace_repo.create(
        db,
        {
            "name": payload.name,
            "slug": slug,
            "description": payload.description,
            "owner_id": user_id,
        },
    )
    # Also add the owner as a member with 'owner' role
    workspace_repo.add_member(db, ws.id, user_id, role="owner")
    return _to_response(db, ws)


def get_user_workspaces(db: Session, user_id: UUID) -> WorkspaceListResponse:
    """Return all workspaces accessible to the user."""
    workspaces = workspace_repo.get_user_workspaces(db, user_id)
    items = [_to_response(db, ws) for ws in workspaces]
    return WorkspaceListResponse(workspaces=items, total=len(items))


def get_workspace(db: Session, workspace_id: UUID, user_id: UUID) -> WorkspaceResponse:
    """Get a single workspace with access check."""
    ws = workspace_repo.get_by_id(db, workspace_id)
    if not ws:
        raise NotFoundException("Workspace not found.")
    _check_access(db, ws, user_id)
    return _to_response(db, ws)


def update_workspace(
    db: Session, workspace_id: UUID, user_id: UUID, payload: WorkspaceUpdate
) -> WorkspaceResponse:
    """Update workspace fields (owner only)."""
    ws = workspace_repo.get_by_id(db, workspace_id)
    if not ws:
        raise NotFoundException("Workspace not found.")
    if ws.owner_id != user_id:
        raise ForbiddenException("Only the workspace owner can update it.")

    update_data = payload.model_dump(exclude_unset=True)

    # If name changed, regenerate slug
    if "name" in update_data:
        new_slug = _unique_slug(db, _slugify(update_data["name"]))
        update_data["slug"] = new_slug

    ws = workspace_repo.update(db, ws, update_data)
    return _to_response(db, ws)


def delete_workspace(db: Session, workspace_id: UUID, user_id: UUID) -> None:
    """Delete a workspace (owner only)."""
    ws = workspace_repo.get_by_id(db, workspace_id)
    if not ws:
        raise NotFoundException("Workspace not found.")
    if ws.owner_id != user_id:
        raise ForbiddenException("Only the workspace owner can delete it.")
    workspace_repo.delete(db, ws)


def _check_access(db: Session, ws, user_id: UUID) -> None:
    """Raise ForbiddenException if user has no access to the workspace."""
    if ws.owner_id == user_id:
        return
    # Check membership
    member_workspaces = workspace_repo.get_user_workspaces(db, user_id)
    ws_ids = {w.id for w in member_workspaces}
    if ws.id not in ws_ids:
        raise ForbiddenException("You do not have access to this workspace.")
