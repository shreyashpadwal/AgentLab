"""
Reporting API Routes - Module 9.

All data comes from PostgreSQL. No simulated/hardcoded data.

GET  /reports                         -> list reports (from DB)
GET  /reports/{id}                    -> get report detail
GET  /analytics                       -> platform analytics (from stats)
GET  /insights                        -> insights from latest reports
GET  /recommendations                 -> recommendations from reports
GET  /risks                           -> risk assessments from reports
GET  /projects/{id}/reports           -> project-scoped reports
"""

from __future__ import annotations
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.report_models import Report, BusinessInsight, Recommendation, RiskAssessment

router = APIRouter()


# -- Helper ------------------------------------------------------------------

def _report_to_dict(r: Report) -> dict:
    return {
        "id": str(r.id),
        "project_id": str(r.project_id) if r.project_id else None,
        "agent_run_id": str(r.agent_run_id) if r.agent_run_id else None,
        "title": r.title,
        "report_type": r.report_type,
        "status": r.status,
        "quality_score": r.quality_score,
        "reviewer_decision": r.reviewer_decision,
        "word_count": r.word_count,
        "generation_ms": r.generation_ms,
        "download_count": r.download_count,
        "is_pinned": r.is_pinned,
        "key_findings": r.key_findings or [],
        "recommendations": r.recommendations or [],
        "major_risks": r.major_risks or [],
        "business_impact": r.business_impact,
        "problem_statement": r.problem_statement,
        "project_objective": r.project_objective,
        "dataset_summary": r.dataset_summary,
        "model_performance": r.model_performance or {},
        "next_steps": r.next_steps or [],
        "report_markdown": r.report_markdown,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "updated_at": r.updated_at.isoformat() if r.updated_at else None,
    }


# -- Reports ------------------------------------------------------------------

@router.get("/reports", summary="List all reports for the current user")
def list_reports(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    status: str | None = Query(None),
    project_id: str | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real reports from PostgreSQL. Empty list for new users."""
    q = db.query(Report).filter(Report.user_id == current_user.id)
    if status:
        q = q.filter(Report.status == status)
    if project_id:
        try:
            q = q.filter(Report.project_id == uuid.UUID(project_id))
        except ValueError:
            pass
    reports = q.order_by(Report.created_at.desc()).offset(skip).limit(limit).all()
    total = db.query(Report).filter(Report.user_id == current_user.id).count()
    return {
        "items": [_report_to_dict(r) for r in reports],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/reports/{report_id}", summary="Get a single report by ID")
def get_report(
    report_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")
    return _report_to_dict(r)


@router.get("/projects/{project_id}/reports", summary="Get reports for a project")
def list_project_reports(
    project_id: uuid.UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reports = (
        db.query(Report)
        .filter(Report.project_id == project_id)
        .order_by(Report.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    total = db.query(Report).filter(Report.project_id == project_id).count()
    return {
        "items": [_report_to_dict(r) for r in reports],
        "total": total,
    }


@router.patch("/reports/{report_id}/pin", summary="Pin or unpin a report")
def toggle_pin_report(
    report_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = db.query(Report).filter(Report.id == report_id, Report.user_id == current_user.id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")
    r.is_pinned = not r.is_pinned
    db.commit()
    db.refresh(r)
    return _report_to_dict(r)


@router.delete("/reports/{report_id}", status_code=204, summary="Delete a report")
def delete_report(
    report_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = db.query(Report).filter(Report.id == report_id, Report.user_id == current_user.id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")
    db.delete(r)
    db.commit()


# -- Analytics ----------------------------------------------------------------

@router.get("/analytics", summary="Platform analytics summary")
def get_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns real analytics from DB counts. No simulated data."""
    from app.models.agent_run import AgentRun
    from app.models.dataset import Dataset
    from app.models.document import Document
    from app.models.workspace import Workspace
    from app.models.project import Project

    total_reports = db.query(Report).filter(Report.user_id == current_user.id).count()
    total_agent_runs = db.query(AgentRun).filter(AgentRun.user_id == current_user.id).count()
    total_datasets = db.query(Dataset).count()
    total_documents = db.query(Document).count()

    # Quality trend from real reports
    recent_reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id, Report.quality_score.isnot(None))
        .order_by(Report.created_at.desc())
        .limit(7)
        .all()
    )
    quality_trend = [r.quality_score for r in reversed(recent_reports)]

    # Completed runs
    completed_runs = (
        db.query(AgentRun)
        .filter(AgentRun.user_id == current_user.id, AgentRun.status == "completed")
        .count()
    )

    return {
        "total_reports": total_reports,
        "total_agent_runs": total_agent_runs,
        "completed_runs": completed_runs,
        "total_datasets": total_datasets,
        "total_documents": total_documents,
        "quality_trend": quality_trend,
        "avg_quality_score": (
            sum(quality_trend) / len(quality_trend) if quality_trend else None
        ),
    }


