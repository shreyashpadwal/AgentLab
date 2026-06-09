"""RAG/Knowledge system database models."""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, Integer, Float, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSON, UUID, ARRAY
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class KnowledgeDocument(TimestampMixin, Base):
    """A document that has been processed into the knowledge base."""

    __tablename__ = "knowledge_documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=True, index=True,
    )
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )

    file_name = Column(String(500), nullable=False)
    file_type = Column(String(20), nullable=False)  # pdf | docx | txt
    file_size_bytes = Column(Integer, nullable=True)
    category = Column(String(100), nullable=True)

    # Processing results
    raw_text = Column(Text, nullable=True)
    page_count = Column(Integer, nullable=True)
    chunk_count = Column(Integer, nullable=True, default=0)
    total_tokens = Column(Integer, nullable=True)

    # Chunking config used
    chunk_size = Column(Integer, nullable=False, default=512)
    chunk_overlap = Column(Integer, nullable=False, default=50)

    # Index status
    is_indexed = Column(Boolean, nullable=False, default=False)
    index_status = Column(String(20), nullable=False, default="pending")
    # pending | processing | indexed | failed
    index_error = Column(Text, nullable=True)
    indexed_at = Column(DateTime(timezone=True), nullable=True)

    # Document summary (generated)
    summary = Column(Text, nullable=True)
    key_topics = Column(JSON, nullable=True)  # list of topic strings

    chunks = relationship(
        "KnowledgeChunk",
        back_populates="knowledge_document",
        cascade="all, delete-orphan",
        order_by="KnowledgeChunk.chunk_index",
    )


class KnowledgeChunk(Base):
    """A single text chunk from a knowledge document."""

    __tablename__ = "knowledge_chunks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    knowledge_document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("knowledge_documents.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    project_id = Column(UUID(as_uuid=True), nullable=False, index=True)

    chunk_index = Column(Integer, nullable=False)
    text = Column(Text, nullable=False)
    page_number = Column(Integer, nullable=True)
    token_count = Column(Integer, nullable=True)

    # Metadata for filtering
    section_title = Column(String(500), nullable=True)
    extra_metadata = Column(JSON, nullable=True)  # arbitrary extra fields

    # Embedding stored as serialised numpy array (base64 or JSON list)
    embedding_stored = Column(Boolean, nullable=False, default=False)
    faiss_vector_id = Column(Integer, nullable=True)  # ID in FAISS flat index

    knowledge_document = relationship("KnowledgeDocument", back_populates="chunks")


class ResearchQuery(TimestampMixin, Base):
    """A semantic search query issued against the knowledge base."""

    __tablename__ = "research_queries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    agent_run_id = Column(UUID(as_uuid=True), nullable=True)
    issuer = Column(String(50), nullable=True)  # researcher | analyst | ml_engineer | user

    query_text = Column(Text, nullable=False)
    top_k = Column(Integer, nullable=False, default=5)
    results_count = Column(Integer, nullable=True)
    latency_ms = Column(Integer, nullable=True)

    results = relationship(
        "ResearchResult",
        back_populates="query",
        cascade="all, delete-orphan",
        order_by="ResearchResult.rank",
    )


class ResearchResult(Base):
    """A single retrieved chunk result for a ResearchQuery."""

    __tablename__ = "research_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    query_id = Column(
        UUID(as_uuid=True),
        ForeignKey("research_queries.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )

    chunk_id = Column(UUID(as_uuid=True), ForeignKey("knowledge_chunks.id", ondelete="SET NULL"), nullable=True)
    knowledge_document_id = Column(UUID(as_uuid=True), nullable=True)

    rank = Column(Integer, nullable=False)
    similarity_score = Column(Float, nullable=False)
    chunk_text = Column(Text, nullable=False)
    file_name = Column(String(500), nullable=True)
    page_number = Column(Integer, nullable=True)
    chunk_index = Column(Integer, nullable=True)
    category = Column(String(100), nullable=True)

    query = relationship("ResearchQuery", back_populates="results")
