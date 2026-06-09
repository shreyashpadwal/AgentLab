"""Pydantic schemas for Dataset Analysis and ML endpoints."""

from __future__ import annotations
import uuid
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


# -- Dataset Analysis ---------------------------------------------------------

class AnalysisRequest(BaseModel):
    """Trigger analysis for a specific dataset."""
    target_column: Optional[str] = None  # hint; if None, auto-detected


class ColumnProfile(BaseModel):
    name: str
    dtype: str
    missing_count: int
    missing_pct: float
    unique_count: int
    mean: Optional[float] = None
    std: Optional[float] = None
    min: Optional[float] = None
    max: Optional[float] = None
    top_values: Optional[list[dict]] = None  # [{"value": x, "count": n}]


class MissingValueInfo(BaseModel):
    column: str
    missing_count: int
    missing_pct: float
    severity: str  # none | low | medium | high | critical
    recommendation: str


class OutlierInfo(BaseModel):
    column: str
    outlier_count: int
    outlier_pct: float
    method: str
    lower_bound: Optional[float] = None
    upper_bound: Optional[float] = None


class DatasetAnalysisResponse(BaseModel):
    id: uuid.UUID
    dataset_id: uuid.UUID
    project_id: uuid.UUID
    status: str
    health_score: Optional[float] = None
    health_grade: Optional[str] = None
    row_count: Optional[int] = None
    column_count: Optional[int] = None
    numeric_columns: Optional[int] = None
    categorical_columns: Optional[int] = None
    duplicate_rows: Optional[int] = None
    missing_values_pct: Optional[float] = None
    column_profiles: Optional[list[dict]] = None
    missing_analysis: Optional[list[dict]] = None
    outlier_analysis: Optional[list[dict]] = None
    correlation_matrix: Optional[dict] = None
    class_distribution: Optional[dict] = None
    feature_importance_prelim: Optional[list[dict]] = None
    target_suggestions: Optional[list[str]] = None
    suggested_task: Optional[str] = None
    chart_specs: Optional[dict] = None
    analysis_duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# -- Model Training ------------------------------------------------------------

class TrainRequest(BaseModel):
    dataset_id: str = Field(..., description="UUID of the dataset to train on")
    target_column: str = Field(..., description="Name of the target/label column")
    objective: Optional[str] = None
    task_type: Optional[str] = None  # classification | regression | auto
    models: Optional[list[str]] = None  # subset; None = all
    tune_hyperparams: bool = False


class ModelMetrics(BaseModel):
    # Classification
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1_score: Optional[float] = None
    roc_auc: Optional[float] = None
    # Regression
    mae: Optional[float] = None
    mse: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    training_time_ms: Optional[int] = None


class LeaderboardEntry(BaseModel):
    rank: int
    model_name: str
    metrics: dict[str, Any]
    primary_metric: float
    is_best: bool


class FeatureImportanceEntry(BaseModel):
    rank: int
    feature: str
    importance: float
    importance_pct: float


class BusinessInsight(BaseModel):
    insight: str
    category: str  # performance | feature | action | risk
    confidence: float


class ModelRunResponse(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    dataset_id: Optional[uuid.UUID] = None
    target_column: str
    task_type: str
    objective: Optional[str] = None
    status: str
    best_model_name: Optional[str] = None
    best_model_metrics: Optional[dict] = None
    leaderboard: Optional[list[dict]] = None
    feature_importance: Optional[list[dict]] = None
    business_insights: Optional[list[dict]] = None
    preprocessing_pipeline: Optional[dict] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    duration_ms: Optional[int] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ModelRunListResponse(BaseModel):
    items: list[ModelRunResponse]
    total: int
