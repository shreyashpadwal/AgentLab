"""
Reviewer Agent - validates outputs from all prior agents.
Confirms metrics, artifacts, and best model. Does NOT train or execute code.
"""
from __future__ import annotations
from app.agents.base_agent import BaseAgent


class ReviewerAgent(BaseAgent):
    name = "reviewer"
    description = "Reviewer Agent"

    def run(self, state: dict) -> dict:
        executor_output = state.get("executor_output") or {}
        analyst_output  = state.get("analyst_output") or {}
        ml_output       = state.get("ml_output") or {}
        research_output = state.get("research_output") or {}
        run_id          = state.get("run_id", "")

        checks: list[dict] = []
        issues: list[str]  = []

        # -- Check 1: Dataset processed ----------------------------------------
        rows = analyst_output.get("row_count", 0)
        checks.append({
            "check": "Dataset Processed",
            "passed": rows > 0,
            "detail": f"{rows:,} rows analyzed" if rows > 0 else "No dataset analysis found",
        })
        if rows == 0:
            issues.append("Dataset not processed")

        # -- Check 2: Training completed ---------------------------------------
        exec_status = executor_output.get("status", "")
        checks.append({
            "check": "Model Training Completed",
            "passed": exec_status == "completed",
            "detail": (
                f"Trained {len(executor_output.get('leaderboard', []))} model(s)"
                if exec_status == "completed"
                else executor_output.get("error", "Training not completed")
            ),
        })
        if exec_status != "completed":
            issues.append("Model training did not complete")

        # -- Check 3: Metrics sanity -------------------------------------------
        best_metrics = executor_output.get("best_model_metrics", {})
        task_type    = ml_output.get("task_type", "classification")
        metrics_ok   = False
        metric_detail = "No metrics found"

        if best_metrics:
            if task_type == "classification":
                auc = best_metrics.get("roc_auc", 0)
                acc = best_metrics.get("accuracy", 0)
                # Sanity: real models won't get perfect 1.0 on large diverse datasets
                metrics_ok = 0.4 <= auc <= 1.0 and 0.4 <= acc <= 1.0
                metric_detail = f"AUC={auc:.4f}, Accuracy={acc:.4f}"
                if auc == 1.0:
                    metric_detail += " [!] Perfect AUC - may indicate data leakage or trivial target"
            else:
                r2 = best_metrics.get("r2_score", -999)
                metrics_ok = -1.0 <= r2 <= 1.0
                metric_detail = f"R²={r2:.4f}"

        checks.append({
            "check": "Metrics Validated",
            "passed": metrics_ok,
            "detail": metric_detail,
        })
        if not metrics_ok:
            issues.append(f"Metrics validation failed: {metric_detail}")

        # -- Check 4: Artifacts generated -------------------------------------
        artifacts = executor_output.get("artifacts", [])
        required  = {"model.pkl", "metrics.json", "predictions.csv"}
        found     = set(artifacts)
        missing   = required - found
        artifact_ok = len(missing) == 0
        checks.append({
            "check": "Artifacts Generated",
            "passed": artifact_ok,
            "detail": (
                f"{len(artifacts)} artifacts: {', '.join(sorted(artifacts)[:5])}"
                if artifact_ok
                else f"Missing: {', '.join(missing)}"
            ),
        })
        if not artifact_ok:
            issues.append(f"Missing artifacts: {missing}")

        # -- Check 5: Best model confirmed -------------------------------------
        best_model = executor_output.get("best_model_name", "")
        checks.append({
            "check": "Best Model Confirmed",
            "passed": bool(best_model),
            "detail": f"Best model: {best_model}" if best_model else "No best model identified",
        })

        # -- Check 6: Research findings (optional) -----------------------------
        if research_output.get("status") not in ("skipped", None):
            n_findings = len(research_output.get("findings", []))
            checks.append({
                "check": "Research Findings Extracted",
                "passed": n_findings > 0,
                "detail": f"{n_findings} relevant findings from documents",
            })

        # -- Overall verdict ---------------------------------------------------
        all_passed   = all(c["passed"] for c in checks if c["check"] != "Research Findings Extracted")
        n_passed     = sum(1 for c in checks if c["passed"])
        n_total      = len(checks)

        if all_passed:
            verdict = "approved"
            summary = (
                f"OK All {n_passed}/{n_total} validation checks passed. "
                f"Best model: {best_model}. Metrics validated. Artifacts confirmed. "
                "Proceeding to Report Writer."
            )
            next_status = "awaiting_approval"
            next_agent  = "awaiting_approval"
        else:
            verdict = "approved_with_warnings"
            summary = (
                f"[!] {n_passed}/{n_total} checks passed. "
                f"Issues: {'; '.join(issues)}. "
                "Proceeding to Report Writer with available outputs."
            )
            next_status = "awaiting_approval"
            next_agent  = "awaiting_approval"

        reviewer_output = {
            "status": "completed",
            "verdict": verdict,
            "checks": checks,
            "issues": issues,
            "n_passed": n_passed,
            "n_total": n_total,
            "best_model": best_model,
            "best_metrics": best_metrics,
            "validation_summary": summary,
            "summary_text": summary,
        }

        print(f"[ReviewerAgent] Verdict: {verdict} ({n_passed}/{n_total} checks passed)")
        return {
            **state,
            "reviewer_output": reviewer_output,
            "reviewer_feedback": None,
            "revision_target": None,
            "current_agent": next_agent,
            "status": next_status,
        }
