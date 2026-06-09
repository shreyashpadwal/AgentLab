"""
Report Agent - generates final_report.pdf from all prior agent outputs.
Runs AFTER human approval. Saves PDF artifact.
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from app.agents.base_agent import BaseAgent


class ReportAgent(BaseAgent):
    name = "report_writer"
    description = "Report Writer Agent"

    def __call__(self, state: dict) -> dict:
        """Override __call__ to skip BaseAgent timing wrapper for direct invocation."""
        state = self._add_event(state, "started", "Report Writer Agent started")
        try:
            result = self.run(state)
            state = self._add_event(result, "completed", "Report Writer Agent completed")
            return state
        except Exception as exc:
            state = self._add_event(state, "failed", f"Report Writer failed: {exc}")
            return {**state, "status": "failed", "errors": state.get("errors", []) + [str(exc)]}

    def run(self, state: dict) -> dict:
        planner_output  = state.get("planner_output") or {}
        analyst_output  = state.get("analyst_output") or {}
        ml_output       = state.get("ml_output") or {}
        executor_output = state.get("executor_output") or {}
        research_output = state.get("research_output") or {}
        reviewer_output = state.get("reviewer_output") or {}
        run_id          = state.get("run_id", "unknown")
        objective       = state.get("objective", "Data Science Analysis")

        print(f"[ReportAgent] Generating report for run_id={run_id}")

        try:
            from app.services.report_service import generate_pdf_report
            report_path = generate_pdf_report(
                run_id=run_id,
                objective=objective,
                planner_output=planner_output,
                analyst_output=analyst_output,
                ml_output=ml_output,
                executor_output=executor_output,
                research_output=research_output,
                reviewer_output=reviewer_output,
            )
            print(f"[ReportAgent] PDF saved: {report_path}")
        except Exception as exc:
            import traceback; traceback.print_exc()
            print(f"[ReportAgent] PDF generation failed: {exc}")
            report_path = None

        # Also save metrics.json if not already saved
        try:
            from app.services import artifact_service
            existing = artifact_service.list_artifacts(run_id)
            existing_names = {a["filename"] for a in existing}
            if "metrics.json" not in existing_names and executor_output:
                artifact_service.save_json(run_id, "metrics.json", {
                    "best_model": executor_output.get("best_model_name"),
                    "best_metrics": executor_output.get("best_model_metrics"),
                    "leaderboard": executor_output.get("leaderboard", []),
                    "train_rows": executor_output.get("train_rows"),
                    "test_rows": executor_output.get("test_rows"),
                })
        except Exception as exc:
            print(f"[ReportAgent] metrics.json save failed: {exc}")

        artifacts = []
        try:
            from app.services import artifact_service
            artifacts = [a["filename"] for a in artifact_service.list_artifacts(run_id)]
        except Exception:
            pass

        best_model   = executor_output.get("best_model_name", "N/A")
        best_metrics = executor_output.get("best_model_metrics", {})
        task_type    = ml_output.get("task_type", "classification")

        if task_type == "classification":
            metric_str = (f"AUC={best_metrics.get('roc_auc', 'N/A')}, "
                          f"Accuracy={best_metrics.get('accuracy', 'N/A')}, "
                          f"F1={best_metrics.get('f1_score', 'N/A')}")
        else:
            metric_str = (f"R²={best_metrics.get('r2_score', 'N/A')}, "
                          f"MAE={best_metrics.get('mae', 'N/A')}")

        report_output = {
            "status": "completed",
            "pdf_generated": report_path is not None,
            "pdf_path": str(report_path) if report_path else None,
            "pdf_url": f"/api/v1/agent-runs/artifacts/{run_id}/final_report.pdf" if report_path else None,
            "artifacts": artifacts,
            "best_model": best_model,
            "best_metrics": best_metrics,
            "summary_text": (
                f"Report generated. Best model: {best_model}. "
                f"Metrics: {metric_str}. "
                f"Artifacts: {len(artifacts)} files. "
                f"{'PDF report available.' if report_path else 'PDF generation failed.'}"
            ),
        }

        return {
            **state,
            "report_output": report_output,
            "status": "completed",
            "current_agent": "completed",
        }
