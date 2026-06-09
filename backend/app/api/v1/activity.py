"""Activity API routes."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.activity import ActivityListResponse
from app.repositories.activity_repo import activity_repo

router = APIRouter()


@router.get(
    "/projects/{project_id}/activity",
    response_model=ActivityListResponse,
    summary="Get project activity timeline",
)
def get_project_activity(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = activity_repo.get_by_project(db, project_id, skip=skip, limit=limit)
    return ActivityListResponse(items=items, total=total)
