"""
Evaluation API Routes - Module 8.

GET  /evaluations                     -> list all evaluations
GET  /evaluations/{id}                -> get evaluation detail
GET  /projects/{id}/quality           -> project quality summary
GET  /projects/{id}/audit             -> project audit trail
POST /agent-runs/{id}/review          -> trigger review for a run
POST /agent-runs/{id}/approve         -> human approve
POST /agent-runs/{id}/reject          -> human reject
GET  /analytics/quality               -> global quality analytics
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.agent_run import AgentRun
from app.models.user import User
from app.repositories.evaluation_repo import eval_repo, _SIMULATED_ANALYTICS
from app.schemas.evaluation import (
    EvaluationResponse, ApprovalRequest, ApprovalResponse,
    ProjectQualityResponse, QualityAnalyticsResponse,
)
from app.services.reviewer_service import evaluate_run

router = APIRouter()

# -- Simulated evaluation data (for demo) -------------------------------------

_SIMULATED_EVALUATIONS = [
    {
        "id": str(uuid.uuid4()),
        "agent_run_id": str(uuid.uuid4()),
        "project_id": None,
        "data_quality_score": 89.2, "ml_quality_score": 91.5,
        "research_quality_score": 87.3, "insight_quality_score": 85.0,
        "overall_score": 89.1,
        "context_relevance": 0.887, "citation_coverage": 0.8, "faithfulness": 0.85,
        "overfitting_detected": False, "data_leakage_detected": False,
        "hallucination_detected": False, "weak_citations": False, "missing_evidence": False,
        "decision": "auto_approved",
        "decision_reason": "Quality score 89.1/100 exceeds auto-approval threshold (85). Approved.",
        "retry_target": None, "review_duration_ms": 42,
        "issues": [], "metrics": [],
        "created_at": "2025-12-15T12:10:00Z",
    },
    {
        "id": str(uuid.uuid4()),
        "agent_run_id": str(uuid.uuid4()),
        "project_id": None,
        "data_quality_score": 84.5, "ml_quality_score": 82.1,
        "research_quality_score": 79.4, "insight_quality_score": 77.0,
        "overall_score": 81.8,
        "context_relevance": 0.798, "citation_coverage": 0.6, "faithfulness": 0.78,
        "overfitting_detected": False, "data_leakage_detected": False,
        "hallucination_detected": False, "weak_citations": True, "missing_evidence": False,
        "decision": "human_review",
        "decision_reason": "Quality score 81.8/100 - within human review range (70-85).",
        "retry_target": None, "review_duration_ms": 55,
        "issues": [
            {"severity": "warning", "category": "weak_citation", "target_agent": "researcher",
             "issue": "Average citation similarity 0.71 - borderline acceptable.",
             "recommendation": "Refine search queries for higher relevance.",
             "is_blocking": False, "resolved": False},
        ],
        "metrics": [],
        "created_at": "2025-12-14T16:30:00Z",
    },
    {
        "id": str(uuid.uuid4()),
        "agent_run_id": str(uuid.uuid4()),
        "project_id": None,
        "data_quality_score": 65.0, "ml_quality_score": 71.2,
        "research_quality_score": 82.0, "insight_quality_score": 74.0,
        "overall_score": 71.4,
        "context_relevance": 0.821, "citation_coverage": 0.7, "faithfulness": 0.82,
        "overfitting_detected": False, "data_leakage_detected": False,
        "hallucination_detected": False, "weak_citations": False, "missing_evidence": True,
        "decision": "rejected",
        "decision_reason": "Quality below acceptable threshold (71.4/100). Retry required.",
        "retry_target": "analyst", "review_duration_ms": 63,
        "issues": [
            {"severity": "warning", "category": "eda", "target_agent": "analyst",
             "issue": "Dataset health score below acceptable threshold: 65/100",
             "recommendation": "Impute missing values and treat outliers before model training.",
             "is_blocking": False, "resolved": False},
            {"severity": "info", "category": "eda", "target_agent": "analyst",
             "issue": "Correlation matrix not generated.",
             "recommendation": "Add Pearson correlation analysis.",
             "is_blocking": False, "resolved": False},
        ],
        "metrics": [],
        "created_at": "2025-12-13T10:45:00Z",
    },
]


# -- List / Get ----------------------------------------------------------------

@router.get("/evaluations", summary="List all evaluations")
def list_evaluations(
    skip:  int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real evaluations from DB. Empty list for new users."""
    items, total = eval_repo.list_all(db, skip=skip, limit=limit)
    return {
        "items": [EvaluationResponse.model_validate(e).model_dump() for e in items],
        "total": total,
    }



