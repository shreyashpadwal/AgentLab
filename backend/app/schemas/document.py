"""Pydantic schemas for Document endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


VALID_CATEGORIES = [
    "business_report",
    "research_paper",
    "company_doc",
    "requirements",
    "other",
]


class DocumentUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=255)
    category: Optional[str] = None


class DocumentResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    original_filename: str
    file_size: int
    file_type: str
    category: str
    text_preview: Optional[str] = None
    status: str
    uploaded_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DocumentListResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
