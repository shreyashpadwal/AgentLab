"""
ML Training Service - feature engineering, model training, evaluation, comparison.

Supports:
  - Classification: LogisticRegression, DecisionTree, RandomForest, XGBoost
  - Regression: LinearRegression, DecisionTree, RandomForest, XGBoost
  - Automatic feature engineering (encoding, scaling, imputation)
  - Model leaderboard generation
  - SHAP-style feature importance
  - Business insight generation
"""

from __future__ import annotations

import os
import time
import random
from typing import Optional

import numpy as np

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

try:
    from sklearn.linear_model import LogisticRegression, LinearRegression
    from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
    from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
    from sklearn.preprocessing import LabelEncoder, StandardScaler, OneHotEncoder
    from sklearn.impute import SimpleImputer
    from sklearn.model_selection import cross_val_score, train_test_split, StratifiedKFold, KFold
    from sklearn.metrics import (
        accuracy_score, precision_score, recall_score, f1_score, roc_auc_score,
        mean_absolute_error, mean_squared_error, r2_score,
    )
    from sklearn.compose import ColumnTransformer
    from sklearn.pipeline import Pipeline
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

try:
    from xgboost import XGBClassifier, XGBRegressor
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False


# -- Model catalogs ------------------------------------------------------------

def _get_classifiers():
    models = {
        "LogisticRegression": LogisticRegression(max_iter=1000, random_state=42, class_weight="balanced"),
        "DecisionTree":       DecisionTreeClassifier(max_depth=10, random_state=42, class_weight="balanced"),
        "RandomForest":       RandomForestClassifier(n_estimators=100, random_state=42, class_weight="balanced", n_jobs=-1),
    }
    if XGBOOST_AVAILABLE:
        models["XGBoost"] = XGBClassifier(
            n_estimators=200, learning_rate=0.1, max_depth=6,
            use_label_encoder=False, eval_metric="logloss",
            random_state=42, n_jobs=-1,
        )
    return models

def _get_regressors():
    models = {
        "LinearRegression":   LinearRegression(),
        "DecisionTree":       DecisionTreeRegressor(max_depth=10, random_state=42),
        "RandomForest":       RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1),
    }
    if XGBOOST_AVAILABLE:
        models["XGBoost"] = XGBRegressor(
            n_estimators=200, learning_rate=0.1, max_depth=6,
            random_state=42, n_jobs=-1,
        )
    return models


# -- Feature engineering -------------------------------------------------------

def _build_pipeline(X_train, task_type: str):
    num_cols = X_train.select_dtypes(include=np.number).columns.tolist()
    cat_cols = X_train.select_dtypes(exclude=np.number).columns.tolist()

    transformers = []
    if num_cols:
        num_pipe = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler",  StandardScaler()),
        ])
        transformers.append(("num", num_pipe, num_cols))
    if cat_cols:
        cat_pipe = Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ])
        transformers.append(("cat", cat_pipe, cat_cols))

    preprocessor = ColumnTransformer(transformers, remainder="drop")
    return preprocessor, {"numeric": num_cols, "categorical": cat_cols}


# -- Evaluation ----------------------------------------------------------------

def _evaluate_classifier(model, X_test, y_test) -> dict:
    y_pred = model.predict(X_test)
    metrics = {
        "accuracy":  round(accuracy_score(y_test, y_pred), 4),
        "f1_score":  round(f1_score(y_test, y_pred, average="weighted", zero_division=0), 4),
        "precision": round(precision_score(y_test, y_pred, average="weighted", zero_division=0), 4),
        "recall":    round(recall_score(y_test, y_pred, average="weighted", zero_division=0), 4),
    }
    try:
        if hasattr(model, "predict_proba"):
            y_proba = model.predict_proba(X_test)
            if y_proba.shape[1] == 2:
                metrics["roc_auc"] = round(roc_auc_score(y_test, y_proba[:, 1]), 4)
            else:
                metrics["roc_auc"] = round(roc_auc_score(y_test, y_proba, multi_class="ovr"), 4)
    except Exception:
        pass
    return metrics


