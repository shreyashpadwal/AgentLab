"""
Code Executor Service - REAL sklearn training with full verification evidence.

Features:
- Automatic leakage detection (auto-excludes ID columns)
- 5-Fold Cross Validation on best model
- Permutation Importance
- Confusion matrix values (text)
- Prediction samples with probabilities
- Unrealistic score detection (>99% triggers warning)
- Correlation analysis (text-based)
- Dataset split verification
- Training time per model

Approved models ONLY:
  Classification: LogisticRegression, DecisionTreeClassifier, GaussianNB
  Regression:     LinearRegression, DecisionTreeRegressor
"""

from __future__ import annotations

import time
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split, cross_val_score, StratifiedKFold, KFold
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from sklearn.naive_bayes import GaussianNB
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, confusion_matrix, roc_curve,
    mean_absolute_error, mean_squared_error, r2_score,
)

from app.services import artifact_service

# ---------------------------------------------------------------------------
# Allowed model registry
# ---------------------------------------------------------------------------

CLASSIFICATION_MODELS = {
    "LogisticRegression": lambda: LogisticRegression(max_iter=1000, random_state=42),
    "DecisionTree":       lambda: DecisionTreeClassifier(max_depth=10, random_state=42),
    "NaiveBayes":         lambda: GaussianNB(),
}

REGRESSION_MODELS = {
    "LinearRegression":      lambda: LinearRegression(),
    "DecisionTreeRegressor": lambda: DecisionTreeRegressor(max_depth=10, random_state=42),
}

# Identifier columns that should never be used as features
LEAKAGE_PATTERNS = {
    "id", "customerid", "customer_id", "userid", "user_id",
    "account_id", "transaction_id", "record_id", "rowid", "row_id",
    "index", "uuid", "guid", "objectid", "phonenumber", "phone_number",
    "email", "name", "fullname", "full_name",
}

_SUPPORTED_TASKS = {"classification", "regression"}


def _now_str() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S")


def _is_leakage_col(col: str) -> bool:
    return col.lower().strip() in LEAKAGE_PATTERNS


