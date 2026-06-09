"""
Document Service - upload, text extraction, categorisation.

Text extraction:
  - TXT: direct read
  - PDF: PyPDF2 (optional)
  - DOCX: python-docx (optional)

Falls back gracefully if extraction libraries unavailable.
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Optional

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.repositories.document_repo import document_repo
from app.repositories.activity_repo import activity_repo
from app.schemas.document import DocumentResponse, DocumentListResponse
from app.services import storage_service

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


def _validate_file(file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT",
        )
    return ext.lstrip(".")


def _extract_text(content: bytes, ext: str) -> tuple[Optional[str], Optional[str]]:
    """
    Returns (full_text, preview_text).
    preview_text is the first 2000 characters.
    """
    try:
        if ext == "txt":
            text = content.decode("utf-8", errors="replace")
            return text, text[:2000]

        elif ext == "pdf":
            try:
                from PyPDF2 import PdfReader
                reader = PdfReader(io.BytesIO(content))
                pages_text = []
                for page in reader.pages:
                    pages_text.append(page.extract_text() or "")
                text = "\n".join(pages_text)
                return text, text[:2000]
            except ImportError:
                return None, "[PDF text extraction requires PyPDF2. Install with: pip install PyPDF2]"

        elif ext == "docx":
            try:
                import docx
                import io
                doc = docx.Document(io.BytesIO(content))
                paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
                text = "\n".join(paragraphs)
                return text, text[:2000]
            except ImportError:
                return None, "[DOCX text extraction requires python-docx. Install with: pip install python-docx]"

    except Exception:
        pass

    return None, None


import io


class DocumentService:

    def upload(
        self,
        db: Session,
        project_id: uuid.UUID,
        workspace_id: uuid.UUID,
        user_id: uuid.UUID,
        file: UploadFile,
        name: Optional[str] = None,
        category: str = "other",
    ) -> DocumentResponse:
        ext = _validate_file(file)
        content = file.file.read()

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File exceeds 50 MB limit.")

        dest_dir = storage_service.get_document_dir(str(workspace_id), str(project_id))
        _, rel_path = storage_service.save_file(dest_dir, file.filename or "document", content)

        full_text, preview = _extract_text(content, ext)

        display_name = name or Path(file.filename or "document").stem

        doc = document_repo.create(
            db,
            project_id=project_id,
            uploaded_by=user_id,
            name=display_name,
            original_filename=file.filename or "document",
            file_path=rel_path,
            file_size=len(content),
            file_type=ext,
            category=category,
            extracted_text=full_text,
            text_preview=preview,
            status="ready",
        )

        activity_repo.create(
            db,
            project_id=project_id,
            event_type="document_uploaded",
            title=f"Document uploaded: {display_name}",
            description=f"{ext.upper()} . {len(content) // 1024} KB",
            user_id=user_id,
            meta={"document_id": str(doc.id), "filename": file.filename, "file_size": len(content)},
        )

        return DocumentResponse.model_validate(doc)

    def list_documents(
        self,
        db: Session,
        project_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
        category: Optional[str] = None,
    ) -> DocumentListResponse:
        items, total = document_repo.get_by_project(db, project_id, skip=skip, limit=limit, category=category)
        return DocumentListResponse(items=[DocumentResponse.model_validate(d) for d in items], total=total)

    def get_document(self, db: Session, document_id: uuid.UUID) -> DocumentResponse:
        doc = document_repo.get_by_id(db, document_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        return DocumentResponse.model_validate(doc)

    def delete_document(
        self,
        db: Session,
        document_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> None:
        doc = document_repo.get_by_id(db, document_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")

        storage_service.delete_file(doc.file_path)
        document_repo.soft_delete(db, doc)

        activity_repo.create(
            db,
            project_id=doc.project_id,
            event_type="document_deleted",
            title=f"Document deleted: {doc.name}",
            user_id=user_id,
        )


document_service = DocumentService()
