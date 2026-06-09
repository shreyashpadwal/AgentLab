"""Project SQLAlchemy model."""

import uuid

from sqlalchemy import Column, ForeignKey, String, Text, ARRAY
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Project(TimestampMixin, Base):
    """A data-science project inside a workspace."""

    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id = Column(
        UUID(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="draft")
    tags = Column(JSON, nullable=True, default=list)   # list of tag strings
    config = Column(JSON, nullable=True)
    created_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Relationships
    workspace = relationship("Workspace", back_populates="projects")
    creator = relationship("User", back_populates="created_projects")
    datasets = relationship("Dataset", back_populates="project", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="project", cascade="all, delete-orphan")
    activities = relationship(
        "ProjectActivity",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="desc(ProjectActivity.created_at)",
    )

    def __repr__(self) -> str:
        return f"<Project {self.name} ({self.status})>"

