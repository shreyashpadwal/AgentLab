"""
Storage Service - local disk abstraction, future-ready for S3/GCS.

Directory layout:
  uploads/
    datasets/          <- top-level convenience dir (created at startup)
    documents/         <- top-level convenience dir (created at startup)
    workspaces/<workspace_id>/
      projects/<project_id>/
        datasets/<filename>
        documents/<filename>
"""

import os
import shutil
import uuid
from pathlib import Path

from app.config import settings

# -- Upload root ----------------------------------------------------------------
# Resolve to an ABSOLUTE path so uploads always land in `backend/uploads/`
# regardless of the current working directory when the server starts.
# This file is at: backend/app/services/storage_service.py
# So 3 parents up is: backend/
_BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent
UPLOAD_ROOT = (_BACKEND_ROOT / getattr(settings, "UPLOAD_DIR", "uploads")).resolve()


def _ensure(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def ensure_upload_dirs() -> None:
    """Pre-create the required upload directories at application startup."""
    _ensure(UPLOAD_ROOT)
    _ensure(UPLOAD_ROOT / "datasets")
    _ensure(UPLOAD_ROOT / "documents")


# Create directories on module import
ensure_upload_dirs()


def get_dataset_dir(workspace_id: str, project_id: str) -> Path:
    return _ensure(UPLOAD_ROOT / "workspaces" / workspace_id / "projects" / project_id / "datasets")


def get_document_dir(workspace_id: str, project_id: str) -> Path:
    return _ensure(UPLOAD_ROOT / "workspaces" / workspace_id / "projects" / project_id / "documents")


def save_file(destination_dir: Path, original_filename: str, content: bytes) -> tuple[Path, str]:
    """Save bytes to disk. Returns (full_path, relative_path_string)."""
    ext = Path(original_filename).suffix.lower()
    unique_name = f"{uuid.uuid4().hex}{ext}"
    full_path = destination_dir / unique_name
    full_path.write_bytes(content)
    # Store relative path to UPLOAD_ROOT so it's portable
    try:
        rel = full_path.relative_to(UPLOAD_ROOT)
    except ValueError:
        rel = full_path
    return full_path, str(rel)


def delete_file(file_path: str) -> None:
    """Remove a file from disk. Silently ignores missing files."""
    try:
        p = get_abs_path(file_path)
        p.unlink(missing_ok=True)
    except Exception:
        pass


def get_abs_path(file_path: str) -> Path:
    """Resolve a stored relative path to an absolute path."""
    p = Path(file_path)
    if p.is_absolute():
        return p
    # Path is relative to UPLOAD_ROOT
    return UPLOAD_ROOT / p

