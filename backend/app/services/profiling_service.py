"""
Profiling Service (upgraded) - real EDA using pandas + matplotlib.

Generates PNG artifacts:
  correlation_heatmap.png
  missing_values.png
  class_distribution.png

Returns a rich profile dict consumed by AnalystAgent.
"""

from __future__ import annotations

import json
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from app.services import artifact_service


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def profile_dataset(
    file_path: str,
    hint_target: str | None = None,
    run_id: str | None = None,
) -> dict:
    """
    Full EDA profile. If run_id is provided, PNG artifacts are saved.
    Always returns a rich profile dict.
    """
    try:
        # -- Load --------------------------------------------------------------
        df = pd.read_csv(file_path)
        n_rows, n_cols = df.shape
        print(f"[ProfilingService] Loaded {n_rows:,} rows × {n_cols} cols from {file_path}")

        # -- Basic info --------------------------------------------------------
        numeric_cols     = df.select_dtypes(include=[np.number]).columns.tolist()
        categorical_cols = df.select_dtypes(include=["object", "category"]).columns.tolist()
        bool_cols        = df.select_dtypes(include=[bool]).columns.tolist()
        n_duplicates     = int(df.duplicated().sum())

        # Missing values
        missing = df.isnull().sum()
        missing_pct = (missing / n_rows * 100).round(2)
        missing_analysis = [
            {
                "column": col,
                "missing_count": int(missing[col]),
                "missing_pct": float(missing_pct[col]),
                "severity": ("none" if missing_pct[col] == 0
                              else "low" if missing_pct[col] < 5
                              else "medium" if missing_pct[col] < 20
                              else "high"),
                "dtype": str(df[col].dtype),
                "recommendation": (
                    "No imputation needed" if missing_pct[col] == 0
                    else "Median imputation" if col in numeric_cols
                    else "Mode imputation"
                ),
            }
            for col in df.columns
        ]
        total_missing_pct = float(missing.sum() / (n_rows * n_cols) * 100)

        # -- Detect target column ----------------------------------------------
        target_candidates = []
        if hint_target and hint_target in df.columns:
            target_candidates = [hint_target]
        else:
            # Heuristic: explicit supervised-learning target names first.
            for col in df.columns:
                cl = col.lower()
                if cl in {"price", "saleprice", "sale_price", "median_house_value"}:
                    target_candidates.insert(0, col)
                elif any(k in cl for k in ["churn", "target", "label", "attrition", "default",
                                            "fraud", "purchase", "approved", "status", "outcome"]):
                    target_candidates.append(col)
            if not target_candidates:
                # Last resort: prefer the final column over arbitrary low-cardinality features.
                target_candidates.append(df.columns[-1])

        # Determine task type
        target_col = target_candidates[0] if target_candidates else None
        suggested_task = "classification"
        class_distribution = {}
        if target_col:
            unique_vals = df[target_col].nunique()
            if unique_vals <= 20:
                vc = df[target_col].value_counts()
                class_distribution = {str(k): int(v) for k, v in vc.items()}
                suggested_task = "classification"
            else:
                suggested_task = "regression"

        # -- Statistical summary -----------------------------------------------
        stats_dict = {}
        if numeric_cols:
            desc = df[numeric_cols].describe().round(4)
            for col in numeric_cols[:20]:  # cap at 20
                stats_dict[col] = {
                    k: float(v) for k, v in desc[col].to_dict().items()
                }

        # -- Data types per column ---------------------------------------------
        column_info = []
        for col in df.columns:
            column_info.append({
                "name": col,
                "dtype": str(df[col].dtype),
                "missing_count": int(df[col].isnull().sum()),
                "missing_pct": round(float(df[col].isnull().sum() / n_rows * 100), 2),
                "unique_values": int(df[col].nunique()),
                "is_numeric": col in numeric_cols,
                "is_categorical": col in categorical_cols,
                "sample_values": [str(v) for v in df[col].dropna().head(3).tolist()],
            })

        # -- Feature importance (variance-based, preliminary) ------------------
        feature_importance_prelim = []
        if numeric_cols and target_col and target_col in numeric_cols:
            # Simple correlation with target
            try:
                corr = df[numeric_cols].corrwith(df[target_col]).abs().sort_values(ascending=False)
                feature_importance_prelim = [
                    {"rank": i+1, "feature": col, "importance": round(float(v), 4),
                     "importance_pct": round(float(v/corr.sum()*100), 2)}
                    for i, (col, v) in enumerate(corr.items()) if col != target_col
                ][:10]
            except Exception:
                pass

        # -- Outlier analysis --------------------------------------------------
        outlier_analysis = []
        for col in numeric_cols[:10]:
            try:
                Q1, Q3 = df[col].quantile([0.25, 0.75])
                IQR = Q3 - Q1
                outliers = ((df[col] < Q1 - 1.5*IQR) | (df[col] > Q3 + 1.5*IQR)).sum()
                if outliers > 0:
                    outlier_analysis.append({
                        "column": col,
                        "outlier_count": int(outliers),
                        "outlier_pct": round(float(outliers/n_rows*100), 2),
                        "method": "IQR",
                    })
            except Exception:
                pass

        # -- Health score ------------------------------------------------------
        missing_penalty = min(total_missing_pct * 2, 30)
        dup_penalty     = min(n_duplicates / n_rows * 100, 15)
        outlier_penalty = min(len(outlier_analysis) * 2, 15)
        health_score    = max(0, 100 - missing_penalty - dup_penalty - outlier_penalty)
        health_grade    = (
            "A+" if health_score >= 95 else "A"  if health_score >= 90 else
            "B+" if health_score >= 85 else "B"  if health_score >= 80 else
            "C+" if health_score >= 75 else "C"  if health_score >= 70 else "D"
        )

        # -- Generate PNG artifacts --------------------------------------------
        chart_paths: dict[str, str] = {}
        if run_id:
            chart_paths = _generate_charts(
                run_id, df, numeric_cols, categorical_cols,
                target_col, class_distribution
            )

        summary_text = (
            f"Dataset: {n_rows:,} rows × {n_cols} columns. "
            f"Health: {health_grade} ({health_score:.0f}/100). "
            f"Missing: {total_missing_pct:.1f}%. "
            f"Duplicates: {n_duplicates:,}. "
            f"Task: {suggested_task}. "
            f"Target: {target_col or 'not detected'}."
        )

        return {
            "status": "completed",
            "file_path": file_path,
            "row_count": n_rows,
            "column_count": n_cols,
            "columns": [str(c) for c in df.columns],
            "numeric_columns": len(numeric_cols),
            "categorical_columns": len(categorical_cols),
            "duplicate_rows": n_duplicates,
            "missing_values_pct": round(total_missing_pct, 2),
            "health_score": round(health_score, 1),
            "health_grade": health_grade,
            "target_suggestions": target_candidates[:3],
            "target_col": target_col,
            "suggested_task": suggested_task,
            "class_distribution": class_distribution,
            "column_info": column_info,
            "missing_analysis": missing_analysis,
            "outlier_analysis": outlier_analysis,
            "statistics": stats_dict,
            "feature_importance_prelim": feature_importance_prelim,
            "chart_paths": chart_paths,
            "summary_text": summary_text,
        }

    except Exception as exc:
        traceback.print_exc()
        return {"status": "failed", "error": str(exc)}


