"""
Dataset Service - upload, metadata extraction, preview, versioning.

Metadata extraction uses pandas for CSV/XLSX parsing.
Falls back gracefully if pandas is unavailable.
"""

from __future__ import annotations

import io
import uuid
from pathlib import Path
from typing import Any, Optional

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.models.dataset import Dataset
from app.models.workspace import Workspace
from app.repositories.dataset_repo import dataset_repo
from app.repositories.activity_repo import activity_repo
from app.schemas.dataset import (
    DatasetResponse,
    DatasetListResponse,
    DatasetPreviewResponse,
    ColumnMeta,
)
from app.services import storage_service

ALLOWED_TYPES = {"text/csv", "application/vnd.ms-excel",
                 "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}
MAX_FILE_SIZE = 100 * 1024 * 1024  # 100 MB


def _validate_file(file: UploadFile) -> str:
    """Validate and return extension."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
        )
    return ext.lstrip(".")


def _extract_metadata(content: bytes, ext: str) -> dict[str, Any]:
    """
    Extract row/column counts and column metadata using pandas.
    Returns safe defaults if pandas is unavailable.
    """
    try:
        import pandas as pd

        if ext == "csv":
            df = pd.read_csv(io.BytesIO(content), low_memory=False)
        else:
            df = pd.read_excel(io.BytesIO(content))

        columns_meta: list[dict] = []
        for col in df.columns:
            series = df[col]
            dtype_str = str(series.dtype)
            # Map pandas dtype -> friendly name
            if "int" in dtype_str:
                dtype_label = "integer"
            elif "float" in dtype_str:
                dtype_label = "float"
            elif "datetime" in dtype_str:
                dtype_label = "datetime"
            elif "bool" in dtype_str:
                dtype_label = "boolean"
            else:
                dtype_label = "string"

            sample = series.dropna().head(3).tolist()
            # Make sample JSON-safe
            sample = [str(s) if not isinstance(s, (int, float, bool)) else s for s in sample]

            columns_meta.append({
                "name": str(col),
                "dtype": dtype_label,
                "null_count": int(series.isna().sum()),
                "unique_count": int(series.nunique()),
                "sample_values": sample,
            })

        # Quick preview (first 10 rows)
        preview_df = df.head(10).fillna("")
        preview_rows = preview_df.to_dict(orient="records")
        # Make all values JSON-safe
        safe_rows = []
        for row in preview_rows:
            safe_rows.append({k: str(v) if not isinstance(v, (int, float, bool)) else v for k, v in row.items()})

        return {
            "row_count": len(df),
            "column_count": len(df.columns),
            "columns_meta": columns_meta,
            "preview_data": safe_rows,
        }
    except ImportError:
        return {"row_count": None, "column_count": None, "columns_meta": None, "preview_data": None}
    except Exception as e:
        return {"row_count": None, "column_count": None, "columns_meta": None, "preview_data": None}


def _get_preview_paginated(content: bytes, ext: str, page: int, page_size: int) -> dict[str, Any]:
    """Return paginated dataset preview."""
    try:
        import pandas as pd
        if ext == "csv":
            df = pd.read_csv(io.BytesIO(content), low_memory=False)
        else:
            df = pd.read_excel(io.BytesIO(content))

        total_rows = len(df)
        start = (page - 1) * page_size
        end = start + page_size
        page_df = df.iloc[start:end].fillna("")

        columns = list(df.columns)
        rows = page_df.to_dict(orient="records")
        safe_rows = [{k: str(v) if not isinstance(v, (int, float, bool)) else v for k, v in r.items()} for r in rows]

        return {
            "columns": columns,
            "rows": safe_rows,
            "total_rows": total_rows,
            "page": page,
            "page_size": page_size,
        }
    except Exception:
        return {"columns": [], "rows": [], "total_rows": 0, "page": page, "page_size": page_size}


class DatasetService:

    def upload(
        self,
        db: Session,
        project_id: uuid.UUID,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        file: UploadFile,
        name: Optional[str] = None,
    ) -> DatasetResponse:
        ext = _validate_file(file)
        content = file.file.read()

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File exceeds 100 MB limit.")

        # Save to disk
        dest_dir = storage_service.get_dataset_dir(str(workspace_id), str(project_id))
        _, rel_path = storage_service.save_file(dest_dir, file.filename or "upload", content)

        # Extract metadata
        meta = _extract_metadata(content, ext)

        # Determine version (check for existing datasets with same base name)
        base_name = name or Path(file.filename or "dataset").stem
        existing_latest = (
            db.query(Dataset)
            .filter(
                Dataset.project_id == project_id,
                Dataset.name.like(f"{base_name}%"),
                Dataset.is_latest == True,
                Dataset.is_deleted == False,
            )
            .first()
        )
        if existing_latest:
            new_version = existing_latest.version + 1
            # Mark old as not latest
            dataset_repo.update(db, existing_latest, is_latest=False)
            parent_id = existing_latest.id
            display_name = f"{base_name}_v{new_version}"
        else:
            new_version = 1
            parent_id = None
            display_name = base_name

        dataset = dataset_repo.create(
            db,
            project_id=project_id,
            uploaded_by=user_id,
            name=display_name,
            original_filename=file.filename or "upload",
            file_path=rel_path,
            file_size=len(content),
            file_type=ext,
            row_count=meta["row_count"],
            column_count=meta["column_count"],
            columns_meta=meta["columns_meta"],
            preview_data=meta["preview_data"],
            version=new_version,
            is_latest=True,
            parent_dataset_id=parent_id,
            status="ready",
        )

        # Log activity
        activity_repo.create(
            db,
            project_id=project_id,
            event_type="dataset_uploaded",
            title=f"Dataset uploaded: {display_name}",
            description=f"{meta['row_count'] or '?'} rows . {meta['column_count'] or '?'} columns . {len(content) // 1024} KB",
            user_id=user_id,
            meta={"dataset_id": str(dataset.id), "filename": file.filename, "file_size": len(content)},
        )

        return DatasetResponse.model_validate(dataset)

    def list_datasets(
        self,
        db: Session,
        project_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> DatasetListResponse:
        items, total = dataset_repo.get_by_project(db, project_id, skip=skip, limit=limit)
        return DatasetListResponse(items=[DatasetResponse.model_validate(d) for d in items], total=total)

    def get_dataset(self, db: Session, dataset_id: uuid.UUID) -> DatasetResponse:
        dataset = dataset_repo.get_by_id(db, dataset_id)
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")
        return DatasetResponse.model_validate(dataset)

    def get_preview(
        self,
        db: Session,
        dataset_id: uuid.UUID,
        page: int = 1,
        page_size: int = 100,
    ) -> DatasetPreviewResponse:
        dataset = dataset_repo.get_by_id(db, dataset_id)
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")

        abs_path = storage_service.get_abs_path(dataset.file_path)
        if not abs_path.exists():
            raise HTTPException(status_code=404, detail="Dataset file not found on disk.")

        content = abs_path.read_bytes()
        preview = _get_preview_paginated(content, dataset.file_type, page, page_size)

        columns_meta = None
        if dataset.columns_meta:
            columns_meta = [ColumnMeta(**c) for c in dataset.columns_meta]

        return DatasetPreviewResponse(
            columns=preview["columns"],
            rows=preview["rows"],
            total_rows=preview["total_rows"],
            page=preview["page"],
            page_size=preview["page_size"],
            columns_meta=columns_meta,
        )

    def delete_dataset(
        self,
        db: Session,
        dataset_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> None:
        dataset = dataset_repo.get_by_id(db, dataset_id)
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")

        storage_service.delete_file(dataset.file_path)
        dataset_repo.soft_delete(db, dataset)

        activity_repo.create(
            db,
            project_id=dataset.project_id,
            event_type="dataset_deleted",
            title=f"Dataset deleted: {dataset.name}",
            user_id=user_id,
        )


dataset_service = DatasetService()
