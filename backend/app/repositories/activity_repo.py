"""Activity repository."""

import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.models.activity import ProjectActivity


class ActivityRepository:

    def create(
        self,
        db: Session,
        project_id: uuid.UUID,
        event_type: str,
        title: str,
        description: Optional[str] = None,
        user_id: Optional[uuid.UUID] = None,
        meta: Optional[dict] = None,
    ) -> ProjectActivity:
        activity = ProjectActivity(
            project_id=project_id,
            user_id=user_id,
            event_type=event_type,
            title=title,
            description=description,
            meta=meta,
        )
        db.add(activity)
        db.commit()
        db.refresh(activity)
        return activity

    def get_by_project(
        self,
        db: Session,
        project_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> tuple[list[ProjectActivity], int]:
        q = db.query(ProjectActivity).filter(ProjectActivity.project_id == project_id)
        total = q.count()
        items = q.order_by(ProjectActivity.created_at.desc()).offset(skip).limit(limit).all()
        return items, total


activity_repo = ActivityRepository()
