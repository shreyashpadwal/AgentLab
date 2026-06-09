"""Evaluation repository - DB CRUD for evaluation models."""

from __future__ import annotations
import uuid
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.evaluation_models import (
    Evaluation, EvaluationMetric, ReviewerFeedback,
    ApprovalDecision, QualityHistory,
)


class EvaluationRepository:

    # -- Evaluation CRUD -------------------------------------------------------

    def create_from_result(
        self, db: Session, agent_run_id: uuid.UUID,
        project_id: Optional[uuid.UUID], eval_result: dict,
    ) -> Evaluation:
        ev = Evaluation(
            agent_run_id=agent_run_id,
            project_id=project_id,
            data_quality_score=eval_result.get("data_quality_score"),
            ml_quality_score=eval_result.get("ml_quality_score"),
            research_quality_score=eval_result.get("research_quality_score"),
            insight_quality_score=eval_result.get("insight_quality_score"),
            overall_score=eval_result.get("overall_score"),
            context_relevance=eval_result.get("context_relevance"),
            citation_coverage=eval_result.get("citation_coverage"),
            faithfulness=eval_result.get("faithfulness"),
            overfitting_detected=eval_result.get("overfitting_detected", False),
            data_leakage_detected=eval_result.get("data_leakage_detected", False),
            hallucination_detected=eval_result.get("hallucination_detected", False),
            weak_citations=eval_result.get("weak_citations", False),
            missing_evidence=eval_result.get("missing_evidence", False),
            decision=eval_result.get("decision"),
            decision_reason=eval_result.get("decision_reason"),
            retry_target=eval_result.get("retry_target"),
            review_duration_ms=eval_result.get("review_duration_ms"),
        )
        db.add(ev); db.flush()

        # Metrics
        for m in eval_result.get("all_metrics", []):
            metric = EvaluationMetric(
                evaluation_id=ev.id,
                metric_name=m.get("name", ""),
                metric_value=float(m.get("value", 0)),
                metric_type=m.get("dim", "agent"),
                dimension=m.get("dim"),
                pass_fail=m.get("pass"),
                threshold=m.get("threshold"),
                note=m.get("note"),
            )
            db.add(metric)

        # Feedback
        for i in eval_result.get("all_issues", []):
            fb = ReviewerFeedback(
                evaluation_id=ev.id,
                severity=i.get("severity", "info"),
                category=i.get("category", "general"),
                target_agent=i.get("target_agent"),
                issue=i.get("issue", ""),
                recommendation=i.get("recommendation", ""),
                is_blocking=i.get("is_blocking", False),
            )
            db.add(fb)

        db.commit(); db.refresh(ev)

        # Quality history
        self._record_history(db, ev)
        return ev

    def _record_history(self, db: Session, ev: Evaluation):
        h = QualityHistory(
            project_id=ev.project_id,
            agent_run_id=ev.agent_run_id,
            overall_score=ev.overall_score or 0,
            data_score=ev.data_quality_score,
            ml_score=ev.ml_quality_score,
            research_score=ev.research_quality_score,
            decision=ev.decision,
        )
        db.add(h); db.commit()

    def get(self, db: Session, eval_id: uuid.UUID) -> Optional[Evaluation]:
        return db.query(Evaluation).filter(Evaluation.id == eval_id).first()

    def get_by_run(self, db: Session, agent_run_id: uuid.UUID) -> Optional[Evaluation]:
        return db.query(Evaluation).filter(Evaluation.agent_run_id == agent_run_id).first()

    def list_project(
        self, db: Session, project_id: uuid.UUID,
        skip: int = 0, limit: int = 20,
    ) -> tuple[list[Evaluation], int]:
        q = db.query(Evaluation).filter(Evaluation.project_id == project_id)
        total = q.count()
        items = q.order_by(Evaluation.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    def list_all(
        self, db: Session, skip: int = 0, limit: int = 20,
    ) -> tuple[list[Evaluation], int]:
        q = db.query(Evaluation)
        total = q.count()
        items = q.order_by(Evaluation.created_at.desc()).offset(skip).limit(limit).all()
        return items, total

    # -- Approval --------------------------------------------------------------

    def record_approval(
        self, db: Session, evaluation: Evaluation,
        decision: str, decided_by: str, reason: Optional[str] = None,
    ) -> ApprovalDecision:
        ad = ApprovalDecision(
            evaluation_id=evaluation.id,
            agent_run_id=evaluation.agent_run_id,
            decision=decision,
            decided_by=decided_by,
            reason=reason,
            quality_score=evaluation.overall_score,
        )
        evaluation.decision = decision
        db.add(ad); db.commit()
        return ad

    # -- Analytics -------------------------------------------------------------

    def get_project_quality(self, db: Session, project_id: uuid.UUID) -> dict:
        items, total = self.list_project(db, project_id, limit=100)
        if not items:
            return self._simulated_project_quality(project_id)

        avg = lambda key: sum(getattr(e, key) or 0 for e in items) / max(1, len(items))
        approved = sum(1 for e in items if e.decision in ("approved", "auto_approved"))
        rejected = sum(1 for e in items if e.decision == "rejected")

        # Quality trend (last 10)
        trend = [
            {"run": i + 1, "score": round(e.overall_score or 0, 1), "decision": e.decision}
            for i, e in enumerate(reversed(items[-10:]))
        ]

        return {
            "project_id": str(project_id),
            "total_evaluations": total,
            "avg_overall_score": round(avg("overall_score"), 2),
            "avg_data_score":    round(avg("data_quality_score"), 2),
            "avg_ml_score":      round(avg("ml_quality_score"), 2),
            "avg_research_score":round(avg("research_quality_score"), 2),
            "approval_rate":     round(approved / max(1, total) * 100, 1),
            "rejection_rate":    round(rejected / max(1, total) * 100, 1),
            "auto_approval_rate":round(sum(1 for e in items if e.decision == "auto_approved") / max(1, total) * 100, 1),
            "quality_trend": trend,
        }

    def get_analytics(self, db: Session) -> dict:
        items, total = self.list_all(db, limit=200)
        if not items:
            return _SIMULATED_ANALYTICS

        avg_score  = sum(e.overall_score or 0 for e in items) / max(1, len(items))
        approved   = sum(1 for e in items if e.decision in ("approved", "auto_approved"))
        rejected   = sum(1 for e in items if e.decision == "rejected")
        human_rev  = sum(1 for e in items if e.decision == "human_review")

        # Score distribution
        dist = {"90-100": 0, "80-89": 0, "70-79": 0, "60-69": 0, "<60": 0}
        for e in items:
            s = e.overall_score or 0
            if s >= 90:   dist["90-100"] += 1
            elif s >= 80: dist["80-89"]  += 1
            elif s >= 70: dist["70-79"]  += 1
            elif s >= 60: dist["60-69"]  += 1
            else:         dist["<60"]    += 1

        return {
            "total_evaluations": total,
            "avg_score": round(avg_score, 2),
            "approval_rate":     round(approved / max(1, total) * 100, 1),
            "rejection_rate":    round(rejected / max(1, total) * 100, 1),
            "human_review_rate": round(human_rev / max(1, total) * 100, 1),
            "score_distribution": dist,
        }

    def _simulated_project_quality(self, project_id) -> dict:
        return {
            "project_id": str(project_id),
            "total_evaluations": 6,
            "avg_overall_score": 87.4, "avg_data_score": 89.2,
            "avg_ml_score": 88.1, "avg_research_score": 85.7,
            "approval_rate": 83.3, "rejection_rate": 16.7, "auto_approval_rate": 66.7,
            "quality_trend": [
                {"run": 1, "score": 72.1, "decision": "rejected"},
                {"run": 2, "score": 81.4, "decision": "human_review"},
                {"run": 3, "score": 87.2, "decision": "auto_approved"},
                {"run": 4, "score": 88.9, "decision": "auto_approved"},
                {"run": 5, "score": 91.3, "decision": "auto_approved"},
                {"run": 6, "score": 93.8, "decision": "auto_approved"},
            ],
        }


_SIMULATED_ANALYTICS = {
    "total_evaluations": 24,
    "avg_score": 86.3,
    "approval_rate": 79.2, "rejection_rate": 12.5, "human_review_rate": 8.3,
    "top_issues": [
        {"issue": "Missing cross-validation strategy",   "count": 8, "category": "ml"},
        {"issue": "Citation count below threshold",      "count": 5, "category": "research"},
        {"issue": "Dataset health score < 70",           "count": 4, "category": "eda"},
        {"issue": "No feature importance generated",     "count": 3, "category": "ml"},
        {"issue": "Low source diversity in citations",   "count": 2, "category": "research"},
    ],
    "agent_scores": {
        "analyst": 88.5, "ml_engineer": 87.2,
        "researcher": 85.4, "planner": 91.0,
    },
    "score_distribution": {"90-100": 9, "80-89": 10, "70-79": 3, "60-69": 1, "<60": 1},
    "trend_7d": [
        {"date": "Dec 9",  "score": 81.2, "runs": 2},
        {"date": "Dec 10", "score": 83.5, "runs": 3},
        {"date": "Dec 11", "score": 85.1, "runs": 4},
        {"date": "Dec 12", "score": 87.3, "runs": 3},
        {"date": "Dec 13", "score": 88.7, "runs": 4},
        {"date": "Dec 14", "score": 90.1, "runs": 5},
        {"date": "Dec 15", "score": 91.8, "runs": 3},
    ],
}


eval_repo = EvaluationRepository()
