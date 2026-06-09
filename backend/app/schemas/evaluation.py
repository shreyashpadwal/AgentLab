"""Pydantic schemas for Evaluation & QA system (Module 8)."""

from __future__ import annotations
import uuid
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


# -- Metric --------------------------------------------------------------------

class MetricResponse(BaseModel):
    id: uuid.UUID
    metric_name: str
    metric_value: float
    metric_type: str
    dimension: Optional[str] = None
    pass_fail: Optional[bool] = None
    threshold: Optional[float] = None
    note: Optional[str] = None
    model_config = {"from_attributes": True}


# -- Feedback ------------------------------------------------------------------

class FeedbackResponse(BaseModel):
    id: uuid.UUID
    severity: str
    category: str
    target_agent: Optional[str] = None
    issue: str
    recommendation: str
    is_blocking: bool
    resolved: bool
    model_config = {"from_attributes": True}


# -- Evaluation ----------------------------------------------------------------

class EvaluationResponse(BaseModel):
    id: uuid.UUID
    agent_run_id: uuid.UUID
    project_id: Optional[uuid.UUID] = None

    data_quality_score:     Optional[float] = None
    ml_quality_score:       Optional[float] = None
    research_quality_score: Optional[float] = None
    insight_quality_score:  Optional[float] = None
    overall_score:          Optional[float] = None

    context_relevance: Optional[float] = None
    citation_coverage: Optional[float] = None
    faithfulness:      Optional[float] = None

    overfitting_detected:   bool = False
    data_leakage_detected:  bool = False
    hallucination_detected: bool = False
    weak_citations:         bool = False
    missing_evidence:       bool = False

    decision:         Optional[str] = None
    decision_reason:  Optional[str] = None
    retry_target:     Optional[str] = None
    review_duration_ms: Optional[int] = None

    metrics:   list[MetricResponse]   = []
    feedbacks: list[FeedbackResponse] = []

    created_at: datetime
    model_config = {"from_attributes": True}


# -- Approval ------------------------------------------------------------------

class ApprovalRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected)$")
    reason: Optional[str] = None


class ApprovalResponse(BaseModel):
    id: uuid.UUID
    evaluation_id: uuid.UUID
    agent_run_id: uuid.UUID
    decision: str
    decided_by: str
    reason: Optional[str] = None
    quality_score: Optional[float] = None
    created_at: datetime
    model_config = {"from_attributes": True}


# -- Quality / Analytics -------------------------------------------------------

class ProjectQualityResponse(BaseModel):
    project_id: Optional[uuid.UUID] = None
    total_evaluations: int
    avg_overall_score: float
    avg_data_score: float
    avg_ml_score: float
    avg_research_score: float
    approval_rate: float
    rejection_rate: float
    auto_approval_rate: float
    most_common_issue: Optional[str] = None
    quality_trend: list[dict] = []


class QualityAnalyticsResponse(BaseModel):
    total_evaluations: int
    avg_score: float
    approval_rate: float
    rejection_rate: float
    human_review_rate: float
    top_issues: list[dict] = []
    agent_scores: dict[str, float] = {}
    score_distribution: dict[str, int] = {}
    trend_7d: list[dict] = []
