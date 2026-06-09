"""Agent Run API routes."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.repositories.agent_run_repo import agent_run_repo
from app.schemas.agent_run import (
    AgentRunCreate,
    AgentRunListResponse,
    AgentRunResponse,
    AgentLogsResponse,
    ApprovalRequest,
)
from app.services.agent_run_service import agent_run_service
from app.repositories.project_repo import project_repo

router = APIRouter()


def _require_project(db: Session, project_id: uuid.UUID) -> None:
    p = project_repo.get_by_id(db, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="Project not found")
    return p


def _require_run_for_user(db: Session, run_id: uuid.UUID, user: User):
    run = agent_run_service.get_run(db, run_id)
    if run.user_id and run.user_id != user.id:
        raise HTTPException(status_code=403, detail="Agent run does not belong to the current user")
    return run


def _detect_target_column(columns: list[str], objective: str) -> str | None:
    """Infer a target from the current objective and current dataframe columns only."""
    lowered = {c.lower(): c for c in columns}
    obj = (objective or "").lower()

    objective_aliases = [
        ("price", ("price", "saleprice", "sale_price", "median_house_value")),
        ("churn", ("churn",)),
        ("attrition", ("attrition",)),
        ("loan", ("loan_status", "loanstatus")),
        ("fraud", ("fraud", "is_fraud")),
        ("default", ("default", "defaulted")),
    ]
    for keyword, aliases in objective_aliases:
        if keyword in obj:
            for alias in aliases:
                if alias in lowered:
                    return lowered[alias]

    for col in columns:
        if col.lower() in obj:
            return col

    for col in columns:
        if col.lower() in {"target", "label", "outcome", "class", "price", "saleprice"}:
            return col

    return columns[-1] if columns else None


def _read_fresh_dataset_info(ds, objective: str) -> dict:
    """Load the dataset from storage for this run; DB metadata is not trusted."""
    import pandas as pd
    from app.services.storage_service import get_abs_path

    abs_path = get_abs_path(ds.file_path)
    if not abs_path.exists():
        raise RuntimeError(f"Dataset file not found on disk: {ds.original_filename}")

    if ds.file_type == "csv" or Path(ds.original_filename).suffix.lower() == ".csv":
        df = pd.read_csv(abs_path, low_memory=False)
    elif ds.file_type in {"xlsx", "xls"}:
        df = pd.read_excel(abs_path)
    else:
        raise RuntimeError(f"Unsupported dataset type for execution: {ds.file_type}")

    row_count, column_count = df.shape
    columns = [str(c) for c in df.columns]
    target_column = _detect_target_column(columns, objective)
    columns_meta = [
        {
            "name": str(col),
            "dtype": str(df[col].dtype),
            "null_count": int(df[col].isna().sum()),
            "unique_count": int(df[col].nunique(dropna=True)),
            "sample_values": [str(v) for v in df[col].dropna().head(3).tolist()],
        }
        for col in df.columns
    ]

    return {
        "count": 1,
        "dataset_id": str(ds.id),
        "project_id": str(ds.project_id),
        "file_path": ds.file_path,
        "name": ds.name,
        "dataset_name": ds.original_filename,
        "original_filename": ds.original_filename,
        "file_type": ds.file_type,
        "row_count": int(row_count),
        "column_count": int(column_count),
        "columns": columns,
        "columns_meta": columns_meta,
        "hint_target": target_column,
    }


# -- Create & start run --------------------------------------------------------

@router.post(
    "/projects/{project_id}/agent-runs",
    response_model=AgentRunResponse,
    status_code=201,
    summary="Start a new agent run for a project",
)
def create_agent_run(
    project_id: uuid.UUID,
    body: AgentRunCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _require_project(db, project_id)

    # Create run record
    run = agent_run_service.create_run(
        db=db,
        project_id=project_id,
        user_id=current_user.id,
        objective=body.objective,
    )

    # -- Load the current project's latest ready dataset from storage. -----
    from app.models.dataset import Dataset as DatasetModel
    from app.models.document import Document as DocumentModel

    ds = db.query(DatasetModel).filter(
        DatasetModel.project_id == project_id,
        DatasetModel.is_deleted == False,
        DatasetModel.status == "ready",
        DatasetModel.is_latest == True,
    ).order_by(DatasetModel.created_at.desc()).first()

    documents = db.query(DocumentModel).filter(
        DocumentModel.project_id == project_id,
        DocumentModel.is_deleted == False,
    ).all()

    if not ds:
        agent_run_service.fail_run(db, run.id, "No ready dataset found for this project.")
        raise HTTPException(status_code=400, detail="No ready dataset found for this project.")

    try:
        dataset_info = _read_fresh_dataset_info(ds, body.objective)
        print(
            "[AgentRun] Fresh dataset loaded: "
            f"{dataset_info['dataset_name']} ({dataset_info['row_count']} rows, "
            f"{dataset_info['column_count']} cols) target={dataset_info.get('hint_target')}"
        )
    except Exception as exc:
        agent_run_service.fail_run(db, run.id, str(exc))
        raise HTTPException(status_code=400, detail=f"Dataset loading failed: {exc}")

    if documents:
        document_info = {
            "count": len(documents),
            "documents": [
                {
                    "id": str(d.id),
                    "project_id": str(d.project_id),
                    "name": d.name,
                    "file_path": d.file_path,
                    "file_type": d.file_type,
                }
                for d in documents
            ],
        }
        print(f"[AgentRun] {len(documents)} documents loaded")
    else:
        document_info = {"count": 0}
        print("[AgentRun] No documents found for project")

    project_info = {
        "name": project.name,
        "description": project.description,
        "status": project.status,
    }

    # Run in background with its own DB session (request session closes after response)
    background_tasks.add_task(
        agent_run_service.execute_run_background,
        run_id=run.id,
        dataset_info=dataset_info,
        document_info=document_info,
        project_info=project_info,
    )

    return AgentRunResponse.model_validate(run)



# -- List runs -----------------------------------------------------------------

@router.get(
    "/projects/{project_id}/agent-runs",
    response_model=AgentRunListResponse,
    summary="List agent runs for a project",
)
def list_agent_runs(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_project(db, project_id)
    items, total = agent_run_service.list_runs(db, project_id, skip=skip, limit=limit)
    return AgentRunListResponse(
        items=[AgentRunResponse.model_validate(r) for r in items],
        total=total,
    )


# -- Get run detail ------------------------------------------------------------

@router.get(
    "/agent-runs/{run_id}",
    response_model=AgentRunResponse,
    summary="Get a single agent run with steps",
)
def get_agent_run(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = _require_run_for_user(db, run_id, current_user)
    _require_run_for_user(db, run_id, current_user)
    steps = agent_run_repo.get_steps(db, run_id)
    run.steps = steps
    return AgentRunResponse.model_validate(run)


# -- Steps ---------------------------------------------------------------------

@router.get(
    "/agent-runs/{run_id}/steps",
    summary="Get all steps for an agent run",
)
def get_agent_run_steps(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    steps = agent_run_repo.get_steps(db, run_id)
    from app.schemas.agent_run import AgentStepResponse
    return [AgentStepResponse.model_validate(s) for s in steps]


# -- Approve -------------------------------------------------------------------

@router.post(
    "/agent-runs/{run_id}/approve",
    response_model=AgentRunResponse,
    summary="Approve run and trigger report generation",
)
def approve_run(
    run_id: uuid.UUID,
    body: ApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.decision != "approve":
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Use /reject for rejections")
    _require_run_for_user(db, run_id, current_user)
    run = agent_run_service.approve_run(
        db=db, run_id=run_id, user_id=current_user.id, feedback=body.feedback
    )
    return AgentRunResponse.model_validate(run)


@router.post(
    "/agent-runs/{run_id}/reject",
    response_model=AgentRunResponse,
    summary="Reject run outputs",
)
def reject_run(
    run_id: uuid.UUID,
    body: ApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_run_for_user(db, run_id, current_user)
    run = agent_run_service.reject_run(
        db=db, run_id=run_id, user_id=current_user.id, feedback=body.feedback
    )
    return AgentRunResponse.model_validate(run)


# -- Cancel --------------------------------------------------------------------

@router.post(
    "/agent-runs/{run_id}/cancel",
    response_model=AgentRunResponse,
    summary="Cancel a running agent run",
)
def cancel_run(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_run_for_user(db, run_id, current_user)
    run = agent_run_service.cancel_run(db=db, run_id=run_id)
    return AgentRunResponse.model_validate(run)


# -- Logs ----------------------------------------------------------------------

@router.get(
    "/agent-runs/{run_id}/logs",
    response_model=AgentLogsResponse,
    summary="Get event logs for an agent run",
)
def get_run_logs(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = _require_run_for_user(db, run_id, current_user)
    final_output = run.final_output or {}
    return AgentLogsResponse(
        run_id=run_id,
        events=final_output.get("events", []),
        errors=final_output.get("errors", []),
    )


# -- Debug ---------------------------------------------------------------------

@router.get(
    "/agent-runs/{run_id}/debug",
    summary="Return the full final_output JSON for a run (debugging)",
)
def get_run_debug(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns the raw ``final_output`` blob stored on the AgentRun record.
    Useful for inspecting exactly what every agent produced without any
    schema transformation.  The ``/logs`` endpoint shows only events/errors;
    this endpoint shows the complete payload.
    """
    from fastapi import HTTPException
    run = _require_run_for_user(db, run_id, current_user)
    return {
        "run_id": str(run_id),
        "status": run.status,
        "final_output": run.final_output or {},
    }


# -- Global agent-runs list (for ResearchDashboard / ReviewerDashboard) --------

@router.get(
    "/agent-runs",
    summary="List all agent runs for the current user (across all projects)",
)
def list_all_agent_runs(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status: str | None = Query(None, description="Filter by status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns all agent runs for the current user. Empty for new users."""
    from app.models.agent_run import AgentRun
    q = db.query(AgentRun).filter(AgentRun.user_id == current_user.id)
    if status:
        q = q.filter(AgentRun.status == status)
    total = q.count()
    runs = q.order_by(AgentRun.created_at.desc()).offset(skip).limit(limit).all()
    return {
        "items": [AgentRunResponse.model_validate(r).model_dump() for r in runs],
        "total": total,
        "skip": skip,
        "limit": limit,
    }
