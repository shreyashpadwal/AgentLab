"""Workspace-related Pydantic schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, field_validator


class WorkspaceCreate(BaseModel):
    """Body for creating a workspace."""

    name: str
    description: Optional[str] = None

    @field_validator("name")
    @classmethod
    def name_must_not_be_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Workspace name is required.")
        return v.strip()


class WorkspaceUpdate(BaseModel):
    """Body for updating a workspace."""

    name: Optional[str] = None
    description: Optional[str] = None


class WorkspaceResponse(BaseModel):
    """Workspace representation returned to clients."""

    id: UUID
    name: str
    slug: str
    description: Optional[str] = None
    owner_id: UUID
    project_count: int = 0
    member_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WorkspaceListResponse(BaseModel):
    """Paginated list of workspaces."""

    workspaces: List[WorkspaceResponse]
    total: int
