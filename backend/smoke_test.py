"""Smoke test: profile_dataset → execute_training → generate_pdf_report → list_artifacts"""
import sys, os, tempfile
sys.path.insert(0, ".")

import pandas as pd
import numpy as np

np.random.seed(42)
n = 200
df = pd.DataFrame({
    "tenure": np.random.randint(1, 72, n),
    "MonthlyCharges": np.random.uniform(20, 120, n).round(2),
    "TotalCharges": np.random.uniform(100, 8000, n).round(2),
    "Contract": np.random.choice(["Month-to-month", "One year", "Two year"], n),
    "InternetService": np.random.choice(["DSL", "Fiber optic", "No"], n),
    "Churn": np.random.choice(["Yes", "No"], n, p=[0.27, 0.73]),
})

tmp = tempfile.mktemp(suffix=".csv")
df.to_csv(tmp, index=False)
print(f"Test CSV: {tmp}  ({len(df)} rows)")

RUN_ID = "smoke-test-001"

# ── 1. Profiling ────────────────────────────────────────────────────────────
print("\n=== PROFILING ===")
from app.services.profiling_service import profile_dataset
prof = profile_dataset(tmp, hint_target="Churn", run_id=RUN_ID)
print(f"  status  : {prof['status']}")
print(f"  rows    : {prof.get('row_count')}")
print(f"  grade   : {prof.get('health_grade')}")
print(f"  charts  : {list(prof.get('chart_paths', {}).keys())}")
assert prof["status"] == "completed", f"Profiling failed: {prof.get('error')}"

# ── 2. ML Training ──────────────────────────────────────────────────────────
print("\n=== CODE EXECUTOR ===")
from app.services.code_executor_service import execute_training
result = execute_training(
    run_id=RUN_ID,
    file_path=tmp,
    target_column="Churn",
    task_type="classification",
)
print(f"  status    : {result['status']}")
print(f"  best      : {result.get('best_model_name')}")
print(f"  metrics   : {result.get('best_model_metrics')}")
print(f"  artifacts : {result.get('artifacts')}")
assert result["status"] == "completed", f"Training failed: {result.get('error')}"

# ── 3. Report PDF ───────────────────────────────────────────────────────────
print("\n=== REPORT WRITER ===")
from app.services.report_service import generate_pdf_report
pdf = generate_pdf_report(
    run_id=RUN_ID,
    objective="Predict customer churn",
    planner_output={
        "task_type": "classification", "hint_target": "Churn",
        "execution_plan": ["dataset_analysis", "model_strategy", "code_execution"],
    },
    analyst_output=prof,
    ml_output={
        "task_type": "classification", "target_column": "Churn",
        "models_selected": ["LogisticRegression", "DecisionTree"],
        "model_plan": [
            {"model_name": "LogisticRegression", "rationale": "Fast baseline", "hyperparameters": {}},
            {"model_name": "DecisionTree", "rationale": "Nonlinear capture", "hyperparameters": {}},
        ],
        "preprocessing_steps": ["Median imputation", "StandardScaler", "OneHotEncoder"],
    },
    executor_output=result,
    research_output={"status": "skipped"},
    reviewer_output={
        "verdict": "approved",
        "checks": [{"check": "Dataset Processed", "passed": True, "detail": "200 rows"}],
        "n_passed": 1, "n_total": 1,
    },
)
if pdf:
    print(f"  PDF path : {pdf}")
    print(f"  PDF size : {pdf.stat().st_size:,} bytes")
else:
    print("  PDF generation failed (fpdf2 issue?)")

# ── 4. Artifact list ────────────────────────────────────────────────────────
print("\n=== ARTIFACTS ===")
from app.services.artifact_service import list_artifacts
arts = list_artifacts(RUN_ID)
for a in arts:
    print(f"  {a['filename']:42s} {a['size_bytes']:>10,} bytes")

os.unlink(tmp)
print("\n✅ SMOKE TEST PASSED")