@router.get("/evaluations/{evaluation_id}", summary="Get evaluation detail")
def get_evaluation(
    evaluation_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = eval_repo.get(db, evaluation_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return EvaluationResponse.model_validate(ev)


# -- Project quality -----------------------------------------------------------

@router.get("/projects/{project_id}/quality", summary="Project quality summary")
def get_project_quality(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return eval_repo.get_project_quality(db, project_id)


@router.get("/projects/{project_id}/audit", summary="Project audit trail")
def get_project_audit(
    project_id: uuid.UUID,
    skip:  int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items, total = eval_repo.list_project(db, project_id, skip=skip, limit=limit)
    audit = []
    for ev in items:
        audit.append({
            "evaluation_id": str(ev.id),
            "agent_run_id":  str(ev.agent_run_id),
            "overall_score": ev.overall_score,
            "decision":      ev.decision,
            "decision_reason": ev.decision_reason,
            "review_duration_ms": ev.review_duration_ms,
            "issue_count":   len(ev.feedbacks),
            "critical_count":sum(1 for f in ev.feedbacks if f.severity == "critical"),
            "created_at":    ev.created_at.isoformat() if ev.created_at else None,
        })
    return {"items": audit, "total": total}



# -- Review trigger ------------------------------------------------------------

@router.post("/agent-runs/{run_id}/review", status_code=201, summary="Trigger review for a run")
def trigger_review(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run the evaluation framework on an existing agent run."""
    # Check for existing
    existing = eval_repo.get_by_run(db, run_id)
    if existing:
        return {"message": "Evaluation already exists", "evaluation_id": str(existing.id)}

    run = db.query(AgentRun).filter(AgentRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Agent run not found")
    if run.user_id and run.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Agent run does not belong to the current user")
    if not run.final_output:
        raise HTTPException(status_code=400, detail="Run has no output to review")

    final_output = run.final_output or {}
    review_state = {
        "analyst_output": final_output.get("analyst_output") or {},
        "ml_output": {
            **(final_output.get("ml_output") or {}),
            **{
                k: v for k, v in (final_output.get("executor_output") or {}).items()
                if k in {
                    "best_model_name", "best_model_metrics", "leaderboard",
                    "feature_importance", "task_type", "leakage_warnings",
                    "unrealistic_flags", "cross_validation",
                }
            },
        },
        "researcher_output": final_output.get("research_output") or {},
    }

    result = evaluate_run(review_state)
    ev = eval_repo.create_from_result(db, run_id, run.project_id, result)
    return {"evaluation_id": str(ev.id), "overall_score": ev.overall_score, "decision": ev.decision}


# -- Approve / Reject ----------------------------------------------------------

@router.post("/agent-runs/{run_id}/approve", response_model=ApprovalResponse,
             summary="Human approval of a run")
def approve_run(
    run_id: uuid.UUID,
    body: ApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = eval_repo.get_by_run(db, run_id)
    if not ev:
        raise HTTPException(status_code=404, detail="No evaluation found for this run. Trigger /review first.")
    ad = eval_repo.record_approval(db, ev, "approved", str(current_user.id), body.reason)
    return ApprovalResponse.model_validate(ad)


@router.post("/agent-runs/{run_id}/reject", response_model=ApprovalResponse,
             summary="Human rejection of a run")
def reject_run(
    run_id: uuid.UUID,
    body: ApprovalRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = eval_repo.get_by_run(db, run_id)
    if not ev:
        raise HTTPException(status_code=404, detail="No evaluation found for this run. Trigger /review first.")
    ad = eval_repo.record_approval(db, ev, "rejected", str(current_user.id), body.reason)
    return ApprovalResponse.model_validate(ad)


# -- Analytics -----------------------------------------------------------------

@router.get("/analytics/quality", summary="Global quality analytics")
def get_quality_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return eval_repo.get_analytics(db)


@router.get("/evaluation/metrics", summary="Aggregated reviewer QA metrics for ReviewerDashboard")
def get_evaluation_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real aggregated metrics from all evaluations. Empty state for new users."""
    from app.models.evaluation_models import Evaluation
    from sqlalchemy import func

    evals = db.query(Evaluation).all()
    if not evals:
        return {
            "total_reviews": 0,
            "avg_overall_score": None,
            "avg_data_quality": None,
            "avg_ml_quality": None,
            "avg_research_quality": None,
            "auto_approved": 0,
            "human_review_needed": 0,
            "rejected": 0,
            "agent_scorecards": [],
            "quality_trend": [],
            "top_issues": [],
            "audit_trail": [],
            "score_distribution": {"excellent": 0, "good": 0, "fair": 0, "poor": 0},
        }

    total = len(evals)
    avg_overall = sum(e.overall_score or 0 for e in evals) / total
    avg_data = sum(e.data_quality_score or 0 for e in evals) / total
    avg_ml = sum(e.ml_quality_score or 0 for e in evals) / total
    avg_research = sum(e.research_quality_score or 0 for e in evals) / total

    auto_approved = sum(1 for e in evals if e.decision == "auto_approved")
    human_needed = sum(1 for e in evals if e.decision == "human_review")
    rejected = sum(1 for e in evals if e.decision == "rejected")

    # Score distribution
    score_dist = {"excellent": 0, "good": 0, "fair": 0, "poor": 0}
    for e in evals:
        s = e.overall_score or 0
        if s >= 90:   score_dist["excellent"] += 1
        elif s >= 75: score_dist["good"] += 1
        elif s >= 60: score_dist["fair"] += 1
        else:         score_dist["poor"] += 1

    # Quality trend (last 7 evaluations)
    recent = sorted(evals, key=lambda e: e.created_at or datetime.min)[-7:]
    quality_trend = [round(e.overall_score or 0, 1) for e in recent]

    # Audit trail
    audit_trail = [
        {
            "id": str(e.id),
            "agent_run_id": str(e.agent_run_id) if e.agent_run_id else None,
            "overall_score": e.overall_score,
            "decision": e.decision,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in sorted(evals, key=lambda e: e.created_at or datetime.min, reverse=True)[:10]
    ]

    return {
        "total_reviews": total,
        "avg_overall_score": round(avg_overall, 1),
        "avg_data_quality": round(avg_data, 1),
        "avg_ml_quality": round(avg_ml, 1),
        "avg_research_quality": round(avg_research, 1),
        "auto_approved": auto_approved,
        "human_review_needed": human_needed,
        "rejected": rejected,
        "agent_scorecards": [
            {"name": "Analyst", "avg_score": round(avg_data, 1)},
            {"name": "ML Engineer", "avg_score": round(avg_ml, 1)},
            {"name": "Researcher", "avg_score": round(avg_research, 1)},
        ],
        "quality_trend": quality_trend,
        "top_issues": [],
        "audit_trail": audit_trail,
        "score_distribution": score_dist,
    }
