"""
Memory System Database Models - Module 7.

Tables:
  Memory           - individual memory entries (all types)
  MemoryReference  - which agent runs used which memories
  MemorySummary    - compressed summaries of memory clusters
"""

import uuid
from sqlalchemy import (
    Column, ForeignKey, String, Text, Integer, Float,
    Boolean, DateTime, Index,
)
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Memory(TimestampMixin, Base):
    """A single memory entry - short-term, episodic, or long-term."""

    __tablename__ = "memories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=True, index=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True, index=True,
    )
    agent_run_id = Column(UUID(as_uuid=True), nullable=True, index=True)

    # Memory classification
    memory_type = Column(String(30), nullable=False)
    # short_term | episodic | long_term | user_preference

    category = Column(String(50), nullable=False)
    # dataset_knowledge | model_knowledge | research_knowledge |
    # business_insight  | user_preference | agent_learning | cross_project

    # Content
    title = Column(String(300), nullable=False)
    content = Column(Text, nullable=False)
    content_summary = Column(Text, nullable=True)  # compressed version

    # Metadata
    importance = Column(Float, nullable=False, default=0.5)   # 0-1
    confidence = Column(Float, nullable=False, default=0.8)   # 0-1
    access_count = Column(Integer, nullable=False, default=0)
    last_accessed_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)  # None = permanent

    # Vector embedding reference
    embedding_stored = Column(Boolean, nullable=False, default=False)
    faiss_vector_id = Column(Integer, nullable=True)

    # Provenance
    source_agent = Column(String(50), nullable=True)
    source_type = Column(String(50), nullable=True)
    # run_output | reviewer_feedback | user_input | auto_learning

    # Tags and structured payload
    tags = Column(JSON, nullable=True)         # list of strings
    structured_data = Column(JSON, nullable=True)  # typed payload

    # Quality control
    is_verified = Column(Boolean, nullable=False, default=False)
    is_deprecated = Column(Boolean, nullable=False, default=False)

    references = relationship(
        "MemoryReference",
        back_populates="memory",
        cascade="all, delete-orphan",
    )


class MemoryReference(Base):
    """Tracks which agent runs loaded or created which memories."""

    __tablename__ = "memory_references"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    memory_id = Column(
        UUID(as_uuid=True),
        ForeignKey("memories.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    agent_run_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    agent_name = Column(String(50), nullable=True)
    reference_type = Column(String(20), nullable=False)  # loaded | created | updated
    relevance_score = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False)

    memory = relationship("Memory", back_populates="references")


class MemorySummary(TimestampMixin, Base):
    """Compressed summary of a cluster of related memories."""

    __tablename__ = "memory_summaries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    category = Column(String(50), nullable=False)
    title = Column(String(300), nullable=False)
    summary_text = Column(Text, nullable=False)
    memory_count = Column(Integer, nullable=False, default=1)
    coverage_start = Column(DateTime(timezone=True), nullable=True)
    coverage_end = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)


# -- Index hints ---------------------------------------------------------------
Index("ix_memories_type_category", Memory.memory_type, Memory.category)
Index("ix_memories_importance", Memory.importance.desc())
