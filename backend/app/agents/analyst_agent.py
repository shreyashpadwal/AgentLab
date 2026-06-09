"""
Data Analyst Agent - performs REAL EDA using pandas + matplotlib.
Generates: correlation_heatmap.png, missing_values.png, class_distribution.png
Strictly NO model selection, training, or code execution.
"""
from __future__ import annotations
from app.agents.base_agent import BaseAgent


class AnalystAgent(BaseAgent):
    name = "analyst"
    description = "Data Analyst Agent"

    def run(self, state: dict) -> dict:
        dataset_info  = state.get("dataset_info") or {}
        planner_output = state.get("planner_output") or {}
        run_id        = state.get("run_id")

        file_path  = dataset_info.get("file_path")
        hint_target = planner_output.get("hint_target") or dataset_info.get("hint_target")

        # -- Resolve to absolute path ------------------------------------------
        abs_path = None
        if file_path:
            try:
                from app.services.storage_service import get_abs_path
                abs_path = str(get_abs_path(file_path))
                print(f"[AnalystAgent] File: {abs_path}")
            except Exception as e:
                print(f"[AnalystAgent] Path error: {e}")
                abs_path = file_path

        # -- Run real profiling ------------------------------------------------
        profile = {}
        if abs_path:
            try:
                from app.services.profiling_service import profile_dataset
                print(f"[AnalystAgent] Starting EDA: target_hint={hint_target} run_id={run_id}")
                profile = profile_dataset(abs_path, hint_target, run_id=run_id)
                if profile.get("status") == "completed":
                    print(f"[AnalystAgent] EDA done: {profile['row_count']:,} rows, "
                          f"grade={profile.get('health_grade')}, "
                          f"charts={list(profile.get('chart_paths', {}).keys())}")
                else:
                    print(f"[AnalystAgent] EDA failed: {profile.get('error')}")
            except Exception as exc:
                print(f"[AnalystAgent] Profiling exception: {exc}")
                import traceback; traceback.print_exc()
                profile = {"status": "failed", "error": str(exc)}

        # -- Fail if no file and no profile ------------------------------------
        if not profile or profile.get("status") == "failed":
            err = profile.get("error", "No dataset file available for analysis.")
            return {
                **state,
                "analyst_output": {"status": "failed", "error": err},
                "current_agent": "failed",
                "status": "failed",
            }

        # -- Determine next agent ----------------------------------------------
        has_docs = planner_output.get("has_documents", False) or \
                   (state.get("document_info") or {}).get("count", 0) > 0
        next_agent = "researcher" if has_docs else "ml_engineer"

        # Update planner hint_target if analyst found one
        if profile.get("target_col") and not planner_output.get("hint_target"):
            planner_output = {**planner_output, "hint_target": profile["target_col"]}

        print(f"[AnalystAgent] -> next: {next_agent}")
        return {
            **state,
            "analyst_output": profile,
            "planner_output": planner_output,
            "current_agent": next_agent,
            "revision_target": None,
            "reviewer_feedback": None,
        }
