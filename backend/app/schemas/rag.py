"""Pydantic schemas for RAG / Knowledge system endpoints."""

from __future__ import annotations
import uuid
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


# -- Indexing ------------------------------------------------------------------

class IndexRequest(BaseModel):
    chunk_size: int = Field(512, ge=64, le=2048)
    chunk_overlap: int = Field(50, ge=0, le=512)
    force_reindex: bool = False


class ReindexRequest(BaseModel):
    chunk_size: int = Field(512, ge=64, le=2048)
    chunk_overlap: int = Field(50, ge=0, le=512)


# -- Knowledge Document --------------------------------------------------------

class KnowledgeDocumentResponse(BaseModel):
    id: uuid.UUID
    document_id: Optional[uuid.UUID] = None
    project_id: uuid.UUID
    file_name: str
    file_type: str
    file_size_bytes: Optional[int] = None
    category: Optional[str] = None
    page_count: Optional[int] = None
    chunk_count: int
    total_tokens: Optional[int] = None
    is_indexed: bool
    index_status: str
    index_error: Optional[str] = None
    indexed_at: Optional[datetime] = None
    summary: Optional[str] = None
    key_topics: Optional[list[str]] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# -- Chunks --------------------------------------------------------------------

class ChunkResponse(BaseModel):
    id: uuid.UUID
    knowledge_document_id: uuid.UUID
    chunk_index: int
    text: str
    page_number: Optional[int] = None
    token_count: Optional[int] = None
    section_title: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None

    model_config = {"from_attributes": True}


# -- Research / Retrieval ------------------------------------------------------

class ResearchQueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=2000)
    top_k: int = Field(5, ge=1, le=20)
    category_filter: Optional[str] = None
    issuer: str = Field("user", description="Who issued the query: user | researcher | analyst | ml_engineer")


class CitationInfo(BaseModel):
    rank: int
    file_name: str
    page_number: Optional[int] = None
    chunk_index: Optional[int] = None
    category: Optional[str] = None
    similarity_score: float
    chunk_text: str
    knowledge_document_id: Optional[uuid.UUID] = None


class ResearchQueryResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    query_text: str
    top_k: int
    results_count: Optional[int] = None
    latency_ms: Optional[int] = None
    issuer: Optional[str] = None
    results: list[CitationInfo] = []
    summary: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# -- Project Knowledge Summary ------------------------------------------------

class ProjectKnowledgeResponse(BaseModel):
    project_id: uuid.UUID
    total_documents: int
    indexed_documents: int
    total_chunks: int
    index_status: str  # ready | partial | empty | building
    documents: list[KnowledgeDocumentResponse] = []
    recent_queries: int
    storage_estimate_kb: int
