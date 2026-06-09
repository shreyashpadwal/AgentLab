"""Pydantic schemas for Dataset endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


# --- Column metadata ----------------------------------------------------------

class ColumnMeta(BaseModel):
    name: str
    dtype: str
    null_count: int = 0
    unique_count: Optional[int] = None
    sample_values: list[Any] = Field(default_factory=list)


# --- Request schemas ----------------------------------------------------------

class DatasetUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=255)
    category: Optional[str] = None


# --- Response schemas ---------------------------------------------------------

class DatasetResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    original_filename: str
    file_size: int
    file_type: str
    row_count: Optional[int] = None
    column_count: Optional[int] = None
    columns_meta: Optional[list[ColumnMeta]] = None
    version: int
    is_latest: bool
    status: str
    uploaded_by: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DatasetPreviewResponse(BaseModel):
    columns: list[str]
    rows: list[dict[str, Any]]
    total_rows: int
    page: int
    page_size: int
    columns_meta: Optional[list[ColumnMeta]] = None


class DatasetListResponse(BaseModel):
    items: list[DatasetResponse]
    total: int
