"""Pydantic schemas for the Memory System (Module 7)."""

from __future__ import annotations
import uuid
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


# -- Memory CRUD ----------------------------------------------------------------

class MemoryCreate(BaseModel):
    project_id: Optional[uuid.UUID] = None
    memory_type: str = Field("long_term", pattern="^(short_term|episodic|long_term|user_preference)$")
    category: str = Field(..., description="dataset_knowledge|model_knowledge|research_knowledge|business_insight|user_preference|agent_learning|cross_project")
    title: str = Field(..., min_length=3, max_length=300)
    content: str = Field(..., min_length=5)
    importance: float = Field(0.5, ge=0.0, le=1.0)
    confidence: float = Field(0.8, ge=0.0, le=1.0)
    source_agent: Optional[str] = None
    source_type: Optional[str] = None
    tags: Optional[list[str]] = None
    structured_data: Optional[dict[str, Any]] = None


class MemoryResponse(BaseModel):
    id: uuid.UUID
    project_id: Optional[uuid.UUID] = None
    memory_type: str
    category: str
    title: str
    content: str
    content_summary: Optional[str] = None
    importance: float
    confidence: float
    access_count: int
    last_accessed_at: Optional[datetime] = None
    source_agent: Optional[str] = None
    source_type: Optional[str] = None
    tags: Optional[list[str]] = None
    structured_data: Optional[dict[str, Any]] = None
    is_verified: bool
    is_deprecated: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MemoryUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    importance: Optional[float] = None
    confidence: Optional[float] = None
    is_verified: Optional[bool] = None
    is_deprecated: Optional[bool] = None
    tags: Optional[list[str]] = None


# -- Search ---------------------------------------------------------------------

class MemorySearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000)
    top_k: int = Field(5, ge=1, le=20)
    memory_type: Optional[str] = None
    category: Optional[str] = None
    project_id: Optional[uuid.UUID] = None
    min_importance: float = Field(0.0, ge=0.0, le=1.0)


class MemorySearchResult(BaseModel):
    memory: MemoryResponse
    similarity_score: float
    relevance_rank: int


# -- Learning Event -------------------------------------------------------------

class LearningEvent(BaseModel):
    id: uuid.UUID
    timestamp: datetime
    event_type: str   # memory_created | memory_accessed | insight_learned | model_improved
    agent_name: Optional[str] = None
    project_id: Optional[uuid.UUID] = None
    description: str
    impact: str        # low | medium | high
    memory_id: Optional[uuid.UUID] = None


# -- Stats ----------------------------------------------------------------------

class MemoryStatsResponse(BaseModel):
    total_memories: int
    by_type: dict[str, int]
    by_category: dict[str, int]
    avg_importance: float
    avg_confidence: float
    total_accesses: int
    verified_count: int
    learning_events_30d: int
    knowledge_growth_pct: float   # vs last 30 days
