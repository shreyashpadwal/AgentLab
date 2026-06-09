"""
Artifact Service - manages file-based artifacts for each agent run.

Artifacts are stored under: backend/uploads/artifacts/{run_id}/
Each artifact has a type, filename, and filesystem path.
The download API serves them as file responses.
"""

from __future__ import annotations
import json
import os
import pickle
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Base artifacts directory inside uploads/
_BASE = Path(__file__).parent.parent.parent / "uploads" / "artifacts"


def run_dir(run_id: str) -> Path:
    """Return (and create) the artifact directory for a given run."""
    d = _BASE / run_id
    d.mkdir(parents=True, exist_ok=True)
    return d


def save_json(run_id: str, filename: str, data: Any) -> Path:
    p = run_dir(run_id) / filename
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)
    return p


def save_pickle(run_id: str, filename: str, obj: Any) -> Path:
    p = run_dir(run_id) / filename
    with open(p, "wb") as f:
        pickle.dump(obj, f)
    return p


def save_text(run_id: str, filename: str, text: str) -> Path:
    p = run_dir(run_id) / filename
    with open(p, "w", encoding="utf-8") as f:
        f.write(text)
    return p


def save_bytes(run_id: str, filename: str, data: bytes) -> Path:
    p = run_dir(run_id) / filename
    with open(p, "wb") as f:
        f.write(data)
    return p


def list_artifacts(run_id: str) -> list[dict]:
    """Return metadata list for all artifacts in a run directory."""
    d = _BASE / run_id
    if not d.exists():
        return []
    result = []
    for f in sorted(d.iterdir()):
        if f.is_file():
            result.append({
                "filename": f.name,
                "size_bytes": f.stat().st_size,
                "created_at": datetime.fromtimestamp(f.stat().st_mtime, tz=timezone.utc).isoformat(),
                "download_url": f"/api/v1/agent-runs/artifacts/{run_id}/{f.name}",
                "content_type": _mime(f.name),
            })
    return result


def artifact_path(run_id: str, filename: str) -> Path | None:
    p = _BASE / run_id / filename
    return p if p.exists() else None


def _mime(filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return {
        "png": "image/png",
        "jpg": "image/jpeg",
        "pdf": "application/pdf",
        "json": "application/json",
        "csv": "text/csv",
        "pkl": "application/octet-stream",
        "log": "text/plain",
        "txt": "text/plain",
    }.get(ext, "application/octet-stream")
