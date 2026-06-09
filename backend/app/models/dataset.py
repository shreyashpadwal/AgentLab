"""Dataset and DatasetVersion SQLAlchemy models."""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, Integer, BigInteger, Boolean
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Dataset(TimestampMixin, Base):
    """A dataset uploaded to a project."""

    __tablename__ = "datasets"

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
    name = Column(String(255), nullable=False)           # user-facing name
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)      # relative path on disk
    file_size = Column(BigInteger, nullable=False, default=0)  # bytes
    file_type = Column(String(20), nullable=False)       # csv, xlsx

    # Metadata (extracted after upload)
    row_count = Column(Integer, nullable=True)
    column_count = Column(Integer, nullable=True)
    columns_meta = Column(JSON, nullable=True)           # [{name, dtype, null_count}]
    preview_data = Column(JSON, nullable=True)           # first 10 rows for quick preview

    # Versioning
    version = Column(Integer, nullable=False, default=1)
    is_latest = Column(Boolean, nullable=False, default=True)
    parent_dataset_id = Column(
        UUID(as_uuid=True),
        ForeignKey("datasets.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Status
    status = Column(String(20), nullable=False, default="processing")
    # processing | ready | error

    is_deleted = Column(Boolean, nullable=False, default=False)

    # Relationships
    project = relationship("Project", back_populates="datasets")
    uploader = relationship("User")

    # Self-referential: one parent -> many child versions
    versions = relationship(
        "Dataset",
        foreign_keys=[parent_dataset_id],
        back_populates="parent",
        lazy="dynamic",
    )
    parent = relationship(
        "Dataset",
        foreign_keys=[parent_dataset_id],
        back_populates="versions",
        remote_side="Dataset.id",
        uselist=False,
    )

    def __repr__(self) -> str:
        return f"<Dataset {self.name} v{self.version}>"
