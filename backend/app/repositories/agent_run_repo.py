"""Agent Run repository - database access layer."""

from __future__ import annotations
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.models.agent_run import AgentRun, AgentStep


class AgentRunRepository:

    # -- AgentRun -------------------------------------------------------------

    def create_run(self, db: Session, **kwargs) -> AgentRun:
        run = AgentRun(**kwargs)
        db.add(run)
        db.commit()
        db.refresh(run)
        return run

    def get_run(self, db: Session, run_id: uuid.UUID) -> Optional[AgentRun]:
        return db.query(AgentRun).filter(AgentRun.id == run_id).first()

    def update_run(self, db: Session, run: AgentRun, **kwargs) -> AgentRun:
        for k, v in kwargs.items():
            setattr(run, k, v)
        db.commit()
        db.refresh(run)
        return run

    def list_runs(
        self, db: Session, project_id: uuid.UUID, skip: int = 0, limit: int = 20
    ) -> tuple[list[AgentRun], int]:
        q = db.query(AgentRun).filter(AgentRun.project_id == project_id)
        total = q.count()
        items = q.order_by(AgentRun.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    # -- AgentStep ------------------------------------------------------------

    def create_step(self, db: Session, **kwargs) -> AgentStep:
        step = AgentStep(**kwargs)
        db.add(step)
        db.commit()
        db.refresh(step)
        return step

    def get_steps(self, db: Session, run_id: uuid.UUID) -> list[AgentStep]:
        return (
            db.query(AgentStep)
            .filter(AgentStep.run_id == run_id)
            .order_by(AgentStep.step_index)
            .all()
        )

    def update_step(self, db: Session, step: AgentStep, **kwargs) -> AgentStep:
        for k, v in kwargs.items():
            setattr(step, k, v)
        db.commit()
        db.refresh(step)
        return step


agent_run_repo = AgentRunRepository()
