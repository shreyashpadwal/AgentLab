"""Project service - business logic for project CRUD."""

from typing import List
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenException, NotFoundException
from app.models.dataset import Dataset
from app.models.document import Document
from app.models.agent_run import AgentRun
from app.models.report_models import Report
from app.repositories import project_repo, workspace_repo
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate


def _build_project_response(db: Session, project) -> ProjectResponse:
    """Build ProjectResponse with computed counts from DB."""
    dataset_count = db.query(func.count(Dataset.id)).filter(
        Dataset.project_id == project.id, Dataset.is_deleted == False
    ).scalar() or 0
    document_count = db.query(func.count(Document.id)).filter(
        Document.project_id == project.id
    ).scalar() or 0
    agent_run_count = db.query(func.count(AgentRun.id)).filter(
        AgentRun.project_id == project.id
    ).scalar() or 0
    report_count = db.query(func.count(Report.id)).filter(
        Report.project_id == project.id
    ).scalar() or 0
    resp = ProjectResponse.model_validate(project)
    resp.dataset_count = dataset_count
    resp.document_count = document_count
    resp.agent_run_count = agent_run_count
    resp.report_count = report_count
    return resp


def _check_workspace_access(db: Session, workspace_id: UUID, user_id: UUID) -> None:
    """Ensure the user has access to the workspace."""
    ws = workspace_repo.get_by_id(db, workspace_id)
    if not ws:
        raise NotFoundException("Workspace not found.")
    # Simple check: owner or member
    if ws.owner_id == user_id:
        return
    user_ws = workspace_repo.get_user_workspaces(db, user_id)
    ws_ids = {w.id for w in user_ws}
    if workspace_id not in ws_ids:
        raise ForbiddenException("You do not have access to this workspace.")


def create_project(
    db: Session, workspace_id: UUID, user_id: UUID, payload: ProjectCreate
) -> ProjectResponse:
    """Create a new project inside a workspace."""
    _check_workspace_access(db, workspace_id, user_id)
    project = project_repo.create(
        db,
        {
            "workspace_id": workspace_id,
            "name": payload.name,
            "description": payload.description,
            "created_by": user_id,
        },
    )
    return _build_project_response(db, project)


def get_workspace_projects(
    db: Session, workspace_id: UUID, user_id: UUID
) -> List[ProjectResponse]:
    """List all projects in a workspace."""
    _check_workspace_access(db, workspace_id, user_id)
    projects = project_repo.get_by_workspace(db, workspace_id)
    return [_build_project_response(db, p) for p in projects]


def get_project(db: Session, project_id: UUID, user_id: UUID) -> ProjectResponse:
    """Get a single project by ID with access check."""
    project = project_repo.get_by_id(db, project_id)
    if not project:
        raise NotFoundException("Project not found.")
    _check_workspace_access(db, project.workspace_id, user_id)
    return _build_project_response(db, project)


def update_project(
    db: Session, project_id: UUID, user_id: UUID, payload: ProjectUpdate
) -> ProjectResponse:
    """Update a project."""
    project = project_repo.get_by_id(db, project_id)
    if not project:
        raise NotFoundException("Project not found.")
    _check_workspace_access(db, project.workspace_id, user_id)

    update_data = payload.model_dump(exclude_unset=True)
    project = project_repo.update(db, project, update_data)
    return _build_project_response(db, project)


def delete_project(db: Session, project_id: UUID, user_id: UUID) -> None:
    """Delete a project."""
    project = project_repo.get_by_id(db, project_id)
    if not project:
        raise NotFoundException("Project not found.")
    _check_workspace_access(db, project.workspace_id, user_id)
    project_repo.delete(db, project)
