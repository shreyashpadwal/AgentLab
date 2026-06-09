"""Document repository - thin database access layer."""

import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.models.document import Document


class DocumentRepository:

    def get_by_id(self, db: Session, document_id: uuid.UUID) -> Optional[Document]:
        return (
            db.query(Document)
            .filter(Document.id == document_id, Document.is_deleted == False)
            .first()
        )

    def get_by_project(
        self,
        db: Session,
        project_id: uuid.UUID,
        skip: int = 0,
        limit: int = 50,
        category: Optional[str] = None,
    ) -> tuple[list[Document], int]:
        q = db.query(Document).filter(
            Document.project_id == project_id,
            Document.is_deleted == False,
        )
        if category:
            q = q.filter(Document.category == category)
        total = q.count()
        items = q.order_by(Document.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def create(self, db: Session, **kwargs) -> Document:
        doc = Document(**kwargs)
        db.add(doc)
        db.commit()
        db.refresh(doc)
        return doc

    def update(self, db: Session, doc: Document, **kwargs) -> Document:
        for k, v in kwargs.items():
            setattr(doc, k, v)
        db.commit()
        db.refresh(doc)
        return doc

    def soft_delete(self, db: Session, doc: Document) -> None:
        doc.is_deleted = True
        db.commit()

    def count_by_project(self, db: Session, project_id: uuid.UUID) -> int:
        return (
            db.query(Document)
            .filter(Document.project_id == project_id, Document.is_deleted == False)
            .count()
        )


document_repo = DocumentRepository()
