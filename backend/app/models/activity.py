"""ProjectActivity SQLAlchemy model - audit log for project events."""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class ProjectActivity(TimestampMixin, Base):
    """An immutable event log entry for a project."""

    __tablename__ = "project_activities"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Event info
    event_type = Column(String(50), nullable=False)
    # project_created | project_updated | project_archived | project_deleted
    # dataset_uploaded | dataset_deleted
    # document_uploaded | document_deleted
    # agent_run_started | agent_run_completed | agent_run_failed
    # report_generated

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    meta = Column(JSON, nullable=True)   # extra context (file name, model score, etc.)

    # Relationships
    project = relationship("Project", back_populates="activities")
    user = relationship("User")

    def __repr__(self) -> str:
        return f"<ProjectActivity {self.event_type} @ {self.created_at}>"
