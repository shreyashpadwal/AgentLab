"""
Memory API Routes - Module 7.

All data comes from PostgreSQL. Empty state for new users (no simulated data).

GET  /memories                        -> list all memories (paginated, filterable)
GET  /memories/{id}                   -> get single memory
POST /memories                        -> manually create memory
PATCH /memories/{id}                  -> update memory
DELETE /memories/{id}                 -> deprecate memory
POST /memories/search                 -> semantic search
GET  /projects/{id}/memories          -> project memories
GET  /memories/stats                  -> global memory statistics
GET  /learning-history                -> recent learning events from agent runs
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.repositories.memory_repo import memory_repo
from app.schemas.memory import (
    MemoryCreate, MemoryResponse, MemoryUpdate,
    MemorySearchRequest, MemoryStatsResponse,
)
from app.services.memory_service import create_memory, retrieve_memories

router = APIRouter()


def _mem_to_response(m) -> MemoryResponse:
    return MemoryResponse.model_validate(m)


# -- List / Stats --------------------------------------------------------------

@router.get("/memories", summary="List all memories")
def list_memories(
    memory_type: str = Query(None),
    category:    str = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real memories from DB. Empty list for new users."""
    items, total = memory_repo.list_global(db, memory_type=memory_type, category=category, skip=skip, limit=limit)
    return {
        "items": [_mem_to_response(m).model_dump() for m in items],
        "total": total,
        "simulated": False,
    }


@router.get("/memories/stats", response_model=MemoryStatsResponse, summary="Memory statistics")
def get_memory_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stats = memory_repo.get_stats(db)
    return MemoryStatsResponse(**stats)


@router.get("/memories/{memory_id}", summary="Get a single memory")
def get_memory(
    memory_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mem = memory_repo.get(db, memory_id)
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found")
    return _mem_to_response(mem)


@router.post("/memories", response_model=MemoryResponse, status_code=201, summary="Create memory")
def create_memory_endpoint(
    body: MemoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mem = create_memory(
        db,
        title=body.title,
        content=body.content,
        memory_type=body.memory_type,
        category=body.category,
        project_id=body.project_id,
        user_id=current_user.id,
        importance=body.importance,
        confidence=body.confidence,
        source_agent=body.source_agent,
        source_type=body.source_type or "manual",
        tags=body.tags,
        structured_data=body.structured_data,
    )
    return _mem_to_response(mem)


@router.patch("/memories/{memory_id}", response_model=MemoryResponse, summary="Update memory")
def update_memory(
    memory_id: uuid.UUID,
    body: MemoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mem = memory_repo.get(db, memory_id)
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found")
    update_data = body.model_dump(exclude_none=True)
    return _mem_to_response(memory_repo.update(db, mem, **update_data))


@router.delete("/memories/{memory_id}", status_code=204, summary="Deprecate a memory")
def delete_memory(
    memory_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mem = memory_repo.get(db, memory_id)
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found")
    memory_repo.update(db, mem, is_deprecated=True)


# -- Search --------------------------------------------------------------------

@router.post("/memories/search", summary="Semantic memory search")
def search_memories(
    body: MemorySearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    results = retrieve_memories(
        db,
        query=body.query,
        top_k=body.top_k,
        project_id=body.project_id,
        memory_type=body.memory_type,
        category=body.category,
        min_importance=body.min_importance,
    )
    return {
        "query": body.query,
        "results": [
            {
                "memory": _mem_to_response(r["memory"]).model_dump(),
                "similarity_score": r["similarity_score"],
                "relevance_rank": r["relevance_rank"],
            }
            for r in results
        ],
        "total": len(results),
    }


# -- Project memories ----------------------------------------------------------

@router.get("/projects/{project_id}/memories", summary="Project memories")
def get_project_memories(
    project_id: uuid.UUID,
    memory_type: str = Query(None),
    category:    str = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = memory_repo.list_project(db, project_id, memory_type, category, skip, limit)
    return {
        "items": [_mem_to_response(m).model_dump() for m in items],
        "total": total,
    }


# -- Learning history ----------------------------------------------------------

@router.get("/learning-history", summary="Recent learning events from agent runs")
def get_learning_history(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real learning events from memories created by agents. Empty for new users."""
    from app.models.memory_models import Memory
    memories = (
        db.query(Memory)
        .filter(Memory.source_agent.isnot(None))
        .order_by(Memory.created_at.desc())
        .limit(limit)
        .all()
    )
    events = []
    for m in memories:
        events.append({
            "id": str(m.id),
            "timestamp": m.created_at.isoformat() if m.created_at else None,
            "event_type": "memory_created",
            "agent_name": m.source_agent,
            "description": m.title,
            "impact": "high" if m.importance and m.importance >= 0.8 else "medium",
        })
    return {"events": events, "total": len(events)}
