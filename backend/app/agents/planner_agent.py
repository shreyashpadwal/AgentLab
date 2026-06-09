"""
Planner Agent - understands the objective, validates dataset support, creates execution plan.
ONLY plans. Does NOT analyze, train, or execute.
"""
from __future__ import annotations
from app.agents.base_agent import BaseAgent

SUPPORTED_TASKS = {"classification", "regression"}
UNSUPPORTED_SIGNALS = [
    "image", "audio", "video", "nlp", "text classification", "sentiment",
    "time series", "reinforcement", "segmentation", "object detection", "deep learning",
]


class PlannerAgent(BaseAgent):
    name = "planner"
    description = "Planner Agent"

    def run(self, state: dict) -> dict:
        objective   = state.get("objective", "")
        dataset_info = state.get("dataset_info") or {}
        doc_info     = state.get("document_info") or {}

        obj_lower = objective.lower()

        # -- Detect unsupported task types -------------------------------------
        for signal in UNSUPPORTED_SIGNALS:
            if signal in obj_lower:
                return {
                    **state,
                    "planner_output": {
                        "status": "unsupported",
                        "error": (
                            f"Dataset type not currently supported.\n\n"
                            "Currently supported:\n"
                            "* Tabular Classification\n"
                            "* Tabular Regression\n\n"
                            "Additional dataset types are coming soon."
                        ),
                        "task_type": "unsupported",
                    },
                    "current_agent": "failed",
                    "status": "failed",
                }

        # -- Detect task type from objective -----------------------------------
        task_type = "classification"
        if any(w in obj_lower for w in ["regress", "price", "revenue", "sales", "predict amount",
                                          "forecast", "continuous", "how much", "how many"]):
            task_type = "regression"

        # -- Detect dataset type ------------------------------------------------
        dataset_type = "tabular"
        file_type = dataset_info.get("file_type", "csv")
        if file_type in ("csv", "xlsx", "xls", "tsv"):
            dataset_type = "tabular"

        # -- Validate dataset presence -----------------------------------------
        if not dataset_info or dataset_info.get("count", 0) == 0:
            return {
                **state,
                "planner_output": {
                    "status": "failed",
                    "error": "No dataset uploaded. Please upload a CSV file before running agents.",
                    "task_type": task_type,
                },
                "current_agent": "failed",
                "status": "failed",
            }

        # -- Validate row count ------------------------------------------------
        row_count = dataset_info.get("row_count", 0)
        if row_count < 10:
            return {
                **state,
                "planner_output": {
                    "status": "failed",
                    "error": f"Dataset too small ({row_count} rows). Minimum 10 rows required.",
                    "task_type": task_type,
                },
                "current_agent": "failed",
                "status": "failed",
            }

        # -- Build execution plan ----------------------------------------------
        execution_plan = ["dataset_analysis"]
        if doc_info.get("count", 0) > 0:
            execution_plan.append("research_extraction")
        execution_plan += ["model_strategy", "code_execution", "validation", "report_generation"]

        # -- Determine hint_target from objective ------------------------------
        hint_target = dataset_info.get("hint_target", None)
        if not hint_target:
            for kw, col in [
                ("price", "price"), ("saleprice", "SalePrice"),
                ("churn", "Churn"), ("attrition", "Attrition"), ("loan", "Loan_Status"),
                ("fraud", "isFraud"), ("purchase", "Purchase"), ("default", "Default"),
            ]:
                if kw in obj_lower:
                    hint_target = col
                    break

        plan = {
            "status": "completed",
            "task_type": task_type,
            "dataset_type": dataset_type,
            "objective": objective,
            "hint_target": hint_target,
            "dataset_rows": row_count,
            "dataset_columns": dataset_info.get("column_count", 0),
            "dataset_name": dataset_info.get("original_filename", "dataset.csv"),
            "document_count": doc_info.get("count", 0),
            "execution_plan": execution_plan,
            "has_documents": doc_info.get("count", 0) > 0,
            "approach": f"supervised_{task_type}",
            "summary_text": (
                f"Objective: {objective[:100]}. "
                f"Task: {task_type}. Dataset: {row_count:,} rows. "
                f"Plan: {', '.join(execution_plan)}."
            ),
        }

        print(f"[PlannerAgent] Plan: task={task_type} rows={row_count} docs={doc_info.get('count',0)}")
        return {
            **state,
            "planner_output": plan,
            "current_agent": "analyst",
        }