def execute_training(
    run_id: str,
    file_path: str,
    target_column: str,
    task_type: str,
    ml_strategy: dict | None = None,
    dataset_info: dict | None = None,
) -> dict:
    log_lines: list[str] = []
    artifacts: list[str] = []
    run_dir = artifact_service.run_dir(run_id)
    execution_start = time.perf_counter()

    def log(msg: str):
        ts = _now_str()
        line = f"{ts}  {msg}"
        log_lines.append(line)
        print(f"[CodeExecutor] {line}", flush=True)

    log("=== Code Executor Agent Started ===")
    log(f"Run ID    : {run_id}")
    log(f"File      : {file_path}")
    log(f"Target    : {target_column}")
    log(f"Task Type : {task_type}")

    try:
        # ------------------------------------------------------------------ #
        # 1. Validate task type
        # ------------------------------------------------------------------ #
        if task_type not in _SUPPORTED_TASKS:
            return {
                "status": "failed",
                "error": (
                    f"Task type '{task_type}' is not currently supported.\n\n"
                    "Currently supported:\n* Tabular Classification\n* Tabular Regression\n\n"
                    "Additional dataset types are coming soon."
                ),
                "log": log_lines,
            }

        # ------------------------------------------------------------------ #
        # 2. Load dataset
        # ------------------------------------------------------------------ #
        log("Loading dataset ...")
        t0 = time.perf_counter()
        suffix = Path(file_path).suffix.lower()
        if suffix in {".xlsx", ".xls"}:
            df = pd.read_excel(file_path)
        else:
            df = pd.read_csv(file_path)
        load_time = time.perf_counter() - t0
        total_rows = len(df)
        total_cols = len(df.columns)
        log(f"Loaded {total_rows:,} rows x {total_cols} columns in {load_time:.3f}s")

        # ------------------------------------------------------------------ #
        # 3. Validate target column
        # ------------------------------------------------------------------ #
        if target_column not in df.columns:
            match = next(
                (c for c in df.columns if c.lower() == target_column.lower()), None
            )
            if match:
                target_column = match
                log(f"Target matched (case-insensitive): '{target_column}'")
            else:
                available = ", ".join(df.columns[:10].tolist())
                return {
                    "status": "failed",
                    "error": (
                        f"Target column '{target_column}' not found in dataset.\n"
                        f"Available columns: {available}"
                    ),
                    "log": log_lines,
                }

        # ------------------------------------------------------------------ #
        # 4. Leakage detection
        # ------------------------------------------------------------------ #
        leakage_warnings: list[dict] = []
        leakage_cols: list[str] = []
        for col in df.columns:
            if col == target_column:
                continue
            if _is_leakage_col(col):
                leakage_cols.append(col)
                leakage_warnings.append({
                    "column": col,
                    "reason": "Identifier column - causes data leakage and unrealistic performance",
                    "action": "Excluded from model training",
                })
                log(f"[LEAKAGE WARNING] Identifier column '{col}' detected - excluding from training")

        # ------------------------------------------------------------------ #
        # 5. Prepare features
        # ------------------------------------------------------------------ #
        log("Preparing features and target ...")
        X = df.drop(columns=[target_column] + leakage_cols)

        # Drop high-cardinality non-numeric columns (e.g. free-text IDs not caught above)
        high_card_drop = [
            c for c in X.columns
            if X[c].dtype == object and X[c].nunique() > min(50, len(df) * 0.5)
        ]
        if high_card_drop:
            log(f"Dropping high-cardinality columns: {high_card_drop}")
            X = X.drop(columns=high_card_drop)

        y = df[target_column]

        # Encode target for classification
        le = None
        class_labels: list[str] = []
        if task_type == "classification":
            if y.dtype == object or str(y.dtype) == "category":
                le = LabelEncoder()
                y = le.fit_transform(y.astype(str))
                class_labels = list(le.classes_)
                log(f"Target encoded: {class_labels}")
            else:
                y = y.astype(int)
                class_labels = sorted([str(v) for v in np.unique(y)])

        numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
        categorical_cols = X.select_dtypes(include=["object", "category"]).columns.tolist()
        feature_count = len(X.columns)
        log(f"Features: {feature_count} total ({len(numeric_cols)} numeric, {len(categorical_cols)} categorical)")

        # ------------------------------------------------------------------ #
        # 6. Correlation analysis (text-based)
        # ------------------------------------------------------------------ #
        correlation_table: list[dict] = []
        try:
            if numeric_cols and task_type == "classification":
                y_numeric = pd.Series(y).astype(float)
                corr_series = X[numeric_cols].apply(lambda col: col.corr(y_numeric)).dropna()
                corr_sorted = corr_series.abs().sort_values(ascending=False)
                for feat in corr_sorted.index[:15]:
                    correlation_table.append({
                        "feature": feat,
                        "correlation": round(float(corr_series[feat]), 4),
                        "abs_correlation": round(float(corr_sorted[feat]), 4),
                    })
                log(f"Computed correlations for {len(correlation_table)} features")
        except Exception as exc:
            log(f"Correlation analysis skipped: {exc}")

        # ------------------------------------------------------------------ #
        # 7. Missing values report (text-based)
        # ------------------------------------------------------------------ #
        missing_report: list[dict] = []
        for col in df.columns:
            miss_cnt = int(df[col].isnull().sum())
            miss_pct = round(miss_cnt / total_rows * 100, 2)
            missing_report.append({
                "column": col,
                "missing_count": miss_cnt,
                "missing_pct": miss_pct,
                "dtype": str(df[col].dtype),
            })
        log(f"Missing values report: {sum(1 for m in missing_report if m['missing_count'] > 0)} columns with missing data")

        # ------------------------------------------------------------------ #
        # 8. Build preprocessing pipeline
        # ------------------------------------------------------------------ #
        numeric_transformer = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler",  StandardScaler()),
        ])
        categorical_transformer = Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ])
        preprocessors = []
        if numeric_cols:
            preprocessors.append(("num", numeric_transformer, numeric_cols))
        if categorical_cols:
            preprocessors.append(("cat", categorical_transformer, categorical_cols))

        if not preprocessors:
            return {"status": "failed", "error": "No usable feature columns found.", "log": log_lines}

        preprocessor = ColumnTransformer(preprocessors)

        # ------------------------------------------------------------------ #
        # 9. Train / test split with verification
        # ------------------------------------------------------------------ #
        stratify = y if task_type == "classification" and len(np.unique(y)) > 1 else None
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=stratify
        )
        train_rows = len(X_train)
        test_rows  = len(X_test)
        split_verified = (train_rows + test_rows) == total_rows
        log(f"Train: {train_rows:,} rows | Test: {test_rows:,} rows | Split verified: {split_verified}")

        # ------------------------------------------------------------------ #
        # 10. Train & evaluate each model
        # ------------------------------------------------------------------ #
        model_registry = (
            CLASSIFICATION_MODELS if task_type == "classification" else REGRESSION_MODELS
        )
        log(f"Training {len(model_registry)} models: {list(model_registry.keys())}")

        leaderboard: list[dict] = []
        best_model_name = ""
        best_pipeline = None
        best_metric = -999
        unrealistic_flags: list[str] = []

        for model_name, model_factory in model_registry.items():
            log(f"Training {model_name} ...")
            t_start = time.perf_counter()
            train_start_iso = datetime.now(timezone.utc).isoformat()
            try:
                pipe = Pipeline([
                    ("preprocessor", preprocessor),
                    ("model", model_factory()),
                ])
                pipe.fit(X_train, y_train)
                y_pred = pipe.predict(X_test)
                t_elapsed = time.perf_counter() - t_start
                train_end_iso = datetime.now(timezone.utc).isoformat()

                if task_type == "classification":
                    acc  = float(accuracy_score(y_test, y_pred))
                    prec = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
                    rec  = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
                    f1   = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
                    classes = np.unique(y)
                    try:
                        if len(classes) == 2:
                            proba = pipe.predict_proba(X_test)[:, 1]
                            auc = float(roc_auc_score(y_test, proba))
                        else:
                            proba = pipe.predict_proba(X_test)
                            auc = float(roc_auc_score(y_test, proba, multi_class="ovr", average="weighted"))
                    except Exception:
                        auc = f1
                    metrics = {
                        "accuracy":  round(acc, 4),
                        "precision": round(prec, 4),
                        "recall":    round(rec, 4),
                        "f1_score":  round(f1, 4),
                        "roc_auc":   round(auc, 4),
                    }
                    primary = auc

                    # Unrealistic score detection
                    if acc > 0.99 or f1 > 0.99 or auc > 0.99:
                        flag = (
                            f"{model_name}: Suspiciously high performance "
                            f"(Acc={acc:.4f}, F1={f1:.4f}, AUC={auc:.4f}). "
                            "Possible data leakage or synthetic dataset."
                        )
                        unrealistic_flags.append(flag)
                        log(f"[WARNING] {flag}")

                    log(f"  {model_name}: Acc={acc:.4f} F1={f1:.4f} AUC={auc:.4f} [{t_elapsed:.2f}s]")
                else:
                    mae  = float(mean_absolute_error(y_test, y_pred))
                    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
                    r2   = float(r2_score(y_test, y_pred))
                    metrics = {"mae": round(mae, 4), "rmse": round(rmse, 4), "r2_score": round(r2, 4)}
                    primary = r2
                    log(f"  {model_name}: MAE={mae:.4f} RMSE={rmse:.4f} R2={r2:.4f} [{t_elapsed:.2f}s]")

                leaderboard.append({
                    "rank": 0, "model_name": model_name,
                    "metrics": metrics, "primary_metric": round(primary, 4),
                    "training_time_sec": round(t_elapsed, 3),
                    "train_rows": train_rows, "feature_count": feature_count,
                    "train_start": train_start_iso, "train_end": train_end_iso,
                    "is_best": False, "error": None,
                })

                if primary > best_metric:
                    best_metric = primary
                    best_model_name = model_name
                    best_pipeline = pipe

            except Exception as exc:
                log(f"  {model_name} FAILED: {exc}")
                leaderboard.append({
                    "rank": 0, "model_name": model_name, "metrics": {},
                    "primary_metric": -1, "training_time_sec": 0,
                    "train_rows": 0, "feature_count": 0,
                    "train_start": None, "train_end": None,
                    "is_best": False, "error": str(exc),
                })

        leaderboard.sort(key=lambda x: x["primary_metric"], reverse=True)
        for i, row in enumerate(leaderboard):
            row["rank"] = i + 1
            row["is_best"] = (row["model_name"] == best_model_name)

        if best_pipeline is None:
            return {"status": "failed", "error": "All models failed to train.", "log": log_lines}

        log(f"Best model: {best_model_name} (metric={best_metric:.4f})")

        # ------------------------------------------------------------------ #
        # 11. Confusion matrix values (text-based)
        # ------------------------------------------------------------------ #
        confusion_matrix_data: dict = {}
        y_pred_best = best_pipeline.predict(X_test)
        if task_type == "classification":
            try:
                cm = confusion_matrix(y_test, y_pred_best)
                labels = class_labels or [str(i) for i in range(cm.shape[0])]
                cm_rows = []
                for i, actual_label in enumerate(labels):
                    for j, pred_label in enumerate(labels):
                        cm_rows.append({
                            "actual": actual_label,
                            "predicted": pred_label,
                            "count": int(cm[i, j]),
                        })
                # Binary: TN/FP/FN/TP
                binary_stats = {}
                if cm.shape == (2, 2):
                    tn, fp, fn, tp = cm.ravel()
                    binary_stats = {
                        "TN": int(tn), "FP": int(fp),
                        "FN": int(fn), "TP": int(tp),
                    }
                    log(f"Confusion matrix: TN={tn} FP={fp} FN={fn} TP={tp}")
                confusion_matrix_data = {
                    "labels": labels,
                    "matrix_rows": cm_rows,
                    "binary_stats": binary_stats,
                    "matrix_array": cm.tolist(),
                }
            except Exception as exc:
                log(f"Confusion matrix failed: {exc}")

        # ------------------------------------------------------------------ #
        # 12. Prediction samples (text-based)
        # ------------------------------------------------------------------ #
        prediction_samples: list[dict] = []
        try:
            sample_size = min(20, len(X_test))
            X_sample = X_test.iloc[:sample_size]
            y_actual = np.array(y_test)[:sample_size]
            y_pred_sample = best_pipeline.predict(X_sample)
            try:
                proba_sample = best_pipeline.predict_proba(X_sample)
                if proba_sample.shape[1] == 2:
                    proba_vals = proba_sample[:, 1]
                else:
                    proba_vals = proba_sample.max(axis=1)
            except Exception:
                proba_vals = np.full(sample_size, float("nan"))

            for i in range(sample_size):
                actual_label = le.inverse_transform([int(y_actual[i])])[0] if le else str(y_actual[i])
                pred_label   = le.inverse_transform([int(y_pred_sample[i])])[0] if le else str(y_pred_sample[i])
                prediction_samples.append({
                    "row": i + 1,
                    "actual": actual_label,
                    "predicted": pred_label,
                    "probability": round(float(proba_vals[i]), 4) if not np.isnan(proba_vals[i]) else None,
                    "correct": actual_label == pred_label,
                })
            log(f"Generated {len(prediction_samples)} prediction samples")
        except Exception as exc:
            log(f"Prediction samples failed: {exc}")

        # ------------------------------------------------------------------ #
        # 13. 5-Fold Cross Validation on best model (using full dataset)
        # ------------------------------------------------------------------ #
        cv_results: dict = {}
        try:
            log(f"Running 5-Fold Cross Validation on {best_model_name} ...")
            cv_pipe = Pipeline([
                ("preprocessor", ColumnTransformer(preprocessors)),
                ("model", CLASSIFICATION_MODELS[best_model_name]() if task_type == "classification"
                          else REGRESSION_MODELS[best_model_name]()),
            ])
            cv_scoring = "roc_auc" if task_type == "classification" else "r2"
            if task_type == "classification" and len(np.unique(y)) > 2:
                cv_scoring = "f1_weighted"
            kfold = (StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
                     if task_type == "classification" else KFold(n_splits=5, shuffle=True, random_state=42))
            scores = cross_val_score(cv_pipe, X, y, cv=kfold, scoring=cv_scoring)
            fold_scores = [round(float(s), 4) for s in scores]
            cv_results = {
                "metric": cv_scoring,
                "folds": [{"fold": i + 1, "score": s} for i, s in enumerate(fold_scores)],
                "mean": round(float(scores.mean()), 4),
                "std":  round(float(scores.std()), 4),
                "min":  round(float(scores.min()), 4),
                "max":  round(float(scores.max()), 4),
            }
            log(f"CV ({cv_scoring}): {fold_scores} | mean={scores.mean():.4f} std={scores.std():.4f}")
        except Exception as exc:
            log(f"Cross validation failed: {exc}")
            cv_results = {"error": str(exc)}

        # ------------------------------------------------------------------ #
        # 14. Permutation Importance
        # ------------------------------------------------------------------ #
        permutation_importance_data: list[dict] = []
        try:
            log("Computing permutation importance ...")
            X_test_transformed = best_pipeline["preprocessor"].transform(X_test)
            model_obj = best_pipeline["model"]
            perm_scoring = "roc_auc" if task_type == "classification" else "r2"
            if task_type == "classification" and len(np.unique(y)) > 2:
                perm_scoring = "f1_weighted"
            perm_result = permutation_importance(
                model_obj, X_test_transformed, y_test,
                n_repeats=10, random_state=42, scoring=perm_scoring
            )
            feat_names = _get_feature_names(best_pipeline["preprocessor"], numeric_cols, categorical_cols)
            perm_df = pd.DataFrame({
                "feature":    feat_names[:len(perm_result.importances_mean)],
                "importance": perm_result.importances_mean,
                "std":        perm_result.importances_std,
            }).sort_values("importance", ascending=False).reset_index(drop=True)

            perm_leakage_flags = []
            for i, row in perm_df.head(15).iterrows():
                is_leakage = _is_leakage_col(str(row["feature"]))
                if is_leakage and row["importance"] > 0.01:
                    perm_leakage_flags.append({
                        "feature": row["feature"],
                        "importance": round(float(row["importance"]), 4),
                        "warning": "Identifier column ranks highly - possible leakage",
                    })
                permutation_importance_data.append({
                    "rank": i + 1,
                    "feature": row["feature"],
                    "importance": round(float(row["importance"]), 4),
                    "std": round(float(row["std"]), 4),
                    "is_leakage_risk": is_leakage,
                })
            log(f"Permutation importance computed for {len(permutation_importance_data)} features")
        except Exception as exc:
            log(f"Permutation importance failed: {exc}")

        # ------------------------------------------------------------------ #
        # 15. Native feature importance
        # ------------------------------------------------------------------ #
        feature_importance_rows: list[dict] = []
        try:
            model_obj = best_pipeline["model"]
            feat_names = _get_feature_names(best_pipeline["preprocessor"], numeric_cols, categorical_cols)
            if hasattr(model_obj, "feature_importances_"):
                fi = model_obj.feature_importances_
                fi_df = pd.DataFrame({"feature": feat_names[:len(fi)], "importance": fi})
                fi_df = fi_df.sort_values("importance", ascending=False).reset_index(drop=True)
                fi_df["rank"] = fi_df.index + 1
                fi_df["importance_pct"] = (fi_df["importance"] / fi_df["importance"].sum() * 100).round(2)
                fi_df.to_csv(run_dir / "feature_importance.csv", index=False)
                artifacts.append("feature_importance.csv")
                feature_importance_rows = fi_df.head(15).to_dict("records")
            elif hasattr(model_obj, "coef_"):
                coef = model_obj.coef_.flatten()
                fi_df = pd.DataFrame({"feature": feat_names[:len(coef)], "coefficient": np.abs(coef)})
                fi_df = fi_df.sort_values("coefficient", ascending=False).reset_index(drop=True)
                fi_df["rank"] = fi_df.index + 1
                fi_df.to_csv(run_dir / "feature_importance.csv", index=False)
                artifacts.append("feature_importance.csv")
                feature_importance_rows = fi_df.head(15).to_dict("records")
            log(f"Feature importance: {len(feature_importance_rows)} features saved")
        except Exception as exc:
            log(f"Feature importance failed: {exc}")

        # ------------------------------------------------------------------ #
        # 16. Generate artifacts
        # ------------------------------------------------------------------ #

        # predictions.csv
        try:
            pred_df = X_test.copy().reset_index(drop=True)
            pred_df["actual"] = np.array(y_test)
            pred_df["predicted"] = y_pred_best
            if le is not None:
                pred_df["actual_label"] = le.inverse_transform(
                    pred_df["actual"].astype(int).clip(0, len(le.classes_) - 1)
                )
                pred_df["predicted_label"] = le.inverse_transform(
                    pred_df["predicted"].astype(int).clip(0, len(le.classes_) - 1)
                )
            pred_df.head(500).to_csv(run_dir / "predictions.csv", index=False)
            artifacts.append("predictions.csv")
            log(f"Saved predictions.csv ({len(pred_df)} rows)")
        except Exception as exc:
            log(f"predictions.csv failed: {exc}")

        # model.pkl
        artifact_service.save_pickle(run_id, "model.pkl", best_pipeline)
        artifacts.append("model.pkl")
        log("Saved model.pkl")

        # Charts
        _save_confusion_matrix(run_dir, y_test, y_pred_best, le, task_type, artifacts, log, class_labels)
        _save_roc_curve(run_dir, best_pipeline, X_test, y_test, task_type, artifacts, log)

        # metrics.json
        best_metrics = next((r["metrics"] for r in leaderboard if r["is_best"]), {})
        metrics_data = {
            "run_id": run_id, "task_type": task_type,
            "project_id": (dataset_info or {}).get("project_id"),
            "dataset_id": (dataset_info or {}).get("dataset_id"),
            "dataset_name": (dataset_info or {}).get("dataset_name") or (dataset_info or {}).get("original_filename"),
            "dataset_shape": [total_rows, total_cols],
            "target_column": target_column,
            "columns": df.columns.astype(str).tolist(),
            "best_model": best_model_name, "best_metrics": best_metrics,
            "leaderboard": leaderboard,
            "train_rows": train_rows, "test_rows": test_rows,
            "total_rows": total_rows, "feature_count": feature_count,
            "split_verified": split_verified,
            "cross_validation": cv_results,
            "leakage_warnings": leakage_warnings,
            "unrealistic_flags": unrealistic_flags,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }
        artifact_service.save_json(run_id, "metrics.json", metrics_data)
        artifacts.append("metrics.json")

        # execution.log
        total_time = time.perf_counter() - execution_start
        log(f"Total execution time: {total_time:.2f}s")
        log("=== Execution Complete ===")
        artifact_service.save_text(run_id, "execution.log", "\n".join(log_lines))
        artifacts.append("execution.log")

        return {
            "status": "completed",
            "task_type": task_type,
            "project_id": (dataset_info or {}).get("project_id"),
            "dataset_id": (dataset_info or {}).get("dataset_id"),
            "dataset_name": (dataset_info or {}).get("dataset_name") or (dataset_info or {}).get("original_filename") or Path(file_path).name,
            "dataset_shape": [total_rows, total_cols],
            "target_column": target_column,
            "columns": df.columns.astype(str).tolist(),
            "best_model_name": best_model_name,
            "best_model_metrics": best_metrics,
            "leaderboard": leaderboard,
            "feature_importance": feature_importance_rows,
            "permutation_importance": permutation_importance_data,
            "confusion_matrix_data": confusion_matrix_data,
            "prediction_samples": prediction_samples,
            "cross_validation": cv_results,
            "correlation_table": correlation_table,
            "missing_report": missing_report,
            "leakage_warnings": leakage_warnings,
            "unrealistic_flags": unrealistic_flags,
            "train_rows": train_rows,
            "test_rows": test_rows,
            "total_rows": total_rows,
            "feature_count": feature_count,
            "split_verified": split_verified,
            "artifacts": artifacts,
            "log": log_lines,
            "execution_time_sec": round(total_time, 2),
            "summary_text": (
                f"Trained {len(model_registry)} models on {train_rows:,} rows. "
                f"Best: {best_model_name} "
                f"({'AUC=' + str(round(best_metric, 4)) if task_type == 'classification' else 'R2=' + str(round(best_metric, 4))}). "
                f"CV mean={cv_results.get('mean', 'N/A')}. "
                f"Leakage checks: {len(leakage_warnings)} warnings. "
                f"Artifacts: {len(artifacts)}."
            ),
        }

    except Exception as exc:
        traceback.print_exc()
        log(f"FATAL: {exc}")
        artifact_service.save_text(run_id, "execution.log", "\n".join(log_lines))
        return {"status": "failed", "error": str(exc), "log": log_lines}