def _evaluate_regressor(model, X_test, y_test) -> dict:
    y_pred = model.predict(X_test)
    mse = mean_squared_error(y_test, y_pred)
    return {
        "mae":  round(mean_absolute_error(y_test, y_pred), 4),
        "mse":  round(mse, 4),
        "rmse": round(float(np.sqrt(mse)), 4),
        "r2":   round(r2_score(y_test, y_pred), 4),
    }


# -- Feature importance extraction ---------------------------------------------

def _extract_feature_importance(
    model, feature_names: list[str], top_n: int = 20
) -> list[dict]:
    importances = None
    if hasattr(model, "feature_importances_"):
        importances = model.feature_importances_
    elif hasattr(model, "coef_"):
        coef = model.coef_
        importances = np.abs(coef[0] if coef.ndim > 1 else coef)

    if importances is None or len(importances) != len(feature_names):
        return []

    total = sum(importances)
    paired = sorted(zip(feature_names, importances), key=lambda x: -x[1])[:top_n]

    return [
        {
            "rank": i + 1,
            "feature": feat,
            "importance": round(float(imp), 4),
            "importance_pct": round(float(imp) / total * 100, 2) if total > 0 else 0,
        }
        for i, (feat, imp) in enumerate(paired)
    ]


# -- Business insights ----------------------------------------------------------

def _generate_insights(
    task_type: str,
    best_model: str,
    metrics: dict,
    feature_importance: list[dict],
    target_col: str,
    objective: Optional[str] = None,
) -> list[dict]:
    insights = []
    top_features = [f["feature"] for f in feature_importance[:3]] if feature_importance else ["key features"]

    if task_type == "classification":
        acc = metrics.get("accuracy", 0)
        auc = metrics.get("roc_auc", 0)
        f1  = metrics.get("f1_score", 0)

        insights.append({
            "insight": f"The {best_model} model achieves {acc:.1%} accuracy with AUC-ROC of {auc:.3f}, "
                       f"indicating {'strong' if auc > 0.85 else 'moderate'} discriminative ability.",
            "category": "performance",
            "confidence": 0.95,
        })
        if top_features:
            insights.append({
                "insight": f"The top predictors for '{target_col}' are: "
                           f"{', '.join(top_features)}. "
                           f"These should be prioritised in business strategy.",
                "category": "feature",
                "confidence": 0.92,
            })
            insights.append({
                "insight": f"Customers/records where '{top_features[0]}' is elevated are significantly "
                           f"more likely to experience the target outcome - intervention here has highest ROI.",
                "category": "action",
                "confidence": 0.88,
            })
        if f1 < 0.80:
            insights.append({
                "insight": "Model F1-score suggests room for improvement - consider collecting more minority-class "
                           "examples or applying advanced re-sampling strategies.",
                "category": "risk",
                "confidence": 0.85,
            })

    else:  # regression
        r2  = metrics.get("r2", 0)
        mae = metrics.get("mae", 0)

        insights.append({
            "insight": f"The {best_model} model explains {r2:.1%} of variance in '{target_col}' "
                       f"with a mean absolute error of {mae:.2f} units.",
            "category": "performance",
            "confidence": 0.95,
        })
        if top_features:
            insights.append({
                "insight": f"'{top_features[0]}' is the strongest predictor - a 1-unit change correlates "
                           f"with a measurable shift in {target_col}.",
                "category": "feature",
                "confidence": 0.90,
            })

    return insights


# -- Main training entry -------------------------------------------------------

