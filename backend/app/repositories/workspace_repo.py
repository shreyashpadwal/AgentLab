"""Workspace repository - data-access layer for Workspace and WorkspaceMember."""

from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.workspace import Workspace, WorkspaceMember


def get_by_id(db: Session, workspace_id: UUID) -> Optional[Workspace]:
    """Fetch a workspace by primary key."""
    return db.query(Workspace).filter(Workspace.id == workspace_id).first()


def get_by_slug(db: Session, slug: str) -> Optional[Workspace]:
    """Fetch a workspace by its unique slug."""
    return db.query(Workspace).filter(Workspace.slug == slug).first()


def get_user_workspaces(db: Session, user_id: UUID) -> List[Workspace]:
    """Return all workspaces owned by or where the user is a member."""
    owned = db.query(Workspace).filter(Workspace.owner_id == user_id)
    member_ws_ids = (
        db.query(WorkspaceMember.workspace_id)
        .filter(WorkspaceMember.user_id == user_id)
        .subquery()
    )
    member = db.query(Workspace).filter(Workspace.id.in_(member_ws_ids))
    return owned.union(member).all()


def create(db: Session, workspace_data: Dict[str, Any]) -> Workspace:
    """Insert a new workspace row."""
    workspace = Workspace(**workspace_data)
    db.add(workspace)
    db.commit()
    db.refresh(workspace)
    return workspace


def update(db: Session, workspace: Workspace, update_data: Dict[str, Any]) -> Workspace:
    """Update an existing workspace with a dict of changed fields."""
    for key, value in update_data.items():
        setattr(workspace, key, value)
    db.commit()
    db.refresh(workspace)
    return workspace


def delete(db: Session, workspace: Workspace) -> None:
    """Delete a workspace."""
    db.delete(workspace)
    db.commit()


def add_member(
    db: Session, workspace_id: UUID, user_id: UUID, role: str = "editor"
) -> WorkspaceMember:
    """Add a user as a member of a workspace."""
    member = WorkspaceMember(
        workspace_id=workspace_id,
        user_id=user_id,
        role=role,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


def get_member_count(db: Session, workspace_id: UUID) -> int:
    """Count members in a workspace (excluding owner counted separately)."""
    count = (
        db.query(func.count(WorkspaceMember.id))
        .filter(WorkspaceMember.workspace_id == workspace_id)
        .scalar()
    )
    return count or 0


# -- Singleton class wrapper (mirrors project_repo pattern) ---------------------

class WorkspaceRepository:
    def get_by_id(self, db: Session, workspace_id: UUID):
        return get_by_id(db, workspace_id)

    def get_by_slug(self, db: Session, slug: str):
        return get_by_slug(db, slug)

    def get_user_workspaces(self, db: Session, user_id: UUID):
        return get_user_workspaces(db, user_id)

    def create(self, db: Session, workspace_data: dict):
        return create(db, workspace_data)

    def update(self, db: Session, workspace, update_data: dict):
        return update(db, workspace, update_data)

    def delete(self, db: Session, workspace):
        return delete(db, workspace)

    def add_member(self, db: Session, workspace_id: UUID, user_id: UUID, role: str = "editor"):
        return add_member(db, workspace_id, user_id, role)

    def get_member_count(self, db: Session, workspace_id: UUID) -> int:
        return get_member_count(db, workspace_id)


workspace_repo = WorkspaceRepository()
