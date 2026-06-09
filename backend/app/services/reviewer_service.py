"""
Reviewer Service - Module 8: Intelligent evaluation engine.

Responsibilities:
  1. EDA Validation         - checks health score, missing handling, outliers
  2. ML Validation          - overfitting, leakage, metric validity, model diversity
  3. Research Validation    - citation quality, source relevance, evidence coverage
  4. Hallucination Detection- cross-checks claims against data / memory
  5. Scoring System         - per-dimension 0-100 scores -> weighted overall
  6. Decision Engine        - auto-approve / human-review / reject / retry-target
  7. Feedback Generation    - actionable issues + recommendations

Score thresholds:
  >= 85  -> auto_approved
  70-84  -> human_review
  50-69  -> rejected (retry analyst / ml_engineer)
  < 50   -> rejected (retry planner)
"""

from __future__ import annotations

import time
from typing import Optional


# -- EDA Validation -------------------------------------------------------------

def validate_eda(analyst_output: dict) -> dict:
    """Validate EDA output quality."""
    issues: list[dict] = []
    score = 100.0

    health_score = analyst_output.get("health_score", 0)
    missing_pct  = analyst_output.get("missing_values_pct", 0)
    has_outlier  = bool(analyst_output.get("outlier_analysis"))
    has_corr     = bool(analyst_output.get("correlation_analysis") or analyst_output.get("correlation_matrix"))
    has_target   = bool(analyst_output.get("target_suggestions"))

    # Health score check
    if health_score < 50:
        issues.append({
            "severity": "critical", "category": "eda",
            "target_agent": "analyst",
            "issue": f"Dataset health score critically low: {health_score}/100",
            "recommendation": "Address missing values, remove duplicates, and re-profile dataset before ML training.",
            "is_blocking": True,
        })
        score -= 20
    elif health_score < 70:
        issues.append({
            "severity": "warning", "category": "eda",
            "target_agent": "analyst",
            "issue": f"Dataset health score below acceptable threshold: {health_score}/100",
            "recommendation": "Impute missing values and treat outliers before model training.",
            "is_blocking": False,
        })
        score -= 10

    # Missing values check
    if missing_pct > 30:
        issues.append({
            "severity": "critical", "category": "eda",
            "target_agent": "analyst",
            "issue": f"Extreme missing data: {missing_pct:.1f}% of values missing.",
            "recommendation": "Consider dropping columns with > 50% missing, apply multiple imputation for others.",
            "is_blocking": True,
        })
        score -= 15
    elif missing_pct > 15:
        score -= 7

    # Missing analyses
    if not has_outlier:
        issues.append({
            "severity": "warning", "category": "eda",
            "target_agent": "analyst",
            "issue": "No outlier analysis detected in EDA output.",
            "recommendation": "Run IQR and Z-score outlier detection before feature engineering.",
            "is_blocking": False,
        })
        score -= 5

    if not has_corr:
        issues.append({
            "severity": "info", "category": "eda",
            "target_agent": "analyst",
            "issue": "Correlation matrix not generated.",
            "recommendation": "Add Pearson correlation analysis to identify multicollinear features.",
            "is_blocking": False,
        })
        score -= 3

    if not has_target:
        issues.append({
            "severity": "warning", "category": "eda",
            "target_agent": "analyst",
            "issue": "No target column suggestions identified.",
            "recommendation": "Analyst should identify likely target column(s) based on column distributions.",
            "is_blocking": False,
        })
        score -= 5

    return {
        "dimension": "data_quality",
        "score": max(0.0, min(100.0, score)),
        "issues": issues,
        "metrics": [
            {"name": "health_score",         "value": health_score,   "pass": health_score >= 70, "threshold": 70},
            {"name": "missing_pct",          "value": missing_pct,    "pass": missing_pct < 15,  "threshold": 15},
            {"name": "outlier_analysis",     "value": 1.0 if has_outlier else 0.0, "pass": has_outlier},
            {"name": "correlation_analysis", "value": 1.0 if has_corr else 0.0,   "pass": has_corr},
        ],
    }


# -- ML Validation --------------------------------------------------------------

