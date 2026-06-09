"""Dataset API routes."""

import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.dataset import DatasetResponse, DatasetListResponse, DatasetPreviewResponse
from app.services.dataset_service import dataset_service
from app.repositories.project_repo import project_repo

router = APIRouter()


def _get_project_or_404(db: Session, project_id: uuid.UUID, user_id: uuid.UUID):
    project = project_repo.get_by_id(db, project_id)
    if not project:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post(
    "/projects/{project_id}/datasets",
    response_model=DatasetResponse,
    status_code=201,
    summary="Upload a dataset to a project",
)
async def upload_dataset(
    project_id: uuid.UUID,
    file: UploadFile = File(..., description="CSV or XLSX file"),
    name: Optional[str] = Form(None, description="Optional display name"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_project_or_404(db, project_id, current_user.id)
    return dataset_service.upload(
        db=db,
        project_id=project_id,
        workspace_id=project.workspace_id,
        user_id=current_user.id,
        file=file,
        name=name,
    )


@router.get(
    "/projects/{project_id}/datasets",
    response_model=DatasetListResponse,
    summary="List datasets for a project",
)
def list_datasets(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_project_or_404(db, project_id, current_user.id)
    return dataset_service.list_datasets(db=db, project_id=project_id, skip=skip, limit=limit)


@router.get(
    "/datasets/{dataset_id}",
    response_model=DatasetResponse,
    summary="Get dataset details",
)
def get_dataset(
    dataset_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return dataset_service.get_dataset(db=db, dataset_id=dataset_id)


@router.get(
    "/datasets/{dataset_id}/preview",
    response_model=DatasetPreviewResponse,
    summary="Paginated dataset preview",
)
def get_dataset_preview(
    dataset_id: uuid.UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(100, ge=10, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return dataset_service.get_preview(db=db, dataset_id=dataset_id, page=page, page_size=page_size)


@router.delete(
    "/datasets/{dataset_id}",
    status_code=204,
    summary="Soft-delete a dataset",
)
def delete_dataset(
    dataset_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset_service.delete_dataset(db=db, dataset_id=dataset_id, user_id=current_user.id)
