"""Document API routes."""

import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.document import DocumentResponse, DocumentListResponse
from app.services.document_service import document_service
from app.repositories.project_repo import project_repo

router = APIRouter()


def _get_project_or_404(db: Session, project_id: uuid.UUID):
    project = project_repo.get_by_id(db, project_id)
    if not project:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post(
    "/projects/{project_id}/documents",
    response_model=DocumentResponse,
    status_code=201,
    summary="Upload a document to a project",
)
async def upload_document(
    project_id: uuid.UUID,
    file: UploadFile = File(..., description="PDF, DOCX, or TXT file"),
    name: Optional[str] = Form(None),
    category: str = Form("other"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_project_or_404(db, project_id)
    return document_service.upload(
        db=db,
        project_id=project_id,
        workspace_id=project.workspace_id,
        user_id=current_user.id,
        file=file,
        name=name,
        category=category,
    )


@router.get(
    "/projects/{project_id}/documents",
    response_model=DocumentListResponse,
    summary="List documents for a project",
)
def list_documents(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_project_or_404(db, project_id)
    return document_service.list_documents(
        db=db, project_id=project_id, skip=skip, limit=limit, category=category
    )


@router.get(
    "/documents/{document_id}",
    response_model=DocumentResponse,
    summary="Get document details and text preview",
)
def get_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return document_service.get_document(db=db, document_id=document_id)


@router.get(
    "/documents/{document_id}/content",
    summary="Get document full text content",
)
def get_document_content(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns extracted text content for document preview."""
    doc = document_service.get_document(db=db, document_id=document_id)
    return {
        "id": str(doc.id),
        "name": doc.name,
        "text": getattr(doc, "text_content", None) or getattr(doc, "text_preview", None) or "Text extraction not available.",
        "char_count": getattr(doc, "char_count", None),
    }


@router.delete(
    "/documents/{document_id}",
    status_code=204,
    summary="Soft-delete a document",
)
def delete_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document_service.delete_document(db=db, document_id=document_id, user_id=current_user.id)