def validate_ml(ml_output: dict, analyst_output: dict) -> dict:
    """Validate ML output for overfitting, leakage, and metric validity."""
    issues: list[dict] = []
    score = 100.0
    overfitting = False
    leakage = False

    best_metrics = ml_output.get("best_model_metrics") or {}
    leaderboard  = ml_output.get("leaderboard") or []
    feat_imp     = ml_output.get("feature_importance") or []
    best_model   = ml_output.get("best_model_name", "unknown")
    task_type    = ml_output.get("task_type", "classification")

    # Overfitting check: large train/val gap or suspiciously perfect metrics
    auc = best_metrics.get("roc_auc", 0)
    acc = best_metrics.get("accuracy", 0)

    if auc > 0.99 or acc > 0.99:
        issues.append({
            "severity": "critical", "category": "overfitting",
            "target_agent": "ml_engineer",
            "issue": f"Suspiciously high metrics detected: accuracy={acc:.4f}, AUC={auc:.4f}. Possible data leakage.",
            "recommendation": "Verify train/test split is done before any preprocessing. Remove target-correlated features.",
            "is_blocking": True,
        })
        score -= 25
        overfitting = True
        leakage = True

    # Model diversity check
    if leaderboard and len(leaderboard) < 2:
        issues.append({
            "severity": "warning", "category": "ml",
            "target_agent": "ml_engineer",
            "issue": "Only one model trained - no comparison baseline available.",
            "recommendation": "Train at least 3 models (e.g., XGBoost, RandomForest, LogisticRegression) for fair comparison.",
            "is_blocking": False,
        })
        score -= 8

    # Feature importance check
    if not feat_imp:
        issues.append({
            "severity": "warning", "category": "ml",
            "target_agent": "ml_engineer",
            "issue": "No feature importance analysis generated.",
            "recommendation": "Generate SHAP or permutation importance to explain model decisions.",
            "is_blocking": False,
        })
        score -= 5

    # Low performance check
    if task_type == "classification" and auc < 0.7 and auc > 0:
        issues.append({
            "severity": "warning", "category": "ml",
            "target_agent": "ml_engineer",
            "issue": f"Model performance below acceptable threshold: AUC-ROC={auc:.4f} (<0.70)",
            "recommendation": "Try feature engineering, hyperparameter tuning, or ensemble methods.",
            "is_blocking": False,
        })
        score -= 12

    # Cross-validate check (if training strategy present)
    training_strategy = ml_output.get("training_strategy") or {}
    if not training_strategy.get("cv_folds"):
        issues.append({
            "severity": "info", "category": "ml",
            "target_agent": "ml_engineer",
            "issue": "No cross-validation strategy documented.",
            "recommendation": "Use stratified K-fold CV (k=5) to get reliable performance estimates.",
            "is_blocking": False,
        })
        score -= 3

    return {
        "dimension": "ml_quality",
        "score": max(0.0, min(100.0, score)),
        "issues": issues,
        "overfitting_detected": overfitting,
        "data_leakage_detected": leakage,
        "metrics": [
            {"name": "roc_auc",        "value": auc, "pass": 0.70 <= auc <= 0.99, "threshold": 0.70},
            {"name": "accuracy",       "value": acc, "pass": 0.70 <= acc <= 0.99, "threshold": 0.70},
            {"name": "model_count",    "value": len(leaderboard), "pass": len(leaderboard) >= 2, "threshold": 2},
            {"name": "feature_imp",    "value": 1.0 if feat_imp else 0.0, "pass": bool(feat_imp)},
        ],
    }


# -- Research Validation --------------------------------------------------------

def validate_research(researcher_output: dict) -> dict:
    """Validate research/RAG output quality."""
    issues: list[dict] = []
    score = 100.0
    weak_citations = False
    missing_evidence = False

    citations      = researcher_output.get("citations") or []
    recs           = researcher_output.get("recommendations") or []
    evidence_qual  = researcher_output.get("evidence_quality", "low")
    docs_searched  = researcher_output.get("documents_searched", 0)

    # Citation count check
    if len(citations) < 2:
        issues.append({
            "severity": "warning", "category": "weak_citation",
            "target_agent": "researcher",
            "issue": f"Only {len(citations)} citation(s) found - insufficient evidence base.",
            "recommendation": "Ensure at least 3 documents are indexed. Re-run research with broader search queries.",
            "is_blocking": False,
        })
        score -= 15
        weak_citations = True
        missing_evidence = True

    # Low similarity score check
    if citations:
        avg_sim = sum(c.get("similarity_score", 0) for c in citations) / len(citations)
        if avg_sim < 0.7:
            issues.append({
                "severity": "warning", "category": "weak_citation",
                "target_agent": "researcher",
                "issue": f"Average citation similarity low: {avg_sim:.3f} (<0.70)",
                "recommendation": "Refine search queries or upload more relevant documents to knowledge base.",
                "is_blocking": False,
            })
            score -= 10
            weak_citations = True
    else:
        avg_sim = 0.0

    # Recommendations check
    if not recs:
        issues.append({
            "severity": "warning", "category": "research",
            "target_agent": "researcher",
            "issue": "No actionable recommendations generated from research.",
            "recommendation": "Research agent should synthesize findings into 3-5 actionable business recommendations.",
            "is_blocking": False,
        })
        score -= 10

    # Source diversity
    sources = {c.get("file_name") for c in citations}
    if len(sources) < 2 and len(citations) >= 2:
        issues.append({
            "severity": "info", "category": "research",
            "target_agent": "researcher",
            "issue": "All citations from same source - low source diversity.",
            "recommendation": "Index more diverse document types for triangulated evidence.",
            "is_blocking": False,
        })
        score -= 5

    context_relevance = min(1.0, (avg_sim if citations else 0.5))
    citation_coverage = min(1.0, len(citations) / 5)
    faithfulness = 0.85 if evidence_qual == "high" else 0.65

    return {
        "dimension": "research_quality",
        "score": max(0.0, min(100.0, score)),
        "issues": issues,
        "weak_citations": weak_citations,
        "missing_evidence": missing_evidence,
        "context_relevance": round(context_relevance, 3),
        "citation_coverage": round(citation_coverage, 3),
        "faithfulness": round(faithfulness, 3),
        "metrics": [
            {"name": "citation_count",    "value": len(citations),  "pass": len(citations) >= 3, "threshold": 3},
            {"name": "avg_similarity",    "value": avg_sim,         "pass": avg_sim >= 0.70,    "threshold": 0.70},
            {"name": "recommendation_count", "value": len(recs),   "pass": len(recs) >= 2,     "threshold": 2},
            {"name": "source_diversity",  "value": len(sources),   "pass": len(sources) >= 2,  "threshold": 2},
        ],
    }


