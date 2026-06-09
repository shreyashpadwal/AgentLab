"""
Dataset Analysis and ML Training API routes.

Endpoints:
  POST /datasets/{id}/analyze           -> trigger EDA + profiling
  GET  /datasets/{id}/analysis          -> fetch latest analysis
  POST /projects/{id}/train             -> trigger model training
  GET  /projects/{id}/models            -> list model runs
  GET  /models/{id}                     -> get model run detail
  GET  /models/{id}/metrics             -> metrics only
  GET  /models/{id}/insights            -> business insights
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.repositories.dataset_repo import dataset_repo
from app.repositories.project_repo import project_repo
from app.repositories.ml_repo import ml_repo
from app.schemas.ml import (
    AnalysisRequest, DatasetAnalysisResponse,
    TrainRequest, ModelRunResponse, ModelRunListResponse,
)
from app.services.profiling_service import profile_dataset
from app.services.ml_service import train_models

router = APIRouter()


def _now():
    return datetime.now(timezone.utc)


# -- Background task helpers ---------------------------------------------------

def _run_analysis_bg(db: Session, analysis_id: uuid.UUID, file_path: str, hint_target: str | None):
    from app.database import SessionLocal
    with SessionLocal() as bg_db:
        obj = ml_repo.get_analysis(bg_db, analysis_id)
        if not obj:
            return
        try:
            result = profile_dataset(file_path, hint_target)
            ml_repo.update_analysis(bg_db, obj, **result)
        except Exception as exc:
            ml_repo.update_analysis(bg_db, obj, status="failed", error_message=str(exc))


def _run_training_bg(db: Session, run_id: uuid.UUID, file_path: str,
                     target_column: str, task_type: str, objective: str | None, models: list | None):
    from app.database import SessionLocal
    with SessionLocal() as bg_db:
        obj = ml_repo.get_model_run(bg_db, run_id)
        if not obj:
            return
        try:
            ml_repo.update_model_run(bg_db, obj, status="running", started_at=_now())
            result = train_models(file_path, target_column, task_type, objective, models)
            status = result.pop("status", "completed")
            ml_repo.update_model_run(bg_db, obj, status=status, completed_at=_now(), **result)
        except Exception as exc:
            ml_repo.update_model_run(bg_db, obj, status="failed",
                                     error_message=str(exc), completed_at=_now())


# -- Dataset Analysis ----------------------------------------------------------

@router.post(
    "/datasets/{dataset_id}/analyze",
    response_model=DatasetAnalysisResponse,
    status_code=202,
    summary="Trigger full EDA + profiling for a dataset",
)
def analyze_dataset(
    dataset_id: uuid.UUID,
    body: AnalysisRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = dataset_repo.get_by_id(db, dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    # Check for existing completed analysis
    existing = ml_repo.get_analysis_by_dataset(db, dataset_id)
    if existing and existing.status == "completed":
        return DatasetAnalysisResponse.model_validate(existing)

    obj = ml_repo.create_analysis(
        db,
        dataset_id=dataset_id,
        project_id=dataset.project_id,
        status="pending",
    )

    file_path = getattr(dataset, "file_path", "") or ""
    background_tasks.add_task(
        _run_analysis_bg, db, obj.id, file_path, body.target_column
    )

    return DatasetAnalysisResponse.model_validate(obj)


@router.get(
    "/datasets/{dataset_id}/analysis",
    response_model=DatasetAnalysisResponse,
    summary="Get the latest analysis for a dataset",
)
def get_dataset_analysis(
    dataset_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obj = ml_repo.get_analysis_by_dataset(db, dataset_id)
    if not obj:
        raise HTTPException(status_code=404, detail="No analysis found. Trigger POST /datasets/{id}/analyze first.")
    return DatasetAnalysisResponse.model_validate(obj)


# -- Model Training ------------------------------------------------------------

@router.post(
    "/projects/{project_id}/train",
    response_model=ModelRunResponse,
    status_code=202,
    summary="Start model training for a project dataset",
)
def train_project_models(
    project_id: uuid.UUID,
    body: TrainRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = project_repo.get_by_id(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    dataset_id = uuid.UUID(body.dataset_id) if body.dataset_id else None
    dataset = dataset_repo.get_by_id(db, dataset_id) if dataset_id else None
    file_path = getattr(dataset, "file_path", "") or "" if dataset else ""

    run = ml_repo.create_model_run(
        db,
        project_id=project_id,
        dataset_id=dataset_id,
        user_id=current_user.id,
        target_column=body.target_column,
        task_type=body.task_type or "auto",
        objective=body.objective,
        status="pending",
    )

    background_tasks.add_task(
        _run_training_bg, db, run.id, file_path,
        body.target_column, body.task_type or "auto", body.objective, body.models
    )

    return ModelRunResponse.model_validate(run)


@router.get(
    "/projects/{project_id}/models",
    response_model=ModelRunListResponse,
    summary="List model runs for a project",
)
def list_model_runs(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = ml_repo.list_model_runs(db, project_id, skip=skip, limit=limit)
    return ModelRunListResponse(
        items=[ModelRunResponse.model_validate(r) for r in items],
        total=total,
    )


@router.get(
    "/models/{run_id}",
    response_model=ModelRunResponse,
    summary="Get a model run by ID",
)
def get_model_run(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obj = ml_repo.get_model_run(db, run_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Model run not found")
    return ModelRunResponse.model_validate(obj)


@router.get("/models/{run_id}/metrics", summary="Get model metrics")
def get_model_metrics(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obj = ml_repo.get_model_run(db, run_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Model run not found")
    return {
        "run_id": run_id,
        "best_model": obj.best_model_name,
        "best_metrics": obj.best_model_metrics,
        "leaderboard": obj.leaderboard,
    }


@router.get("/models/{run_id}/insights", summary="Get business insights")
def get_model_insights(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obj = ml_repo.get_model_run(db, run_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Model run not found")
    return {
        "run_id": run_id,
        "feature_importance": obj.feature_importance,
        "business_insights": obj.business_insights,
        "target_column": obj.target_column,
        "task_type": obj.task_type,
    }
