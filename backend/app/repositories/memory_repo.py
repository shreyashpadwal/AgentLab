"""Memory repository - DB CRUD for Memory system."""

from __future__ import annotations
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.memory_models import Memory, MemoryReference, MemorySummary


class MemoryRepository:

    def create(self, db: Session, **kwargs) -> Memory:
        obj = Memory(**kwargs)
        db.add(obj); db.commit(); db.refresh(obj)
        return obj

    def get(self, db: Session, memory_id: uuid.UUID) -> Optional[Memory]:
        return db.query(Memory).filter(Memory.id == memory_id).first()

    def list_project(
        self, db: Session, project_id: uuid.UUID,
        memory_type: Optional[str] = None,
        category: Optional[str] = None,
        skip: int = 0, limit: int = 50,
    ) -> tuple[list[Memory], int]:
        q = db.query(Memory).filter(
            Memory.is_deprecated == False,
            (Memory.project_id == project_id) | (Memory.project_id == None),
        )
        if memory_type:
            q = q.filter(Memory.memory_type == memory_type)
        if category:
            q = q.filter(Memory.category == category)
        total = q.count()
        items = q.order_by(Memory.importance.desc(), Memory.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def list_global(
        self, db: Session,
        memory_type: Optional[str] = None,
        category: Optional[str] = None,
        skip: int = 0, limit: int = 50,
    ) -> tuple[list[Memory], int]:
        q = db.query(Memory).filter(Memory.is_deprecated == False)
        if memory_type:
            q = q.filter(Memory.memory_type == memory_type)
        if category:
            q = q.filter(Memory.category == category)
        total = q.count()
        items = q.order_by(Memory.importance.desc(), Memory.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def update(self, db: Session, obj: Memory, **kwargs) -> Memory:
        for k, v in kwargs.items():
            setattr(obj, k, v)
        db.commit(); db.refresh(obj)
        return obj

    def delete(self, db: Session, obj: Memory) -> None:
        db.delete(obj); db.commit()

    def get_stats(self, db: Session) -> dict:
        q = db.query(Memory).filter(Memory.is_deprecated == False)
        total = q.count()
        by_type = {r[0]: r[1] for r in db.query(Memory.memory_type, func.count()).group_by(Memory.memory_type).all()}
        by_cat  = {r[0]: r[1] for r in db.query(Memory.category, func.count()).group_by(Memory.category).all()}
        avg_imp = db.query(func.avg(Memory.importance)).scalar() or 0.0
        avg_conf= db.query(func.avg(Memory.confidence)).scalar() or 0.0
        total_acc = db.query(func.sum(Memory.access_count)).scalar() or 0
        verified  = q.filter(Memory.is_verified == True).count()
        # 30-day learning events
        cutoff = datetime.now(timezone.utc) - timedelta(days=30)
        recent = q.filter(Memory.created_at >= cutoff).count()
        # last 60 days for growth %
        cutoff2 = datetime.now(timezone.utc) - timedelta(days=60)
        older = q.filter(Memory.created_at < cutoff, Memory.created_at >= cutoff2).count()
        growth = ((recent - older) / max(older, 1)) * 100 if older else 100.0
        return {
            "total_memories": total,
            "by_type": by_type,
            "by_category": by_cat,
            "avg_importance": round(float(avg_imp), 3),
            "avg_confidence": round(float(avg_conf), 3),
            "total_accesses": int(total_acc),
            "verified_count": verified,
            "learning_events_30d": recent,
            "knowledge_growth_pct": round(growth, 1),
        }

    def add_reference(
        self, db: Session, memory_id: uuid.UUID,
        agent_run_id: uuid.UUID, agent_name: str,
        reference_type: str, relevance_score: Optional[float] = None,
    ) -> MemoryReference:
        ref = MemoryReference(
            memory_id=memory_id,
            agent_run_id=agent_run_id,
            agent_name=agent_name,
            reference_type=reference_type,
            relevance_score=relevance_score,
            created_at=datetime.now(timezone.utc),
        )
        db.add(ref); db.commit()
        return ref


memory_repo = MemoryRepository()
