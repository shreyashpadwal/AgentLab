"""
RAG API Routes - Knowledge system endpoints.

POST /documents/{id}/index                -> index a document
POST /projects/{id}/reindex               -> rebuild project FAISS index
GET  /projects/{id}/knowledge             -> project knowledge summary
POST /projects/{id}/research              -> semantic search / research query
GET  /research/{id}                       -> get research query + results
GET  /documents/{id}/chunks               -> list chunks for a document
GET  /projects/{id}/retrieval-history     -> list past research queries
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.rag_models import KnowledgeDocument
from app.repositories.rag_repo import rag_repo
from app.repositories.document_repo import document_repo
from app.schemas.rag import (
    IndexRequest, ReindexRequest,
    KnowledgeDocumentResponse, ChunkResponse,
    ResearchQueryRequest, ResearchQueryResponse,
    ProjectKnowledgeResponse, CitationInfo,
)
from app.services import faiss_service
from app.services.retrieval_service import index_document, research_query, reindex_project

router = APIRouter()


# -- Background task helpers ---------------------------------------------------

def _index_doc_bg(knowledge_doc_id: uuid.UUID, file_path: str, chunk_size: int, chunk_overlap: int):
    from app.database import SessionLocal
    with SessionLocal() as bg_db:
        kd = rag_repo.get_knowledge_doc(bg_db, knowledge_doc_id)
        if kd:
            index_document(kd, file_path, bg_db, chunk_size, chunk_overlap)


def _reindex_bg(project_id: uuid.UUID):
    from app.database import SessionLocal
    with SessionLocal() as bg_db:
        reindex_project(project_id, bg_db)


# -- Document indexing ---------------------------------------------------------

@router.post(
    "/documents/{document_id}/index",
    response_model=KnowledgeDocumentResponse,
    status_code=202,
    summary="Index a document into the FAISS knowledge base",
)
def index_document_endpoint(
    document_id: uuid.UUID,
    body: IndexRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = document_repo.get_by_id(db, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # Check if already indexed
    existing = rag_repo.get_by_document_id(db, document_id)
    if existing and existing.index_status == "indexed" and not body.force_reindex:
        return KnowledgeDocumentResponse.model_validate(existing)

    # Create or reset KnowledgeDocument
    if existing:
        rag_repo.update_knowledge_doc(db, existing,
                                      index_status="pending", is_indexed=False,
                                      chunk_count=0, index_error=None)
        kd = existing
    else:
        kd = rag_repo.create_knowledge_doc(
            db,
            document_id=document_id,
            project_id=doc.project_id,
            file_name=getattr(doc, "original_filename", None) or getattr(doc, "title", "document"),
            file_type=getattr(doc, "file_type", "pdf") or "pdf",
            file_size_bytes=getattr(doc, "file_size", None),
            category=getattr(doc, "category", None),
            index_status="pending",
        )

    file_path = getattr(doc, "file_path", "") or ""
    background_tasks.add_task(
        _index_doc_bg, kd.id, file_path, body.chunk_size, body.chunk_overlap
    )
    return KnowledgeDocumentResponse.model_validate(kd)


@router.post(
    "/projects/{project_id}/reindex",
    status_code=202,
    summary="Rebuild the FAISS index for an entire project",
)
def reindex_project_endpoint(
    project_id: uuid.UUID,
    body: ReindexRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    background_tasks.add_task(_reindex_bg, project_id)
    return {"message": "Reindexing started", "project_id": str(project_id)}


# -- Knowledge summary ---------------------------------------------------------

@router.get(
    "/projects/{project_id}/knowledge",
    response_model=ProjectKnowledgeResponse,
    summary="Get knowledge base summary for a project",
)
def get_project_knowledge(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs = rag_repo.list_project_docs(db, project_id)
    indexed_docs = [d for d in docs if d.is_indexed]
    total_chunks = rag_repo.count_project_chunks(db, project_id)

    _, recent_count = rag_repo.list_research_queries(db, project_id, limit=1)

    stats = faiss_service.get_index_stats(str(project_id))
    if not docs:
        index_status = "empty"
    elif len(indexed_docs) == len(docs):
        index_status = "ready"
    elif indexed_docs:
        index_status = "partial"
    else:
        index_status = "building"

    return ProjectKnowledgeResponse(
        project_id=project_id,
        total_documents=len(docs),
        indexed_documents=len(indexed_docs),
        total_chunks=total_chunks,
        index_status=index_status,
        documents=[KnowledgeDocumentResponse.model_validate(d) for d in docs],
        recent_queries=recent_count,
        storage_estimate_kb=total_chunks * 2,  # approx 2KB per chunk
    )


# -- Research / Retrieval ------------------------------------------------------

@router.post(
    "/projects/{project_id}/research",
    response_model=ResearchQueryResponse,
    summary="Run a semantic search over the project knowledge base",
)
def run_research_query(
    project_id: uuid.UUID,
    body: ResearchQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = research_query(
        project_id=project_id,
        query_text=body.query,
        top_k=body.top_k,
        db=db,
        category_filter=body.category_filter,
        issuer=body.issuer,
    )

    citations = [
        CitationInfo(
            rank=c["rank"],
            file_name=c["file_name"],
            page_number=c.get("page_number"),
            chunk_index=c.get("chunk_index"),
            category=c.get("category"),
            similarity_score=c["similarity_score"],
            chunk_text=c["chunk_text"],
        )
        for c in result["citations"]
    ]

    return ResearchQueryResponse(
        id=uuid.UUID(result["query_id"]),
        project_id=project_id,
        query_text=result["query_text"],
        top_k=body.top_k,
        results_count=result["result_count"],
        latency_ms=result["latency_ms"],
        issuer=body.issuer,
        results=citations,
        summary=result.get("summary"),
        created_at=datetime.now(timezone.utc),
    )


@router.get(
    "/research/{query_id}",
    response_model=ResearchQueryResponse,
    summary="Get a past research query and its results",
)
def get_research_query_endpoint(
    query_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    obj = rag_repo.get_research_query(db, query_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Research query not found")

    citations = [
        CitationInfo(
            rank=r.rank,
            file_name=r.file_name or "",
            page_number=r.page_number,
            chunk_index=r.chunk_index,
            category=r.category,
            similarity_score=r.similarity_score,
            chunk_text=r.chunk_text,
        )
        for r in obj.results
    ]
    return ResearchQueryResponse(
        id=obj.id,
        project_id=obj.project_id,
        query_text=obj.query_text,
        top_k=obj.top_k,
        results_count=obj.results_count,
        latency_ms=obj.latency_ms,
        issuer=obj.issuer,
        results=citations,
        created_at=obj.created_at,
    )


# -- Chunks --------------------------------------------------------------------

@router.get(
    "/documents/{document_id}/chunks",
    response_model=list[ChunkResponse],
    summary="List chunks for an indexed document",
)
def list_document_chunks(
    document_id: uuid.UUID,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kd = rag_repo.get_by_document_id(db, document_id)
    if not kd:
        raise HTTPException(status_code=404, detail="Document not indexed. POST /documents/{id}/index first.")
    chunks = rag_repo.list_chunks(db, kd.id, limit=limit)
    return [ChunkResponse.model_validate(c) for c in chunks]


# -- Retrieval history ---------------------------------------------------------

@router.get(
    "/projects/{project_id}/retrieval-history",
    summary="List past research queries for a project",
)
def get_retrieval_history(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = rag_repo.list_research_queries(db, project_id, skip=skip, limit=limit)
    return {
        "items": [
            {
                "id": str(q.id),
                "query_text": q.query_text,
                "issuer": q.issuer,
                "results_count": q.results_count,
                "latency_ms": q.latency_ms,
                "created_at": q.created_at.isoformat() if q.created_at else None,
            }
            for q in items
        ],
        "total": total,
    }


# -- Global knowledge endpoints (for KnowledgeCenter page) --------------------

@router.get(
    "/rag/documents",
    summary="List all indexed knowledge documents (global, for KnowledgeCenter)",
)
def list_all_knowledge_docs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns all KnowledgeDocument records. New users get empty list."""
    docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.created_at.desc()).offset(skip).limit(limit).all()
    total = db.query(KnowledgeDocument).count()
    return {
        "items": [KnowledgeDocumentResponse.model_validate(d).model_dump() for d in docs],
        "total": total,
    }


@router.post(
    "/rag/search",
    summary="Global semantic search across all project knowledge bases",
)
def global_rag_search(
    body: ResearchQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search across all knowledge bases. Returns empty if no documents indexed."""
    # Find any project_id to run query against
    kd = db.query(KnowledgeDocument).filter(KnowledgeDocument.is_indexed == True).first()
    if not kd:
        return {"query": body.query, "results": [], "total": 0, "message": "No indexed documents yet"}

    result = research_query(
        project_id=kd.project_id,
        query_text=body.query,
        top_k=body.top_k,
        db=db,
        issuer="user",
    )
    return {
        "query": body.query,
        "results": result.get("citations", []),
        "total": result.get("result_count", 0),
        "latency_ms": result.get("latency_ms"),
    }
