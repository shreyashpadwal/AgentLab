"""Pydantic schemas for AgentRun endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


# --- Request schemas ----------------------------------------------------------

class AgentRunCreate(BaseModel):
    objective: str = Field(..., min_length=5, max_length=2000,
                           description="Natural-language goal for the agent team")


class ApprovalRequest(BaseModel):
    decision: str = Field(..., pattern="^(approve|reject)$")
    feedback: Optional[str] = Field(None, max_length=1000)


# --- Response schemas ---------------------------------------------------------

class AgentStepResponse(BaseModel):
    id: uuid.UUID
    run_id: uuid.UUID
    agent_name: str
    status: str
    step_index: int
    input_data: Optional[dict[str, Any]] = None
    output_data: Optional[dict[str, Any]] = None
    feedback: Optional[str] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    duration_ms: Optional[int] = None

    model_config = {"from_attributes": True}



class AgentRunResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    objective: str
    status: str
    current_agent: Optional[str] = None
    retry_count: int
    execution_plan: Optional[dict[str, Any]] = None
    final_output: Optional[dict[str, Any]] = None
    error_message: Optional[str] = None
    approved_at: Optional[datetime] = None
    approval_feedback: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    steps: list[AgentStepResponse] = []

    model_config = {"from_attributes": True}


class AgentRunListResponse(BaseModel):
    items: list[AgentRunResponse]
    total: int


class AgentLogsResponse(BaseModel):
    run_id: uuid.UUID
    events: list[dict[str, Any]]
    errors: list[str]