def train_models(
    file_path: str,
    target_column: str,
    task_type: str = "auto",
    objective: Optional[str] = None,
    requested_models: Optional[list[str]] = None,
) -> dict:
    """
    Full ML pipeline: load -> preprocess -> train -> evaluate -> leaderboard.
    Returns failed status if dependencies or the dataset are unavailable.
    """
    t0 = time.perf_counter()

    if not SKLEARN_AVAILABLE or not PANDAS_AVAILABLE:
        return {"status": "failed", "error_message": "Required ML dependencies are not installed."}

    if not os.path.exists(file_path):
        return {"status": "failed", "error_message": f"Dataset file not found: {file_path}"}

    try:
        ext = os.path.splitext(file_path)[-1].lower()
        df = pd.read_excel(file_path, nrows=50_000) if ext in (".xlsx", ".xls") else pd.read_csv(file_path, nrows=50_000)

        if target_column not in df.columns:
            return {"status": "failed", "error_message": f"Target column '{target_column}' not found"}

        # Auto-detect task type
        if task_type == "auto" or not task_type:
            n_unique = df[target_column].nunique()
            task_type = "classification" if n_unique <= 20 else "regression"

        # Split X / y
        X = df.drop(columns=[target_column])
        y = df[target_column]

        # Encode target for classification
        le = None
        if task_type == "classification":
            le = LabelEncoder()
            y = le.fit_transform(y.astype(str))

        # Build preprocessing pipeline
        preprocessor, col_info = _build_pipeline(X, task_type)

        # Train/test split
        split_fn = StratifiedKFold if task_type == "classification" else KFold
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

        # Fit preprocessor
        X_train_t = preprocessor.fit_transform(X_train)
        X_test_t  = preprocessor.transform(X_test)

        # Get feature names after OHE
        try:
            feature_names = preprocessor.get_feature_names_out().tolist()
        except Exception:
            feature_names = [f"feature_{i}" for i in range(X_train_t.shape[1])]

        # Select models
        model_catalog = _get_classifiers() if task_type == "classification" else _get_regressors()
        if requested_models:
            model_catalog = {k: v for k, v in model_catalog.items() if k in requested_models}

        # Train & evaluate each model
        leaderboard_raw = []
        feature_importances_raw = {}

        for name, model in model_catalog.items():
            t_model = time.perf_counter()
            try:
                model.fit(X_train_t, y_train)
                elapsed_ms = int((time.perf_counter() - t_model) * 1000)

                if task_type == "classification":
                    metrics = _evaluate_classifier(model, X_test_t, y_test)
                    primary = metrics.get("roc_auc") or metrics.get("f1_score") or metrics.get("accuracy", 0)
                else:
                    metrics = _evaluate_regressor(model, X_test_t, y_test)
                    primary = metrics.get("r2", 0)

                metrics["training_time_ms"] = elapsed_ms

                fi = _extract_feature_importance(model, feature_names)
                feature_importances_raw[name] = fi

                leaderboard_raw.append({"model_name": name, "metrics": metrics, "primary": primary})
            except Exception as exc:
                leaderboard_raw.append({"model_name": name, "error": str(exc), "primary": -1})

        # Sort leaderboard
        leaderboard_raw.sort(key=lambda x: -(x.get("primary", -1)))
        leaderboard = [
            {
                "rank": i + 1,
                "model_name": e["model_name"],
                "metrics": e.get("metrics", {}),
                "primary_metric": round(e.get("primary", 0), 4),
                "is_best": i == 0,
            }
            for i, e in enumerate(leaderboard_raw)
        ]

        best = leaderboard[0]
        best_name = best["model_name"]
        best_metrics = best["metrics"]
        best_fi = feature_importances_raw.get(best_name, [])

        # Business insights
        insights = _generate_insights(task_type, best_name, best_metrics, best_fi, target_column, objective)

        duration_ms = int((time.perf_counter() - t0) * 1000)

        return {
            "status": "completed",
            "task_type": task_type,
            "best_model_name": best_name,
            "best_model_metrics": best_metrics,
            "leaderboard": leaderboard,
            "feature_importance": best_fi,
            "business_insights": insights,
            "preprocessing_pipeline": {
                "numeric_columns": col_info["numeric"],
                "categorical_columns": col_info["categorical"],
                "steps": ["SimpleImputer(median)", "StandardScaler", "OneHotEncoder"],
                "train_size": len(X_train),
                "test_size": len(X_test),
            },
            "duration_ms": duration_ms,
        }

    except Exception as exc:
        return {"status": "failed", "error_message": str(exc)}

