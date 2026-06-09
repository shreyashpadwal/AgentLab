"""
Evaluation & Quality Assurance Database Models - Module 8.

Tables:
  Evaluation         - master evaluation record per agent run
  EvaluationMetric   - individual scored metrics
  ReviewerFeedback   - actionable feedback items (issues + recommendations)
  ApprovalDecision   - audit record of approve / reject decisions
  QualityHistory     - time-series quality trend per project
"""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, Integer, Float, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Evaluation(TimestampMixin, Base):
    """Master evaluation record - one per agent run."""

    __tablename__ = "evaluations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_run_id = Column(UUID(as_uuid=True), ForeignKey("agent_runs.id", ondelete="CASCADE"),
                          nullable=False, index=True, unique=True)
    project_id   = Column(UUID(as_uuid=True), nullable=True, index=True)
    reviewer_agent = Column(String(50), nullable=False, default="reviewer")

    # Dimension scores (0-100)
    data_quality_score     = Column(Float, nullable=True)
    ml_quality_score       = Column(Float, nullable=True)
    research_quality_score = Column(Float, nullable=True)
    insight_quality_score  = Column(Float, nullable=True)
    overall_score          = Column(Float, nullable=True)

    # RAG evaluation
    context_relevance      = Column(Float, nullable=True)
    citation_coverage      = Column(Float, nullable=True)
    faithfulness           = Column(Float, nullable=True)

    # Risk flags
    overfitting_detected   = Column(Boolean, nullable=False, default=False)
    data_leakage_detected  = Column(Boolean, nullable=False, default=False)
    hallucination_detected = Column(Boolean, nullable=False, default=False)
    weak_citations         = Column(Boolean, nullable=False, default=False)
    missing_evidence       = Column(Boolean, nullable=False, default=False)

    # Decision
    decision         = Column(String(20), nullable=True)  # approved | rejected | human_review
    decision_reason  = Column(Text, nullable=True)
    retry_target     = Column(String(50), nullable=True)  # which agent to re-run

    # Timing
    review_duration_ms = Column(Integer, nullable=True)

    metrics   = relationship("EvaluationMetric",   back_populates="evaluation", cascade="all, delete-orphan")
    feedbacks = relationship("ReviewerFeedback",   back_populates="evaluation", cascade="all, delete-orphan")
    approvals = relationship("ApprovalDecision",   back_populates="evaluation", cascade="all, delete-orphan")


class EvaluationMetric(Base):
    """Individual metric within an evaluation."""

    __tablename__ = "evaluation_metrics"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    evaluation_id = Column(UUID(as_uuid=True), ForeignKey("evaluations.id", ondelete="CASCADE"),
                           nullable=False, index=True)
    metric_name   = Column(String(100), nullable=False)  # e.g. "accuracy", "roc_auc"
    metric_value  = Column(Float, nullable=False)
    metric_type   = Column(String(50), nullable=False)   # ml | rag | eda | agent
    dimension     = Column(String(50), nullable=True)    # data_quality | ml_quality | …
    pass_fail     = Column(Boolean, nullable=True)        # True=pass, False=fail, None=info
    threshold     = Column(Float, nullable=True)
    note          = Column(Text, nullable=True)

    evaluation = relationship("Evaluation", back_populates="metrics")


class ReviewerFeedback(Base):
    """Actionable feedback item from the reviewer."""

    __tablename__ = "reviewer_feedbacks"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    evaluation_id = Column(UUID(as_uuid=True), ForeignKey("evaluations.id", ondelete="CASCADE"),
                           nullable=False, index=True)
    severity      = Column(String(20), nullable=False)   # critical | warning | info
    category      = Column(String(50), nullable=False)   # overfitting | hallucination | weak_citation | eda | ml | research
    target_agent  = Column(String(50), nullable=True)    # which agent should fix it
    issue         = Column(Text, nullable=False)
    recommendation= Column(Text, nullable=False)
    is_blocking   = Column(Boolean, nullable=False, default=False)
    resolved      = Column(Boolean, nullable=False, default=False)

    evaluation = relationship("Evaluation", back_populates="feedbacks")


class ApprovalDecision(TimestampMixin, Base):
    """Audit record of an approval/rejection decision."""

    __tablename__ = "approval_decisions"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    evaluation_id  = Column(UUID(as_uuid=True), ForeignKey("evaluations.id", ondelete="CASCADE"),
                            nullable=False, index=True)
    agent_run_id   = Column(UUID(as_uuid=True), nullable=False, index=True)
    decision       = Column(String(20), nullable=False)   # approved | rejected | auto_approved
    decided_by     = Column(String(50), nullable=False)   # user_id or 'auto'
    reason         = Column(Text, nullable=True)
    quality_score  = Column(Float, nullable=True)

    evaluation = relationship("Evaluation", back_populates="approvals")


class QualityHistory(TimestampMixin, Base):
    """Time-series quality trend per project."""

    __tablename__ = "quality_history"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id     = Column(UUID(as_uuid=True), nullable=True, index=True)
    agent_run_id   = Column(UUID(as_uuid=True), nullable=True)
    overall_score  = Column(Float, nullable=False)
    data_score     = Column(Float, nullable=True)
    ml_score       = Column(Float, nullable=True)
    research_score = Column(Float, nullable=True)
    decision       = Column(String(20), nullable=True)
    retry_count    = Column(Integer, nullable=False, default=0)
