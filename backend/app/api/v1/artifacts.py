"""
Artifacts API - serves downloadable run artifacts:
  GET  /agent-runs/artifacts/{run_id}           - list all artifacts
  GET  /agent-runs/artifacts/{run_id}/{filename} - download a specific file
"""
from __future__ import annotations
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.services.artifact_service import list_artifacts, artifact_path
from app.repositories.agent_run_repo import agent_run_repo

router = APIRouter()


def _require_run_for_user(db, run_id: str, user: User):
    try:
        run_uuid = uuid.UUID(run_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid run_id")
    run = agent_run_repo.get_run(db, run_uuid)
    if not run:
        raise HTTPException(status_code=404, detail="Agent run not found")
    if run.user_id and run.user_id != user.id:
        raise HTTPException(status_code=403, detail="Artifact does not belong to the current user")
    return run


@router.get("/agent-runs/artifacts/{run_id}", summary="List artifacts for a run")
def list_run_artifacts(
    run_id: str,
    db=Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = _require_run_for_user(db, run_id, current_user)
    artifacts = list_artifacts(run_id)
    return {
        "project_id": str(run.project_id),
        "run_id": run_id,
        "artifacts": artifacts,
        "total": len(artifacts),
    }


@router.get(
    "/agent-runs/artifacts/{run_id}/{filename}",
    summary="Download a specific artifact file",
    response_class=FileResponse,
)
def download_artifact(
    run_id: str,
    filename: str,
    db=Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_run_for_user(db, run_id, current_user)
    # Security: disallow path traversal
    if ".." in filename or "/" in filename or "\\" in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    p = artifact_path(run_id, filename)
    if not p:
        raise HTTPException(status_code=404, detail=f"Artifact '{filename}' not found for run {run_id}")

    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    mime = {
        "png": "image/png", "jpg": "image/jpeg",
        "pdf": "application/pdf", "json": "application/json",
        "csv": "text/csv", "pkl": "application/octet-stream",
        "log": "text/plain", "txt": "text/plain",
    }.get(ext, "application/octet-stream")

    return FileResponse(
        path=str(p),
        media_type=mime,
        filename=filename,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
