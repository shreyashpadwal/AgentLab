"""
RAG Retrieval Service - full indexing and semantic search pipeline.

Workflow:
  index_document(knowledge_doc, file_path, db)
    -> text_extraction_service.extract_document()
    -> chunking_service.chunk_by_pages()
    -> embedding_service.embed_texts()
    -> faiss_service.add_vectors()
    -> stores KnowledgeChunk rows in DB

  research_query(project_id, query, top_k, db)
    -> embed query
    -> faiss_service.search()
    -> fetch KnowledgeChunks from DB
    -> rank + build citations
    -> generate summary
    -> store ResearchQuery + ResearchResult rows
"""

from __future__ import annotations

import re
import time
import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.services.text_extraction_service import extract_document
from app.services.chunking_service import chunk_by_pages
from app.services.embedding_service import embed_texts, embed_single, compute_similarity
from app.services import faiss_service
from app.models.rag_models import KnowledgeDocument, KnowledgeChunk, ResearchQuery, ResearchResult


# -- Indexing -------------------------------------------------------------------

def index_document(
    knowledge_doc: KnowledgeDocument,
    file_path: str,
    db: Session,
    chunk_size: int = 512,
    chunk_overlap: int = 50,
) -> KnowledgeDocument:
    """
    Full indexing pipeline for a single document.
    Updates the KnowledgeDocument record in-place.
    """
    pid = str(knowledge_doc.project_id)

    # 1. Extract text
    extraction = extract_document(file_path)
    if not extraction.get("success"):
        knowledge_doc.index_status = "failed"
        knowledge_doc.index_error = extraction.get("error", "extraction failed")
        db.commit()
        return knowledge_doc

    raw_text = extraction["raw_text"]
    pages = extraction.get("pages", [])
    page_count = extraction.get("page_count", 1)

    knowledge_doc.raw_text = raw_text[:50_000]  # store first 50k chars
    knowledge_doc.page_count = page_count
    knowledge_doc.index_status = "processing"
    db.commit()

    # 2. Chunk
    chunks = chunk_by_pages(pages, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
    if not chunks:
        # Fallback: chunk raw text
        from app.services.chunking_service import chunk_text
        chunks = chunk_text(raw_text, chunk_size=chunk_size, chunk_overlap=chunk_overlap)

    # 3. Generate embeddings in batches
    texts = [c["text"] for c in chunks]
    embeddings = embed_texts(texts, batch_size=32)

    # 4. Ensure FAISS index exists for project
    faiss_service.create_index(pid)

    # 5. Add to FAISS
    meta_list = [
        {
            "chunk_id": str(uuid.uuid4()),
            "knowledge_document_id": str(knowledge_doc.id),
            "chunk_index": c["chunk_index"],
            "page_number": c.get("page_number"),
        }
        for c in chunks
    ]
    faiss_ids = faiss_service.add_vectors(pid, embeddings, meta_list)

    # 6. Store chunks in DB
    total_tokens = 0
    for chunk, faiss_id in zip(chunks, faiss_ids):
        tokens = chunk.get("token_count", max(1, len(chunk["text"]) // 4))
        total_tokens += tokens
        kc = KnowledgeChunk(
            knowledge_document_id=knowledge_doc.id,
            project_id=knowledge_doc.project_id,
            chunk_index=chunk["chunk_index"],
            text=chunk["text"],
            page_number=chunk.get("page_number"),
            token_count=tokens,
            embedding_stored=True,
            faiss_vector_id=faiss_id,
            metadata={"char_start": chunk.get("char_start"), "char_end": chunk.get("char_end")},
        )
        db.add(kc)

    # 7. Generate document summary (first 3 chunks concatenated)
    summary_text = " ".join(c["text"] for c in chunks[:3])[:1000]
    key_topics = _extract_key_topics(raw_text)

    # 8. Update KnowledgeDocument
    from datetime import datetime, timezone
    knowledge_doc.chunk_count = len(chunks)
    knowledge_doc.total_tokens = total_tokens
    knowledge_doc.is_indexed = True
    knowledge_doc.index_status = "indexed"
    knowledge_doc.indexed_at = datetime.now(timezone.utc)
    knowledge_doc.summary = summary_text
    knowledge_doc.key_topics = key_topics
    knowledge_doc.chunk_size = chunk_size
    knowledge_doc.chunk_overlap = chunk_overlap

    db.commit()
    return knowledge_doc


def _extract_key_topics(text: str, max_topics: int = 8) -> list[str]:
    """Simple keyword extraction using term frequency."""
    stop_words = {
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
        "of", "with", "is", "are", "was", "were", "be", "been", "being",
        "have", "has", "had", "do", "does", "did", "will", "would", "could",
        "should", "may", "might", "shall", "this", "that", "these", "those",
        "i", "we", "you", "he", "she", "it", "they", "our", "their", "its",
    }
    words = re.findall(r'\b[a-zA-Z]{4,}\b', text.lower())
    freq: dict[str, int] = {}
    for w in words:
        if w not in stop_words:
            freq[w] = freq.get(w, 0) + 1
    sorted_terms = sorted(freq.items(), key=lambda x: -x[1])
    return [t[0].title() for t in sorted_terms[:max_topics]]


# -- Retrieval -----------------------------------------------------------------

def research_query(
    project_id: uuid.UUID,
    query_text: str,
    top_k: int = 5,
    db: Session = None,
    category_filter: Optional[str] = None,
    issuer: str = "user",
    agent_run_id: Optional[uuid.UUID] = None,
) -> dict:
    """
    Semantic search over a project's FAISS index.
    Returns structured results with citations.
    """
    t0 = time.perf_counter()
    pid = str(project_id)

    # Generate query embedding
    q_vec = embed_single(query_text)

    # FAISS search
    faiss_results = faiss_service.search(pid, q_vec, top_k=top_k * 2)

    citations = []

    if faiss_results and db is not None:
        # Fetch KnowledgeChunk rows for matched faiss_vector_ids
        faiss_ids_set = {r["faiss_id"] for r in faiss_results}
        faiss_to_score = {r["faiss_id"]: r["score"] for r in faiss_results}

        chunks = db.query(KnowledgeChunk).join(
            KnowledgeDocument,
            KnowledgeChunk.knowledge_document_id == KnowledgeDocument.id
        ).filter(
            KnowledgeChunk.project_id == project_id,
            KnowledgeChunk.faiss_vector_id.in_(list(faiss_ids_set)),
        )
        if category_filter:
            chunks = chunks.filter(KnowledgeDocument.category == category_filter)

        chunk_rows = chunks.limit(top_k * 2).all()

        for chunk in chunk_rows:
            doc = db.query(KnowledgeDocument).filter(
                KnowledgeDocument.id == chunk.knowledge_document_id
            ).first()
            if not doc:
                continue
            score = faiss_to_score.get(chunk.faiss_vector_id, 0.5)
            citations.append({
                "chunk_id": str(chunk.id),
                "knowledge_document_id": str(chunk.knowledge_document_id),
                "file_name": doc.file_name,
                "page_number": chunk.page_number,
                "chunk_index": chunk.chunk_index,
                "category": doc.category,
                "similarity_score": round(float(score), 4),
                "chunk_text": chunk.text,
            })

    # Sort by score descending
    citations.sort(key=lambda x: -x["similarity_score"])
    citations = citations[:top_k]

    # Add rank
    for i, c in enumerate(citations):
        c["rank"] = i + 1

    latency_ms = int((time.perf_counter() - t0) * 1000)

    # Generate summary
    summary = _generate_research_summary(query_text, citations)

    # Persist to DB
    query_record = None
    if db is not None:
        try:
            rq = ResearchQuery(
                project_id=project_id,
                agent_run_id=agent_run_id,
                issuer=issuer,
                query_text=query_text,
                top_k=top_k,
                results_count=len(citations),
                latency_ms=latency_ms,
            )
            db.add(rq)
            db.flush()

            for c in citations:
                rr = ResearchResult(
                    query_id=rq.id,
                    knowledge_document_id=uuid.UUID(c["knowledge_document_id"]) if c.get("knowledge_document_id") and not c.get("simulated") else None,
                    rank=c["rank"],
                    similarity_score=c["similarity_score"],
                    chunk_text=c["chunk_text"],
                    file_name=c["file_name"],
                    page_number=c.get("page_number"),
                    chunk_index=c.get("chunk_index"),
                    category=c.get("category"),
                )
                db.add(rr)

            db.commit()
            query_record = rq
        except Exception:
            db.rollback()

    return {
        "query_id": str(query_record.id) if query_record else str(uuid.uuid4()),
        "query_text": query_text,
        "citations": citations,
        "summary": summary,
        "latency_ms": latency_ms,
        "result_count": len(citations),
    }


def _generate_research_summary(query: str, citations: list[dict]) -> str:
    """Generate a concise research summary from retrieved chunks."""
    if not citations:
        return f"No relevant documents found for: '{query}'"

    sources = list({c["file_name"] for c in citations[:3]})
    top_excerpt = citations[0]["chunk_text"][:300] if citations else ""
    top_score = citations[0]["similarity_score"] if citations else 0

    return (
        f"Found {len(citations)} relevant passages across {len(sources)} document(s) "
        f"(top similarity: {top_score:.3f}). "
        f"Most relevant source: {citations[0]['file_name']} "
        f"(page {citations[0].get('page_number', 'N/A')}). "
        f"Key excerpt: \"{top_excerpt}...\""
    )


# -- Reindex all documents in a project ----------------------------------------

def reindex_project(project_id: uuid.UUID, db: Session) -> dict:
    """Delete and rebuild the entire FAISS index for a project."""
    pid = str(project_id)
    faiss_service.delete_index(pid)
    faiss_service.create_index(pid)

    docs = db.query(KnowledgeDocument).filter(
        KnowledgeDocument.project_id == project_id,
        KnowledgeDocument.index_status == "indexed",
    ).all()

    reindexed = 0
    for doc in docs:
        file_path = ""  # Would come from Document.file_path in production
        doc.is_indexed = False
        doc.index_status = "pending"
        db.commit()
        index_document(doc, file_path, db, doc.chunk_size or 512, doc.chunk_overlap or 50)
        reindexed += 1

    return {"reindexed": reindexed, "project_id": str(project_id)}
