"""
Report System Database Models - Module 9.

Tables:
  Report           - generated report record
  ReportVersion    - historical versions of a report
  BusinessInsight  - BI-layer insight per run
  Recommendation   - ranked actionable recommendation
  RiskAssessment   - detected risk with mitigation
"""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, Integer, Float, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class Report(TimestampMixin, Base):
    """Master report record."""

    __tablename__ = "reports"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id   = Column(UUID(as_uuid=True), nullable=True, index=True)
    agent_run_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    user_id      = Column(UUID(as_uuid=True), nullable=True)

    title        = Column(String(300), nullable=False)
    report_type  = Column(String(30), nullable=False, default="full")
    # full | executive_summary | technical | quick

    # Executive summary sections
    problem_statement  = Column(Text, nullable=True)
    project_objective  = Column(Text, nullable=True)
    dataset_summary    = Column(Text, nullable=True)
    key_findings       = Column(JSON, nullable=True)   # list of strings
    model_performance  = Column(JSON, nullable=True)   # dict
    major_risks        = Column(JSON, nullable=True)   # list of strings
    recommendations    = Column(JSON, nullable=True)   # list of dicts
    business_impact    = Column(Text, nullable=True)
    next_steps         = Column(JSON, nullable=True)   # list of strings

    # Full report body
    report_markdown    = Column(Text, nullable=True)
    report_html        = Column(Text, nullable=True)

    # Quality
    quality_score      = Column(Float, nullable=True)
    reviewer_decision  = Column(String(30), nullable=True)

    # Status
    status             = Column(String(20), nullable=False, default="generating")
    # generating | ready | failed

    generation_ms      = Column(Integer, nullable=True)
    word_count         = Column(Integer, nullable=True)
    is_pinned          = Column(Boolean, nullable=False, default=False)
    download_count     = Column(Integer, nullable=False, default=0)

    versions     = relationship("ReportVersion",   back_populates="report", cascade="all, delete-orphan")
    insights     = relationship("BusinessInsight", back_populates="report", cascade="all, delete-orphan")
    assessments  = relationship("RiskAssessment",  back_populates="report", cascade="all, delete-orphan")
    recs         = relationship("Recommendation",  back_populates="report", cascade="all, delete-orphan")


class ReportVersion(Base):
    """Stores historical versions of a report."""

    __tablename__ = "report_versions"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id   = Column(UUID(as_uuid=True), ForeignKey("reports.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    version_num = Column(Integer, nullable=False)
    report_markdown = Column(Text, nullable=True)
    change_summary  = Column(Text, nullable=True)
    quality_score   = Column(Float, nullable=True)
    created_at  = Column(DateTime(timezone=True), nullable=False)

    report = relationship("Report", back_populates="versions")


class BusinessInsight(Base):
    """A BI-generated insight from a run."""

    __tablename__ = "business_insights"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id   = Column(UUID(as_uuid=True), ForeignKey("reports.id", ondelete="CASCADE"),
                         nullable=True, index=True)
    project_id  = Column(UUID(as_uuid=True), nullable=True, index=True)

    insight_type = Column(String(30), nullable=False)
    # strategic | operational | risk | opportunity

    title        = Column(String(300), nullable=False)
    insight      = Column(Text, nullable=False)
    evidence     = Column(JSON, nullable=True)    # list of evidence strings
    confidence   = Column(Float, nullable=False, default=0.8)
    impact       = Column(String(20), nullable=True)  # high | medium | low
    created_at   = Column(DateTime(timezone=True), nullable=False)

    report = relationship("Report", back_populates="insights")


class Recommendation(Base):
    """A ranked actionable recommendation."""

    __tablename__ = "recommendations"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id    = Column(UUID(as_uuid=True), ForeignKey("reports.id", ondelete="CASCADE"),
                          nullable=True, index=True)
    project_id   = Column(UUID(as_uuid=True), nullable=True, index=True)

    priority     = Column(Integer, nullable=False)    # 1 = highest
    priority_label = Column(String(20), nullable=True)  # critical | high | medium | low
    title        = Column(String(300), nullable=False)
    description  = Column(Text, nullable=False)
    impact_estimate = Column(String(200), nullable=True)
    confidence   = Column(Float, nullable=False, default=0.8)
    expected_outcome = Column(Text, nullable=True)
    evidence     = Column(JSON, nullable=True)
    category     = Column(String(50), nullable=True)
    is_implemented = Column(Boolean, nullable=False, default=False)
    created_at   = Column(DateTime(timezone=True), nullable=False)

    report = relationship("Report", back_populates="recs")


class RiskAssessment(Base):
    """A detected risk with mitigation strategy."""

    __tablename__ = "risk_assessments"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id   = Column(UUID(as_uuid=True), ForeignKey("reports.id", ondelete="CASCADE"),
                         nullable=True, index=True)
    project_id  = Column(UUID(as_uuid=True), nullable=True, index=True)

    risk_type   = Column(String(30), nullable=False)
    # business | data | model | knowledge | operational

    title       = Column(String(300), nullable=False)
    description = Column(Text, nullable=False)
    severity    = Column(String(20), nullable=False)   # critical | high | medium | low
    probability = Column(Float, nullable=True)          # 0-1
    impact      = Column(String(20), nullable=True)    # high | medium | low
    mitigation  = Column(Text, nullable=False)
    is_resolved = Column(Boolean, nullable=False, default=False)
    created_at  = Column(DateTime(timezone=True), nullable=False)

    report = relationship("Report", back_populates="assessments")
