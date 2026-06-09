"""Project repository - data-access layer for Project model."""

from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.project import Project


def get_by_id(db: Session, project_id: UUID) -> Optional[Project]:
    """Fetch a project by primary key."""
    return db.query(Project).filter(Project.id == project_id).first()


def get_by_workspace(db: Session, workspace_id: UUID) -> List[Project]:
    """Return all projects in a given workspace."""
    return db.query(Project).filter(Project.workspace_id == workspace_id).all()


def create(db: Session, project_data: Dict[str, Any]) -> Project:
    """Insert a new project row."""
    project = Project(**project_data)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def update(db: Session, project: Project, update_data: Dict[str, Any]) -> Project:
    """Update an existing project with a dict of changed fields."""
    for key, value in update_data.items():
        setattr(project, key, value)
    db.commit()
    db.refresh(project)
    return project


def delete(db: Session, project: Project) -> None:
    """Delete a project."""
    db.delete(project)
    db.commit()


def count_by_user(db: Session, user_id: UUID) -> int:
    """Count total projects created by a specific user."""
    count = (
        db.query(func.count(Project.id))
        .filter(Project.created_by == user_id)
        .scalar()
    )
    return count or 0


def count_by_workspace(db: Session, workspace_id: UUID) -> int:
    """Count total projects in a specific workspace."""
    count = (
        db.query(func.count(Project.id))
        .filter(Project.workspace_id == workspace_id)
        .scalar()
    )
    return count or 0


# -- Singleton class wrapper (so routers can use project_repo.method()) --------

class ProjectRepository:
    def get_by_id(self, db: Session, project_id) -> Optional[Project]:
        return get_by_id(db, project_id)

    def get_by_workspace(self, db: Session, workspace_id) -> List[Project]:
        return get_by_workspace(db, workspace_id)

    def create(self, db: Session, data: Dict[str, Any]) -> Project:
        return create(db, data)

    def update(self, db: Session, project: Project, data: Dict[str, Any]) -> Project:
        return update(db, project, data)

    def delete(self, db: Session, project: Project) -> None:
        return delete(db, project)

    def count_by_user(self, db: Session, user_id) -> int:
        return count_by_user(db, user_id)

    def count_by_workspace(self, db: Session, workspace_id) -> int:
        return count_by_workspace(db, workspace_id)


project_repo = ProjectRepository()
