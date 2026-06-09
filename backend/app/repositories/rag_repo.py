"""RAG repository - DB access for Knowledge models."""

from __future__ import annotations
import uuid
from typing import Optional
from sqlalchemy.orm import Session

from app.models.rag_models import (
    KnowledgeDocument, KnowledgeChunk, ResearchQuery, ResearchResult
)


class RAGRepository:

    # -- KnowledgeDocument -----------------------------------------------------

    def create_knowledge_doc(self, db: Session, **kwargs) -> KnowledgeDocument:
        obj = KnowledgeDocument(**kwargs)
        db.add(obj); db.commit(); db.refresh(obj)
        return obj

    def get_knowledge_doc(self, db: Session, doc_id: uuid.UUID) -> Optional[KnowledgeDocument]:
        return db.query(KnowledgeDocument).filter(KnowledgeDocument.id == doc_id).first()

    def get_by_document_id(self, db: Session, document_id: uuid.UUID) -> Optional[KnowledgeDocument]:
        return db.query(KnowledgeDocument).filter(
            KnowledgeDocument.document_id == document_id
        ).first()

    def list_project_docs(self, db: Session, project_id: uuid.UUID) -> list[KnowledgeDocument]:
        return (db.query(KnowledgeDocument)
                .filter(KnowledgeDocument.project_id == project_id)
                .order_by(KnowledgeDocument.created_at.desc())
                .all())

    def update_knowledge_doc(self, db: Session, obj: KnowledgeDocument, **kwargs) -> KnowledgeDocument:
        for k, v in kwargs.items():
            setattr(obj, k, v)
        db.commit(); db.refresh(obj)
        return obj

    # -- KnowledgeChunk --------------------------------------------------------

    def list_chunks(self, db: Session, knowledge_doc_id: uuid.UUID, limit: int = 50) -> list[KnowledgeChunk]:
        return (db.query(KnowledgeChunk)
                .filter(KnowledgeChunk.knowledge_document_id == knowledge_doc_id)
                .order_by(KnowledgeChunk.chunk_index)
                .limit(limit)
                .all())

    def count_project_chunks(self, db: Session, project_id: uuid.UUID) -> int:
        return db.query(KnowledgeChunk).filter(KnowledgeChunk.project_id == project_id).count()

    # -- ResearchQuery ---------------------------------------------------------

    def list_research_queries(
        self, db: Session, project_id: uuid.UUID,
        skip: int = 0, limit: int = 20
    ) -> tuple[list[ResearchQuery], int]:
        q = db.query(ResearchQuery).filter(ResearchQuery.project_id == project_id)
        total = q.count()
        items = q.order_by(ResearchQuery.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def get_research_query(self, db: Session, query_id: uuid.UUID) -> Optional[ResearchQuery]:
        return db.query(ResearchQuery).filter(ResearchQuery.id == query_id).first()


rag_repo = RAGRepository()
