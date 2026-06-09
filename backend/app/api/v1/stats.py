"""Stats endpoint - dashboard summary for the current user with real DB counts."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.agent_run import AgentRun
from app.models.report_models import Report
from app.models.dataset import Dataset
from app.models.project import Project
from app.repositories import project_repo, workspace_repo

router = APIRouter()


class StatsResponse(BaseModel):
    """Dashboard stats - camelCase aliases so React receives correct field names."""

    total_projects: int = Field(..., alias="totalProjects")
    total_workspaces: int = Field(..., alias="totalWorkspaces")
    total_reports: int = Field(..., alias="totalReports")
    total_agent_runs: int = Field(..., alias="totalAgentRuns")
    total_datasets: int = Field(..., alias="totalDatasets")

    model_config = {"populate_by_name": True}


@router.get("/", response_model=StatsResponse, response_model_by_alias=True)
@router.get("", response_model=StatsResponse, response_model_by_alias=True, include_in_schema=False)
def get_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StatsResponse:
    """Return real summary statistics queried from PostgreSQL."""
    workspaces = workspace_repo.get_user_workspaces(db, current_user.id)
    workspace_ids = [ws.id for ws in workspaces]

    total_projects = project_repo.count_by_user(db, current_user.id)

    # Get project IDs for this user's workspaces
    if workspace_ids:
        project_ids_q = (
            db.query(Project.id)
            .filter(Project.workspace_id.in_(workspace_ids))
        )
        project_ids = [r[0] for r in project_ids_q.all()]
    else:
        project_ids = []

    # Agent run count
    total_agent_runs = 0
    if project_ids:
        total_agent_runs = (
            db.query(func.count(AgentRun.id))
            .filter(AgentRun.project_id.in_(project_ids))
            .scalar()
            or 0
        )

    # Report count
    total_reports = 0
    if project_ids:
        total_reports = (
            db.query(func.count(Report.id))
            .filter(Report.project_id.in_(project_ids))
            .scalar()
            or 0
        )

    # Dataset count
    total_datasets = 0
    if project_ids:
        total_datasets = (
            db.query(func.count(Dataset.id))
            .filter(Dataset.project_id.in_(project_ids))
            .filter(Dataset.is_deleted == False)
            .scalar()
            or 0
        )

    return StatsResponse(
        total_projects=total_projects,
        total_workspaces=len(workspaces),
        total_reports=int(total_reports),
        total_agent_runs=int(total_agent_runs),
        total_datasets=int(total_datasets),
    )
