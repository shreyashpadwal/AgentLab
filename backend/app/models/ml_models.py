"""ML/Analysis database models: DatasetAnalysis, ModelRun, ModelArtifact."""

import uuid
from sqlalchemy import Column, ForeignKey, String, Text, Integer, Float, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin


class DatasetAnalysis(TimestampMixin, Base):
    """Full EDA + profiling results for one dataset."""

    __tablename__ = "dataset_analyses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dataset_id = Column(
        UUID(as_uuid=True),
        ForeignKey("datasets.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)

    # Profiling summary
    row_count = Column(Integer, nullable=True)
    column_count = Column(Integer, nullable=True)
    numeric_columns = Column(Integer, nullable=True)
    categorical_columns = Column(Integer, nullable=True)
    duplicate_rows = Column(Integer, nullable=True)
    missing_values_pct = Column(Float, nullable=True)

    # Health score 0-100
    health_score = Column(Float, nullable=True)
    health_grade = Column(String(5), nullable=True)  # A, B+, B, C, D

    # Detailed JSON payloads
    column_profiles = Column(JSON, nullable=True)      # per-column stats
    missing_analysis = Column(JSON, nullable=True)     # per-column missing info + recommendation
    outlier_analysis = Column(JSON, nullable=True)     # IQR + Z-score findings
    correlation_matrix = Column(JSON, nullable=True)   # {col: {col: val}}
    class_distribution = Column(JSON, nullable=True)  # target column value counts
    feature_importance_prelim = Column(JSON, nullable=True)  # mutual_info scores

    # Target suggestions
    target_suggestions = Column(JSON, nullable=True)   # list of candidate target columns
    suggested_task = Column(String(30), nullable=True) # classification | regression | clustering

    # Visualization specs (Plotly JSON)
    chart_specs = Column(JSON, nullable=True)  # {chart_name: plotly_json}

    # Status
    status = Column(String(20), nullable=False, default="pending")
    # pending | running | completed | failed
    error_message = Column(Text, nullable=True)
    analysis_duration_ms = Column(Integer, nullable=True)


class ModelRun(TimestampMixin, Base):
    """A complete model training run with comparison results."""

    __tablename__ = "model_runs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    dataset_id = Column(UUID(as_uuid=True), ForeignKey("datasets.id", ondelete="SET NULL"), nullable=True)
    analysis_id = Column(UUID(as_uuid=True), ForeignKey("dataset_analyses.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # Config
    target_column = Column(String(200), nullable=False)
    task_type = Column(String(30), nullable=False)  # classification | regression
    objective = Column(Text, nullable=True)

    # Best model
    best_model_name = Column(String(100), nullable=True)
    best_model_metrics = Column(JSON, nullable=True)

    # All model results (leaderboard)
    leaderboard = Column(JSON, nullable=True)  # [{model, metrics, rank}, ...]
    feature_importance = Column(JSON, nullable=True)  # [{feature, importance, rank}, ...]
    business_insights = Column(JSON, nullable=True)   # [{insight, category, confidence}, ...]
    preprocessing_pipeline = Column(JSON, nullable=True)

    # Status + timing
    status = Column(String(20), nullable=False, default="pending")
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    duration_ms = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)

    # Relationships
    artifacts = relationship("ModelArtifact", back_populates="model_run", cascade="all, delete-orphan")


class ModelArtifact(Base):
    """Serialised model file reference."""

    __tablename__ = "model_artifacts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_run_id = Column(
        UUID(as_uuid=True),
        ForeignKey("model_runs.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    model_name = Column(String(100), nullable=False)
    model_path = Column(String(500), nullable=True)   # local disk path
    version = Column(String(20), nullable=False, default="1.0")
    file_size_bytes = Column(Integer, nullable=True)
    is_best = Column(Boolean, default=False)
    metrics = Column(JSON, nullable=True)

    model_run = relationship("ModelRun", back_populates="artifacts")
