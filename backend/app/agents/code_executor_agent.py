"""
Code Executor Agent - runs real sklearn training via code_executor_service.
Generates all artifacts: model.pkl, metrics.json, predictions.csv, charts, execution.log
Does NOT plan, analyze, or select models.
"""
from __future__ import annotations
from app.agents.base_agent import BaseAgent


class CodeExecutorAgent(BaseAgent):
    name = "code_executor"
    description = "Code Executor Agent"

    def run(self, state: dict) -> dict:
        ml_output    = state.get("ml_output") or {}
        analyst_output = state.get("analyst_output") or {}
        planner_output = state.get("planner_output") or {}
        dataset_info = state.get("dataset_info") or {}
        run_id       = state.get("run_id", "unknown")

        # -- Resolve file path -------------------------------------------------
        file_path = dataset_info.get("file_path")
        abs_path = None
        if file_path:
            try:
                from app.services.storage_service import get_abs_path
                abs_path = str(get_abs_path(file_path))
            except Exception:
                abs_path = file_path

        if not abs_path:
            return {
                **state,
                "executor_output": {"status": "failed", "error": "No dataset file path available."},
                "current_agent": "failed",
                "status": "failed",
            }

        # -- Determine target and task -----------------------------------------
        target_col = (
            ml_output.get("target_column")
            or planner_output.get("hint_target")
            or analyst_output.get("target_col")
            or (analyst_output.get("target_suggestions") or [None])[0]
        )

        if not target_col:
            return {
                **state,
                "executor_output": {
                    "status": "failed",
                    "error": "Target column not found. Cannot train models.",
                },
                "current_agent": "failed",
                "status": "failed",
            }

        task_type = ml_output.get("task_type") or planner_output.get("task_type", "classification")

        print(f"[CodeExecutorAgent] Executing: run_id={run_id} target={target_col} task={task_type}")

        # -- Run real training -------------------------------------------------
        try:
            from app.services.code_executor_service import execute_training
            result = execute_training(
                run_id=run_id,
                file_path=abs_path,
                target_column=target_col,
                task_type=task_type,
                ml_strategy=ml_output,
                dataset_info=dataset_info,
            )
        except Exception as exc:
            import traceback; traceback.print_exc()
            return {
                **state,
                "executor_output": {"status": "failed", "error": str(exc)},
                "current_agent": "failed",
                "status": "failed",
            }

        if result.get("status") == "failed":
            err = result.get("error", "Execution failed")
            print(f"[CodeExecutorAgent] FAILED: {err}")
            return {
                **state,
                "executor_output": result,
                "current_agent": "failed",
                "status": "failed",
            }

        best = result.get("best_model_name", "?")
        metrics = result.get("best_model_metrics", {})
        print(f"[CodeExecutorAgent] SUCCESS: best={best} metrics={metrics}")
        print(f"[CodeExecutorAgent] Artifacts: {result.get('artifacts', [])}")

        return {
            **state,
            "executor_output": result,
            "current_agent": "reviewer",
        }