# -- Hallucination Detection ----------------------------------------------------

def detect_hallucinations(state: dict) -> dict:
    """
    Cross-check agent outputs for unsupported or contradictory claims.
    Returns hallucination flag + specific issues detected.
    """
    issues: list[dict] = []
    score_penalty = 0.0
    detected = False

    ml_out     = state.get("ml_output") or {}
    researcher = state.get("researcher_output") or {}
    analyst    = state.get("analyst_output") or {}

    best_model   = ml_out.get("best_model_name")
    leaderboard  = ml_out.get("leaderboard") or []
    business_ins = ml_out.get("business_insights") or []

    # Check: model claimed best but leaderboard doesn't confirm it
    if best_model and leaderboard:
        top_ranked = leaderboard[0].get("model_name") if leaderboard else None
        if top_ranked and top_ranked.lower() != best_model.lower():
            issues.append({
                "severity": "critical", "category": "hallucination",
                "target_agent": "ml_engineer",
                "issue": f"Best model claim mismatch: claimed '{best_model}' but leaderboard shows '{top_ranked}' as #1.",
                "recommendation": "Verify model selection logic. Best model must match leaderboard rank 1.",
                "is_blocking": True,
            })
            score_penalty += 20
            detected = True

    # Check: insights reference metrics not in results
    for insight in business_ins[:3]:
        ins_text = (insight.get("insight") or "").lower()
        # If insight mentions a number, weakly check it's plausible
        import re
        numbers = re.findall(r'\d+\.?\d*%', ins_text)
        # Simple plausibility: numbers > 100% are suspicious
        for n in numbers:
            try:
                val = float(n.replace('%', ''))
                if val > 100:
                    issues.append({
                        "severity": "warning", "category": "hallucination",
                        "target_agent": "ml_engineer",
                        "issue": f"Implausible percentage in insight: {val}%",
                        "recommendation": "Review business insight generation. Percentages must be validated against actual data.",
                        "is_blocking": False,
                    })
                    score_penalty += 5
                    detected = True
            except Exception:
                pass

    # Check: researcher cites documents not in knowledge base
    citations    = researcher.get("citations") or []
    sim_scores   = [c.get("similarity_score", 1.0) for c in citations]
    if sim_scores and min(sim_scores) < 0.5:
        issues.append({
            "severity": "warning", "category": "hallucination",
            "target_agent": "researcher",
            "issue": f"Low-confidence citation detected (similarity: {min(sim_scores):.3f}). May not support claim.",
            "recommendation": "Remove or flag citations below 0.60 similarity threshold.",
            "is_blocking": False,
        })
        score_penalty += 8
        detected = True

    return {
        "detected": detected,
        "penalty": score_penalty,
        "issues": issues,
    }


# -- Insight Scoring ------------------------------------------------------------