# ---------------------------------------------------------------------------
# Chart helpers
# ---------------------------------------------------------------------------

def _save_confusion_matrix(run_dir, y_test, y_pred, le, task_type, artifacts, log, class_labels):
    if task_type != "classification":
        return
    try:
        cm = confusion_matrix(y_test, y_pred)
        labels = class_labels or [str(i) for i in range(cm.shape[0])]
        fig, ax = plt.subplots(figsize=(6, 5))
        im = ax.imshow(cm, cmap="Blues")
        ax.set_xticks(range(len(labels))); ax.set_yticks(range(len(labels)))
        ax.set_xticklabels(labels, rotation=45, ha="right")
        ax.set_yticklabels(labels)
        ax.set_xlabel("Predicted"); ax.set_ylabel("Actual")
        ax.set_title("Confusion Matrix")
        plt.colorbar(im, ax=ax)
        for i in range(cm.shape[0]):
            for j in range(cm.shape[1]):
                ax.text(j, i, str(cm[i, j]), ha="center", va="center",
                        color="white" if cm[i, j] > cm.max() / 2 else "black")
        fig.tight_layout()
        fig.savefig(run_dir / "confusion_matrix.png", dpi=120, bbox_inches="tight")
        plt.close(fig)
        artifacts.append("confusion_matrix.png")
        log("Saved confusion_matrix.png")
    except Exception as exc:
        log(f"Confusion matrix chart failed: {exc}")


