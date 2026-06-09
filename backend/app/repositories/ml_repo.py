"""ML repository - DB access for DatasetAnalysis, ModelRun, ModelArtifact."""

from __future__ import annotations
import uuid
from typing import Optional
from sqlalchemy.orm import Session
from app.models.ml_models import DatasetAnalysis, ModelRun, ModelArtifact


class MLRepository:

    # -- DatasetAnalysis -------------------------------------------------------

    def create_analysis(self, db: Session, **kwargs) -> DatasetAnalysis:
        obj = DatasetAnalysis(**kwargs)
        db.add(obj); db.commit(); db.refresh(obj)
        return obj

    def get_analysis(self, db: Session, analysis_id: uuid.UUID) -> Optional[DatasetAnalysis]:
        return db.query(DatasetAnalysis).filter(DatasetAnalysis.id == analysis_id).first()

    def get_analysis_by_dataset(self, db: Session, dataset_id: uuid.UUID) -> Optional[DatasetAnalysis]:
        return (db.query(DatasetAnalysis)
                .filter(DatasetAnalysis.dataset_id == dataset_id)
                .order_by(DatasetAnalysis.created_at.desc())
                .first())

    def update_analysis(self, db: Session, obj: DatasetAnalysis, **kwargs) -> DatasetAnalysis:
        for k, v in kwargs.items():
            setattr(obj, k, v)
        db.commit(); db.refresh(obj)
        return obj

    # -- ModelRun --------------------------------------------------------------

    def create_model_run(self, db: Session, **kwargs) -> ModelRun:
        obj = ModelRun(**kwargs)
        db.add(obj); db.commit(); db.refresh(obj)
        return obj

    def get_model_run(self, db: Session, run_id: uuid.UUID) -> Optional[ModelRun]:
        return db.query(ModelRun).filter(ModelRun.id == run_id).first()

    def update_model_run(self, db: Session, obj: ModelRun, **kwargs) -> ModelRun:
        for k, v in kwargs.items():
            setattr(obj, k, v)
        db.commit(); db.refresh(obj)
        return obj

    def list_model_runs(self, db: Session, project_id: uuid.UUID, skip: int = 0, limit: int = 20):
        q = db.query(ModelRun).filter(ModelRun.project_id == project_id)
        total = q.count()
        items = q.order_by(ModelRun.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    # -- ModelArtifact ---------------------------------------------------------

    def create_artifact(self, db: Session, **kwargs) -> ModelArtifact:
        obj = ModelArtifact(**kwargs)
        db.add(obj); db.commit(); db.refresh(obj)
        return obj


ml_repo = MLRepository()
