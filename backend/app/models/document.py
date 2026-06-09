"""Document SQLAlchemy model."""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, BigInteger, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Document(TimestampMixin, Base):
    """A document uploaded to a project (PDF, DOCX, TXT)."""

    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    uploaded_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # File info
    name = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(BigInteger, nullable=False, default=0)
    file_type = Column(String(10), nullable=False)  # pdf, docx, txt

    # Content
    category = Column(String(50), nullable=False, default="other")
    # business_report | research_paper | company_doc | requirements | other

    extracted_text = Column(Text, nullable=True)        # for RAG use in Module 4
    text_preview = Column(Text, nullable=True)          # first ~2000 chars

    # Status
    status = Column(String(20), nullable=False, default="processing")
    # processing | ready | error

    is_deleted = Column(Boolean, nullable=False, default=False)

    # Relationships
    project = relationship("Project", back_populates="documents")
    uploader = relationship("User")

    def __repr__(self) -> str:
        return f"<Document {self.name} ({self.file_type})>"