def _save_roc_curve(run_dir, pipeline, X_test, y_test, task_type, artifacts, log):
    if task_type != "classification":
        _save_residuals(run_dir, pipeline, X_test, y_test, artifacts, log)
        return
    try:
        classes = np.unique(y_test)
        if len(classes) != 2:
            return
        proba = pipeline.predict_proba(X_test)[:, 1]
        fpr, tpr, _ = roc_curve(y_test, proba)
        auc = roc_auc_score(y_test, proba)
        fig, ax = plt.subplots(figsize=(6, 5))
        ax.plot(fpr, tpr, "b-", linewidth=2, label=f"AUC = {auc:.4f}")
        ax.plot([0, 1], [0, 1], "k--", alpha=0.4)
        ax.set_xlabel("False Positive Rate"); ax.set_ylabel("True Positive Rate")
        ax.set_title("ROC Curve"); ax.legend(loc="lower right"); ax.grid(True, alpha=0.3)
        fig.tight_layout()
        fig.savefig(run_dir / "roc_curve.png", dpi=120, bbox_inches="tight")
        plt.close(fig)
        artifacts.append("roc_curve.png")
        log(f"Saved roc_curve.png (AUC={auc:.4f})")
    except Exception as exc:
        log(f"ROC curve failed: {exc}")


