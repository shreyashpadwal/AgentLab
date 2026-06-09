"""AgentRun and AgentStep SQLAlchemy models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, ForeignKey, String, Text, Integer, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class AgentRun(TimestampMixin, Base):
    """Represents a full multi-agent workflow execution for a project."""

    __tablename__ = "agent_runs"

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

    # Run info
    objective = Column(Text, nullable=False)
    status = Column(String(30), nullable=False, default="pending")
    # pending | running | awaiting_approval | completed | failed | cancelled
    current_agent = Column(String(50), nullable=True)
    retry_count = Column(Integer, nullable=False, default=0)

    # Outputs
    execution_plan = Column(JSON, nullable=True)
    final_output = Column(JSON, nullable=True)   # full state snapshot at completion
    error_message = Column(Text, nullable=True)

    # Human approval
    approved_at = Column(DateTime(timezone=True), nullable=True)
    approved_by = Column(UUID(as_uuid=True), nullable=True)
    approval_feedback = Column(Text, nullable=True)

    # Timing
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    steps = relationship(
        "AgentStep",
        back_populates="run",
        cascade="all, delete-orphan",
        order_by="AgentStep.step_index",
    )

    def __repr__(self) -> str:
        return f"<AgentRun {self.id} status={self.status}>"


class AgentStep(Base):
    """A single agent's execution within an AgentRun."""

    __tablename__ = "agent_steps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    run_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agent_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    agent_name = Column(String(50), nullable=False)
    # planner | analyst | ml_engineer | researcher | reviewer | report_writer

    status = Column(String(20), nullable=False, default="pending")
    # pending | running | completed | failed | skipped

    step_index = Column(Integer, nullable=False, default=0)
    input_data = Column(JSON, nullable=True)
    output_data = Column(JSON, nullable=True)
    feedback = Column(Text, nullable=True)

    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    duration_ms = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)


    # Relationship
    run = relationship("AgentRun", back_populates="steps")

    def __repr__(self) -> str:
        return f"<AgentStep {self.agent_name} status={self.status}>"