@router.get("/analytics/business", summary="Business analytics")
def get_business_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Business-level analytics from real project data."""
    from app.models.project import Project
    from app.models.workspace import Workspace

    projects = db.query(Project).filter(Project.created_by == current_user.id).all()
    reports = db.query(Report).filter(Report.user_id == current_user.id).all()

    total_findings = sum(len(r.key_findings or []) for r in reports)
    total_recommendations = sum(len(r.recommendations or []) for r in reports)

    return {
        "total_projects": len(projects),
        "total_reports": len(reports),
        "total_findings": total_findings,
        "total_recommendations": total_recommendations,
        "projects_by_status": {
            "draft": sum(1 for p in projects if p.status == "draft"),
            "running": sum(1 for p in projects if p.status == "running"),
            "completed": sum(1 for p in projects if p.status == "completed"),
            "failed": sum(1 for p in projects if p.status == "failed"),
        },
    }


# -- Insights / Recommendations / Risks --------------------------------------

@router.get("/insights", summary="Insights extracted from reports")
def get_insights(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Real insights from report key_findings. Empty for new users."""
    reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id, Report.status == "ready")
        .order_by(Report.created_at.desc())
        .limit(limit)
        .all()
    )
    insights = []
    for r in reports:
        for finding in (r.key_findings or []):
            insights.append({
                "report_id": str(r.id),
                "report_title": r.title,
                "finding": finding,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            })
    return {"items": insights, "total": len(insights)}


@router.get("/recommendations", summary="Recommendations from reports")
def get_recommendations(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Real recommendations from report data."""
    reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id, Report.status == "ready")
        .order_by(Report.created_at.desc())
        .limit(limit)
        .all()
    )
    recs = []
    for r in reports:
        for rec in (r.recommendations or []):
            if isinstance(rec, str):
                recs.append({"text": rec, "report_id": str(r.id), "report_title": r.title})
            elif isinstance(rec, dict):
                recs.append({**rec, "report_id": str(r.id), "report_title": r.title})
    return {"items": recs, "total": len(recs)}


@router.get("/risks", summary="Risk assessments from reports")
def get_risks(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Real risk assessments from report data."""
    reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id, Report.status == "ready")
        .order_by(Report.created_at.desc())
        .limit(limit)
        .all()
    )
    risks = []
    for r in reports:
        for risk in (r.major_risks or []):
            risks.append({
                "risk": risk,
                "report_id": str(r.id),
                "report_title": r.title,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            })
    return {"items": risks, "total": len(risks)}


@router.get("/activity", summary="Recent platform activity")
def get_activity(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Activity feed from real agent runs and reports."""
    from app.models.agent_run import AgentRun
    agent_runs = (
        db.query(AgentRun)
        .filter(AgentRun.user_id == current_user.id)
        .order_by(AgentRun.created_at.desc())
        .limit(limit)
        .all()
    )
    activity = []
    for run in agent_runs:
        activity.append({
            "type": "agent_run",
            "id": str(run.id),
            "status": run.status,
            "objective": run.objective,
            "created_at": run.created_at.isoformat() if run.created_at else None,
        })
    return {"items": activity, "total": len(activity)}


@router.get("/notifications", summary="Notifications")
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns empty notifications for new users."""
    from app.models.agent_run import AgentRun
    # Show pending approvals as notifications
    pending = (
        db.query(AgentRun)
        .filter(
            AgentRun.user_id == current_user.id,
            AgentRun.status == "awaiting_approval",
        )
        .all()
    )
    notifications = [
        {
            "id": str(r.id),
            "type": "approval_required",
            "message": f"Agent run requires your approval: {r.objective[:60]}",
            "agent_run_id": str(r.id),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in pending
    ]
    return {"items": notifications, "total": len(notifications)}


@router.get("/usage", summary="Usage metrics")
def get_usage(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Real usage metrics from DB."""
    from app.models.agent_run import AgentRun
    from app.models.dataset import Dataset
    from app.models.document import Document

    return {
        "agent_runs": db.query(AgentRun).filter(AgentRun.user_id == current_user.id).count(),
        "reports_generated": db.query(Report).filter(Report.user_id == current_user.id).count(),
        "datasets_uploaded": db.query(Dataset).count(),
        "documents_indexed": db.query(Document).count(),
    }