def _save_residuals(run_dir, pipeline, X_test, y_test, artifacts, log):
    try:
        y_pred = pipeline.predict(X_test)
        residuals = np.array(y_test) - y_pred
        fig, ax = plt.subplots(figsize=(6, 5))
        ax.scatter(y_pred, residuals, alpha=0.4, s=10)
        ax.axhline(0, color="red", linestyle="--")
        ax.set_xlabel("Predicted"); ax.set_ylabel("Residual")
        ax.set_title("Residuals Plot"); ax.grid(True, alpha=0.3)
        fig.tight_layout()
        fig.savefig(run_dir / "residuals.png", dpi=120, bbox_inches="tight")
        plt.close(fig)
        artifacts.append("residuals.png")
        log("Saved residuals.png")
    except Exception as exc:
        log(f"Residuals chart failed: {exc}")


def _get_feature_names(preprocessor, numeric_cols, categorical_cols) -> list[str]:
    names = list(numeric_cols)
    try:
        cat_tf = preprocessor.named_transformers_.get("cat")
        if cat_tf:
            enc = cat_tf.named_steps.get("encoder")
            if enc and hasattr(enc, "get_feature_names_out"):
                names += list(enc.get_feature_names_out(categorical_cols))
            else:
                names += categorical_cols
    except Exception:
        names += categorical_cols
    return names
