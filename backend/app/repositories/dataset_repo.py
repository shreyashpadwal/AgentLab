"""Dataset repository - thin database access layer."""

import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.models.dataset import Dataset


class DatasetRepository:

    def get_by_id(self, db: Session, dataset_id: uuid.UUID) -> Optional[Dataset]:
        return (
            db.query(Dataset)
            .filter(Dataset.id == dataset_id, Dataset.is_deleted == False)
            .first()
        )

    def get_by_project(
        self,
        db: Session,
        project_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
        latest_only: bool = True,
    ) -> tuple[list[Dataset], int]:
        q = db.query(Dataset).filter(
            Dataset.project_id == project_id,
            Dataset.is_deleted == False,
        )
        if latest_only:
            q = q.filter(Dataset.is_latest == True)
        total = q.count()
        items = q.order_by(Dataset.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def create(self, db: Session, **kwargs) -> Dataset:
        dataset = Dataset(**kwargs)
        db.add(dataset)
        db.commit()
        db.refresh(dataset)
        return dataset

    def update(self, db: Session, dataset: Dataset, **kwargs) -> Dataset:
        for k, v in kwargs.items():
            setattr(dataset, k, v)
        db.commit()
        db.refresh(dataset)
        return dataset

    def soft_delete(self, db: Session, dataset: Dataset) -> None:
        dataset.is_deleted = True
        db.commit()

    def count_by_project(self, db: Session, project_id: uuid.UUID) -> int:
        return (
            db.query(Dataset)
            .filter(Dataset.project_id == project_id, Dataset.is_deleted == False, Dataset.is_latest == True)
            .count()
        )


dataset_repo = DatasetRepository()
