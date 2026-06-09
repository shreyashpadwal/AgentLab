"""Project-related Pydantic schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, field_validator


VALID_STATUSES = {"draft", "running", "completed", "failed"}


class ProjectCreate(BaseModel):
    """Body for creating a project."""

    name: str
    description: Optional[str] = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Project name is required.")
        return v.strip()


class ProjectUpdate(BaseModel):
    """Body for updating a project."""

    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None

    @field_validator("status")
    @classmethod
    def status_must_be_valid(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in VALID_STATUSES:
            raise ValueError(
                f"Status must be one of: {', '.join(sorted(VALID_STATUSES))}"
            )
        return v


class ProjectResponse(BaseModel):
    """Project representation returned to clients."""

    id: UUID
    workspace_id: UUID
    name: str
    description: Optional[str] = None
    status: str
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    # Asset counts computed from DB relationships
    dataset_count: int = 0
    document_count: int = 0
    agent_run_count: int = 0
    report_count: int = 0

    model_config = {"from_attributes": True}