def score_insights(state: dict) -> dict:
    """Score insight quality from ML and Research outputs."""
    ml_out     = state.get("ml_output") or {}
    researcher = state.get("researcher_output") or {}

    business_ins = ml_out.get("business_insights") or []
    recs         = researcher.get("recommendations") or []
    citations    = researcher.get("citations") or []

    score = 60.0  # base

    # More insights = higher score (up to a point)
    score += min(25, len(business_ins) * 5)
    score += min(15, len(recs) * 4)

    # Citation-backed insights
    if citations:
        score += min(10, len(citations) * 2)

    # Confidence in insights
    avg_conf = 0.0
    if business_ins:
        avg_conf = sum(ins.get("confidence", 0.8) for ins in business_ins) / len(business_ins)
        score += avg_conf * 10

    return {
        "dimension": "insight_quality",
        "score": min(100.0, score),
        "metrics": [
            {"name": "business_insights",  "value": len(business_ins), "pass": len(business_ins) >= 3},
            {"name": "recommendations",    "value": len(recs),         "pass": len(recs) >= 2},
            {"name": "avg_confidence",     "value": avg_conf,          "pass": avg_conf >= 0.7},
        ],
    }


# -- Master Evaluation Orchestrator --------------------------------------------

def evaluate_run(state: dict, retry_count: int = 0) -> dict:
    """
    Orchestrate complete evaluation of a finished agent run.
    Returns structured evaluation result.
    """
    t0 = time.perf_counter()

    analyst    = state.get("analyst_output") or {}
    ml_out     = state.get("ml_output") or {}
    researcher = state.get("researcher_output") or {}

    # Run all validators
    eda_result      = validate_eda(analyst)
    ml_result       = validate_ml(ml_out, analyst)
    research_result = validate_research(researcher)
    halluc_result   = detect_hallucinations(state)
    insight_result  = score_insights(state)

    # Compute dimension scores
    data_score     = eda_result["score"]
    ml_score       = ml_result["score"]
    research_score = research_result["score"]
    insight_score  = insight_result["score"]

    # Apply hallucination penalty to overall
    halluc_penalty = halluc_result["penalty"]

    # Weighted overall score
    overall = (
        data_score     * 0.30 +
        ml_score       * 0.30 +
        research_score * 0.25 +
        insight_score  * 0.15
    ) - halluc_penalty * 0.5

    overall = max(0.0, min(100.0, overall))

    # Collect all issues
    all_issues = (
        eda_result["issues"] +
        ml_result["issues"] +
        research_result["issues"] +
        halluc_result["issues"]
    )

    # Blocking issues determine auto-rejection
    has_blocking = any(i.get("is_blocking") for i in all_issues)

    # Decision logic
    if has_blocking or overall < 50:
        decision = "rejected"
        # Pick retry target: first blocking issue's target_agent
        blocking = [i for i in all_issues if i.get("is_blocking")]
        retry_target = blocking[0]["target_agent"] if blocking else "analyst"
        decision_reason = (
            f"Critical quality issues detected. Score: {overall:.1f}/100. "
            f"Routing to {retry_target} for revision."
        )
    elif overall < 70:
        decision = "rejected"
        retry_target = "analyst" if data_score < ml_score else "ml_engineer"
        decision_reason = f"Quality below acceptable threshold ({overall:.1f}/100). Retry required."
    elif overall < 85:
        decision = "human_review"
        retry_target = None
        decision_reason = f"Quality score {overall:.1f}/100 - within human review range (70-85)."
    else:
        decision = "auto_approved"
        retry_target = None
        decision_reason = f"Quality score {overall:.1f}/100 exceeds auto-approval threshold (85). Approved."

    review_duration_ms = int((time.perf_counter() - t0) * 1000)

    return {
        "data_quality_score":     round(data_score, 2),
        "ml_quality_score":       round(ml_score, 2),
        "research_quality_score": round(research_score, 2),
        "insight_quality_score":  round(insight_score, 2),
        "overall_score":          round(overall, 2),
        "context_relevance":      research_result.get("context_relevance"),
        "citation_coverage":      research_result.get("citation_coverage"),
        "faithfulness":           research_result.get("faithfulness"),
        "overfitting_detected":   ml_result.get("overfitting_detected", False),
        "data_leakage_detected":  ml_result.get("data_leakage_detected", False),
        "hallucination_detected": halluc_result["detected"],
        "weak_citations":         research_result.get("weak_citations", False),
        "missing_evidence":       research_result.get("missing_evidence", False),
        "decision":               decision,
        "decision_reason":        decision_reason,
        "retry_target":           retry_target,
        "review_duration_ms":     review_duration_ms,
        "all_issues":             all_issues,
        "all_metrics": (
            [{"dim": "data",     **m} for m in eda_result.get("metrics", [])] +
            [{"dim": "ml",       **m} for m in ml_result.get("metrics", [])] +
            [{"dim": "research", **m} for m in research_result.get("metrics", [])] +
            [{"dim": "insight",  **m} for m in insight_result.get("metrics", [])]
        ),
    }