def _generate_charts(
    run_id: str, df: pd.DataFrame,
    numeric_cols: list, categorical_cols: list,
    target_col: str | None, class_distribution: dict,
) -> dict[str, str]:
    """Generate and save EDA charts. Returns dict of filename -> artifact URL."""
    charts = {}
    run_dir = artifact_service.run_dir(run_id)

    # 1. Correlation Heatmap
    try:
        num_for_corr = [c for c in numeric_cols if df[c].nunique() > 2][:15]
        if len(num_for_corr) >= 2:
            corr_matrix = df[num_for_corr].corr()
            fig, ax = plt.subplots(figsize=(max(8, len(num_for_corr)), max(6, len(num_for_corr)-2)))
            sns.heatmap(corr_matrix, annot=len(num_for_corr) <= 10, fmt=".2f",
                        cmap="coolwarm", center=0, ax=ax,
                        linewidths=0.5, square=True)
            ax.set_title("Correlation Heatmap", fontsize=14, fontweight="bold", pad=15)
            fig.tight_layout()
            fig.savefig(run_dir / "correlation_heatmap.png", dpi=120, bbox_inches="tight")
            plt.close(fig)
            charts["correlation_heatmap.png"] = f"/api/v1/agent-runs/artifacts/{run_id}/correlation_heatmap.png"
            print(f"[ProfilingService] Saved correlation_heatmap.png ({len(num_for_corr)} features)")
    except Exception as exc:
        print(f"[ProfilingService] Correlation heatmap failed: {exc}")

    # 2. Missing Values Bar Chart
    try:
        missing = df.isnull().sum()
        missing = missing[missing > 0].sort_values(ascending=False)
        if len(missing) > 0:
            fig, ax = plt.subplots(figsize=(max(8, len(missing)*0.6), 5))
            bars = ax.bar(missing.index, missing.values / len(df) * 100,
                          color=["#ef4444" if v/len(df)*100 > 20 else
                                 "#f97316" if v/len(df)*100 > 5 else "#3b82f6"
                                 for v in missing.values])
            ax.set_xlabel("Column")
            ax.set_ylabel("Missing (%)")
            ax.set_title("Missing Values by Column", fontsize=14, fontweight="bold")
            ax.tick_params(axis="x", rotation=45)
            for bar, val in zip(bars, missing.values):
                ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.2,
                        f"{val/len(df)*100:.1f}%", ha="center", va="bottom", fontsize=8)
            fig.tight_layout()
            fig.savefig(run_dir / "missing_values.png", dpi=120, bbox_inches="tight")
            plt.close(fig)
            charts["missing_values.png"] = f"/api/v1/agent-runs/artifacts/{run_id}/missing_values.png"
            print(f"[ProfilingService] Saved missing_values.png ({len(missing)} columns with missing)")
        else:
            # Still generate chart showing "no missing values"
            fig, ax = plt.subplots(figsize=(6, 4))
            ax.text(0.5, 0.5, "OK No Missing Values\nDataset is Complete",
                    ha="center", va="center", fontsize=16, color="#22c55e",
                    transform=ax.transAxes, fontweight="bold")
            ax.set_axis_off()
            ax.set_title("Missing Values Analysis", fontsize=14, fontweight="bold")
            fig.tight_layout()
            fig.savefig(run_dir / "missing_values.png", dpi=120, bbox_inches="tight")
            plt.close(fig)
            charts["missing_values.png"] = f"/api/v1/agent-runs/artifacts/{run_id}/missing_values.png"
    except Exception as exc:
        print(f"[ProfilingService] Missing values chart failed: {exc}")

    # 3. Class Distribution
    try:
        if target_col and target_col in df.columns:
            vc = df[target_col].value_counts()
            fig, axes = plt.subplots(1, 2, figsize=(10, 4))

            # Bar chart
            colors = ["#6366f1", "#ec4899", "#f59e0b", "#22c55e", "#3b82f6", "#ef4444"]
            axes[0].bar(vc.index.astype(str), vc.values,
                        color=colors[:len(vc)])
            axes[0].set_xlabel("Class")
            axes[0].set_ylabel("Count")
            axes[0].set_title(f"Class Distribution - {target_col}")
            axes[0].tick_params(axis="x", rotation=30)
            for i, (idx, val) in enumerate(vc.items()):
                axes[0].text(i, val + vc.max()*0.01, f"{val:,}\n({val/len(df)*100:.1f}%)",
                             ha="center", fontsize=8)

            # Pie chart
            axes[1].pie(vc.values, labels=vc.index.astype(str),
                        colors=colors[:len(vc)], autopct="%1.1f%%", startangle=90)
            axes[1].set_title(f"Class Balance - {target_col}")

            fig.suptitle(f"Target Variable: {target_col}", fontsize=13, fontweight="bold")
            fig.tight_layout()
            fig.savefig(run_dir / "class_distribution.png", dpi=120, bbox_inches="tight")
            plt.close(fig)
            charts["class_distribution.png"] = f"/api/v1/agent-runs/artifacts/{run_id}/class_distribution.png"
            print(f"[ProfilingService] Saved class_distribution.png (target={target_col})")
    except Exception as exc:
        print(f"[ProfilingService] Class distribution chart failed: {exc}")

    return charts
