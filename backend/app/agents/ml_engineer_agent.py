"""
ML Engineer Agent - strategy ONLY. Selects approved models, generates training plan.
Does NOT execute code or train models directly.

Approved models:
  Classification : LogisticRegression, DecisionTree, NaiveBayes
  Regression     : LinearRegression, DecisionTreeRegressor
"""
from __future__ import annotations
from app.agents.base_agent import BaseAgent

CLASSIFICATION_MODELS = ["LogisticRegression", "DecisionTree", "NaiveBayes"]
REGRESSION_MODELS     = ["LinearRegression", "DecisionTreeRegressor"]

MODEL_RATIONALE = {
    "LogisticRegression": (
        "Selected because: binary/multiclass classification, interpretable coefficients, "
        "fast convergence, robust baseline with minimal hyperparameters."
    ),
    "DecisionTree": (
        "Selected because: captures nonlinear relationships, handles mixed feature types "
        "natively, produces interpretable decision rules."
    ),
    "NaiveBayes": (
        "Selected because: probabilistic model, very fast training, works well with "
        "independent features, strong baseline for classification."
    ),
    "LinearRegression": (
        "Selected because: continuous target, interpretable coefficients, "
        "fast training, strong baseline for linear relationships."
    ),
    "DecisionTreeRegressor": (
        "Selected because: captures nonlinear relationships in regression, "
        "handles outliers better than linear models, feature importance available."
    ),
}

CLASSIFICATION_METRICS = ["Accuracy", "Precision", "Recall", "F1 Score", "ROC-AUC"]
REGRESSION_METRICS     = ["MAE", "RMSE", "R² Score"]


class MLEngineerAgent(BaseAgent):
    name = "ml_engineer"
    description = "ML Engineer Agent"

    def run(self, state: dict) -> dict:
        planner_output = state.get("planner_output") or {}
        analyst_output = state.get("analyst_output") or {}
        research_output = state.get("research_output") or {}
        dataset_info   = state.get("dataset_info") or {}

        task_type = planner_output.get("task_type", "classification")

        # -- Determine target column -------------------------------------------
        target_col = (
            planner_output.get("hint_target")
            or analyst_output.get("target_col")
            or (analyst_output.get("target_suggestions") or [None])[0]
        )
        if not target_col:
            return {
                **state,
                "ml_output": {
                    "status": "failed",
                    "error": (
                        "Target column could not be determined. "
                        "Please specify the target column in your objective "
                        "(e.g. 'predict Churn')."
                    ),
                },
                "current_agent": "failed",
                "status": "failed",
            }

        # -- Select approved models --------------------------------------------
        models = CLASSIFICATION_MODELS if task_type == "classification" else REGRESSION_MODELS
        eval_metrics = CLASSIFICATION_METRICS if task_type == "classification" else REGRESSION_METRICS
        primary_metric = "ROC-AUC" if task_type == "classification" else "R² Score"

        model_plan = [
            {
                "model_name": m,
                "rationale": MODEL_RATIONALE[m],
                "hyperparameters": _default_params(m),
            }
            for m in models
        ]

        # -- Build preprocessing strategy from analyst findings ----------------
        missing_pct   = analyst_output.get("missing_values_pct", 0)
        n_numeric     = analyst_output.get("numeric_columns", 0)
        n_categorical = analyst_output.get("categorical_columns", 0)
        row_count     = analyst_output.get("row_count", dataset_info.get("row_count", 0))

        preprocessing_steps = []
        if missing_pct > 0:
            preprocessing_steps.append(f"Median imputation for numeric columns (missing: {missing_pct:.1f}%)")
            preprocessing_steps.append("Mode imputation for categorical columns")
        preprocessing_steps += [
            "StandardScaler for numeric features",
            "OneHotEncoder (handle_unknown=ignore) for categorical features",
        ]
        if task_type == "classification":
            preprocessing_steps.append("Stratified 80/20 train-test split")
        else:
            preprocessing_steps.append("Random 80/20 train-test split")

        # -- Research-informed notes -------------------------------------------
        research_notes = []
        if research_output.get("findings"):
            for f in research_output["findings"][:3]:
                research_notes.append(f"* {f['excerpt'][:150]}")

        ml_strategy = {
            "status": "completed",
            "task_type": task_type,
            "target_column": target_col,
            "models_selected": models,
            "model_plan": model_plan,
            "evaluation_metrics": eval_metrics,
            "primary_metric": primary_metric,
            "preprocessing_steps": preprocessing_steps,
            "training_config": {
                "train_test_split": "80/20",
                "random_state": 42,
                "cross_validation": "5-Fold Stratified CV",
            },
            "research_informed": len(research_notes) > 0,
            "research_notes": research_notes,
            "estimated_train_rows": int(row_count * 0.8),
            "estimated_test_rows":  int(row_count * 0.2),
            "summary_text": (
                f"Strategy: {task_type}. Target: {target_col}. "
                f"Models: {', '.join(models)}. "
                f"Primary metric: {primary_metric}. "
                f"Preprocessing: {len(preprocessing_steps)} steps. "
                f"Estimated train: {int(row_count*0.8):,} rows."
            ),
            "approach_label": task_type.title(),
        }

        print(f"[MLEngineerAgent] Strategy: task={task_type} target={target_col} models={models}")
        return {
            **state,
            "ml_output": ml_strategy,
            "current_agent": "code_executor",
        }


def _default_params(model_name: str) -> dict:
    return {
        "LogisticRegression":      {"max_iter": 1000, "random_state": 42, "solver": "lbfgs"},
        "DecisionTree":            {"max_depth": 10, "random_state": 42, "min_samples_split": 5},
        "NaiveBayes":              {"var_smoothing": 1e-9},
        "LinearRegression":        {"fit_intercept": True},
        "DecisionTreeRegressor":   {"max_depth": 10, "random_state": 42},
    }.get(model_name, {})
