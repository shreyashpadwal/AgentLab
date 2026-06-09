"""
Report Service - generates final_report.pdf using fpdf2.
Sections: Executive Summary, Dataset Overview, EDA Findings,
          Research Findings, Model Comparison, Best Model,
          Business Impact, Recommendations.
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from pathlib import Path

from app.services import artifact_service


def generate_pdf_report(
    run_id: str,
    objective: str,
    planner_output: dict,
    analyst_output: dict,
    ml_output: dict,
    executor_output: dict,
    research_output: dict,
    reviewer_output: dict,
) -> Path | None:
    try:
        from fpdf import FPDF
    except ImportError:
        print("[ReportService] fpdf2 not installed - skipping PDF generation")
        return None

    run_dir = artifact_service.run_dir(run_id)
    pdf_path = run_dir / "final_report.pdf"

    class PDF(FPDF):
        def header(self):
            self.set_font("Helvetica", "B", 11)
            self.set_text_color(79, 70, 229)
            self.cell(0, 8, "Autonomous Data Science Team - Analysis Report", align="C")
            self.ln(4)
            self.set_draw_color(79, 70, 229)
            self.set_line_width(0.4)
            self.line(10, self.get_y(), 200, self.get_y())
            self.ln(3)

        def footer(self):
            self.set_y(-13)
            self.set_font("Helvetica", "I", 8)
            self.set_text_color(150, 150, 150)
            self.cell(0, 5, f"Page {self.page_no()} | Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} | Run ID: {run_id[:8]}", align="C")

        def section_title(self, title: str):
            self.ln(4)
            self.set_font("Helvetica", "B", 13)
            self.set_text_color(79, 70, 229)
            self.set_fill_color(238, 242, 255)
            self.cell(0, 8, f"  {title}", fill=True, ln=True)
            self.ln(2)
            self.set_text_color(30, 30, 30)

        def kv(self, label: str, value: str, indent: int = 0):
            self.set_font("Helvetica", "B", 9)
            self.set_x(10 + indent)
            self.cell(50, 5, label + ":", ln=False)
            self.set_font("Helvetica", "", 9)
            self.multi_cell(0, 5, str(value) if value else "N/A")

        def body_text(self, text: str, indent: int = 0):
            self.set_font("Helvetica", "", 9)
            self.set_x(10 + indent)
            self.multi_cell(0, 5, str(text))
            self.ln(1)

        def bullet(self, text: str, indent: int = 5):
            self.set_font("Helvetica", "", 9)
            self.set_x(10 + indent)
            self.multi_cell(0, 5, f"* {text}")

    pdf = PDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    pdf.set_margins(10, 18, 10)

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    task_type    = ml_output.get("task_type", "classification")
    best_model   = executor_output.get("best_model_name", "N/A")
    best_metrics = executor_output.get("best_model_metrics", {})
    leaderboard  = executor_output.get("leaderboard", [])

    # ===========================================================================
    # 1. COVER INFO
    # ===========================================================================
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(30, 30, 30)
    pdf.ln(4)
    pdf.multi_cell(0, 9, "Autonomous Data Science Team\nFinal Analysis Report", align="C")
    pdf.ln(3)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(0, 5, f"Generated: {generated_at}  |  Run ID: {run_id[:16]}", align="C", ln=True)
    pdf.ln(6)

    # ===========================================================================
    # 2. EXECUTIVE SUMMARY
    # ===========================================================================
    pdf.section_title("1. Executive Summary")
    pdf.kv("Objective", objective[:200])
    pdf.kv("Task Type", task_type.title())
    pdf.kv("Dataset", f"{analyst_output.get('row_count', 'N/A'):,} rows × {analyst_output.get('column_count', 'N/A')} columns"
           if isinstance(analyst_output.get('row_count'), int) else "N/A")
    pdf.kv("Target Column", ml_output.get("target_column", "N/A"))
    pdf.kv("Best Model", best_model)
    if task_type == "classification":
        pdf.kv("Best AUC", f"{best_metrics.get('roc_auc', 'N/A')}")
        pdf.kv("Best Accuracy", f"{best_metrics.get('accuracy', 'N/A')}")
    else:
        pdf.kv("Best R²", f"{best_metrics.get('r2_score', 'N/A')}")
    pdf.kv("Validation", reviewer_output.get("verdict", "N/A").title())
    pdf.kv("Artifacts Generated", str(len(executor_output.get("artifacts", []))) + " files")

    # ===========================================================================
    # 3. DATASET OVERVIEW
    # ===========================================================================
    pdf.section_title("2. Dataset Overview")
    pdf.kv("File", analyst_output.get("file_path", "N/A"))
    pdf.kv("Rows", f"{analyst_output.get('row_count', 'N/A'):,}" if isinstance(analyst_output.get('row_count'), int) else "N/A")
    pdf.kv("Columns", str(analyst_output.get("column_count", "N/A")))
    pdf.kv("Numeric Columns", str(analyst_output.get("numeric_columns", "N/A")))
    pdf.kv("Categorical Columns", str(analyst_output.get("categorical_columns", "N/A")))
    pdf.kv("Duplicate Rows", str(analyst_output.get("duplicate_rows", "N/A")))
    pdf.kv("Missing Values", f"{analyst_output.get('missing_values_pct', 0):.1f}%")
    pdf.kv("Health Grade", f"{analyst_output.get('health_grade', 'N/A')} ({analyst_output.get('health_score', 'N/A')}/100)")

    # Column types table
    col_info = analyst_output.get("column_info", [])
    if col_info:
        pdf.ln(3)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(60, 5, "Column Name", border=1)
        pdf.cell(25, 5, "Type", border=1)
        pdf.cell(30, 5, "Missing%", border=1)
        pdf.cell(25, 5, "Unique", border=1)
        pdf.ln()
        pdf.set_font("Helvetica", "", 8)
        for col in col_info[:20]:
            pdf.cell(60, 4, str(col.get("name", ""))[:28], border=1)
            pdf.cell(25, 4, str(col.get("dtype", ""))[:12], border=1)
            pdf.cell(30, 4, f"{col.get('missing_pct', 0):.1f}%", border=1)
            pdf.cell(25, 4, str(col.get("unique_values", "")), border=1)
            pdf.ln()

    # ===========================================================================
    # 4. EDA FINDINGS
    # ===========================================================================
    pdf.section_title("3. EDA Findings")
    # Class distribution
    class_dist = analyst_output.get("class_distribution", {})
    if class_dist:
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(0, 5, "Class Distribution:", ln=True)
        pdf.set_font("Helvetica", "", 9)
        total = sum(class_dist.values())
        for cls, cnt in class_dist.items():
            pct = cnt / total * 100 if total else 0
            pdf.body_text(f"  {cls}: {cnt:,} ({pct:.1f}%)", indent=5)

    # Missing values
    missing_cols = [m for m in analyst_output.get("missing_analysis", []) if m.get("missing_pct", 0) > 0]
    if missing_cols:
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(0, 5, "Columns with Missing Values:", ln=True)
        for m in missing_cols[:10]:
            pdf.bullet(f"{m['column']}: {m['missing_pct']:.1f}% missing ({m['severity']} severity) -> {m['recommendation']}")

    # Feature importance (prelim)
    fi = analyst_output.get("feature_importance_prelim", [])
    if fi:
        pdf.set_font("Helvetica", "B", 9)
        pdf.ln(2)
        pdf.cell(0, 5, "Top Features by Correlation:", ln=True)
        for f in fi[:8]:
            pdf.bullet(f"#{f['rank']} {f['feature']}: importance={f['importance']:.4f} ({f.get('importance_pct', 0):.1f}%)")

    # Outliers
    outliers = analyst_output.get("outlier_analysis", [])
    if outliers:
        pdf.set_font("Helvetica", "B", 9)
        pdf.ln(2)
        pdf.cell(0, 5, "Outlier Analysis (IQR method):", ln=True)
        for o in outliers[:5]:
            pdf.bullet(f"{o['column']}: {o['outlier_count']} outliers ({o['outlier_pct']:.2f}%)")

    # ===========================================================================
    # 5. RESEARCH FINDINGS
    # ===========================================================================
    if research_output.get("status") not in ("skipped", None, ""):
        pdf.section_title("4. Research Findings (Document Intelligence)")
        pdf.kv("Documents Processed", str(research_output.get("documents_processed", 0)))
        pdf.kv("Chunks Indexed", str(research_output.get("total_chunks", 0)))
        pdf.kv("Relevant Chunks", str(research_output.get("total_retrieved", 0)))
        pdf.ln(2)

        for doc_sum in research_output.get("document_summaries", [])[:3]:
            pdf.set_font("Helvetica", "B", 9)
            pdf.body_text(f"Document: {doc_sum.get('document', 'N/A')}")
            pdf.kv("  Status", doc_sum.get("status", "N/A"), indent=5)
            pdf.kv("  Chunks Generated", str(doc_sum.get("chunks_generated", 0)), indent=5)
            pdf.kv("  Relevant Chunks", str(doc_sum.get("chunks_retrieved", 0)), indent=5)
            for f in doc_sum.get("findings", [])[:3]:
                pdf.set_font("Helvetica", "I", 8)
                excerpt = f.get("excerpt", "")[:250]
                pdf.body_text(f"  Chunk #{f.get('chunk_index', '?')}: \"{excerpt}\"", indent=5)
    else:
        pdf.section_title("4. Research Findings")
        pdf.body_text("No documents were uploaded for this run.")

    # ===========================================================================
    # 6. MODEL COMPARISON
    # ===========================================================================
    pdf.section_title("5. Model Comparison")
    pdf.kv("Train Rows", f"{executor_output.get('train_rows', 'N/A'):,}" if isinstance(executor_output.get('train_rows'), int) else "N/A")
    pdf.kv("Test Rows",  f"{executor_output.get('test_rows', 'N/A'):,}" if isinstance(executor_output.get('test_rows'), int) else "N/A")
    pdf.kv("Task Type",  task_type.title())
    pdf.ln(3)

    if leaderboard:
        pdf.set_font("Helvetica", "B", 9)
        if task_type == "classification":
            pdf.cell(10,  5, "#",        border=1)
            pdf.cell(50,  5, "Model",    border=1)
            pdf.cell(25,  5, "Accuracy", border=1)
            pdf.cell(25,  5, "F1 Score", border=1)
            pdf.cell(25,  5, "ROC-AUC",  border=1)
            pdf.cell(25,  5, "Time(s)",  border=1)
        else:
            pdf.cell(10,  5, "#",      border=1)
            pdf.cell(60,  5, "Model",  border=1)
            pdf.cell(30,  5, "R²",     border=1)
            pdf.cell(30,  5, "MAE",    border=1)
            pdf.cell(30,  5, "RMSE",   border=1)
        pdf.ln()
        pdf.set_font("Helvetica", "", 9)
        for row in leaderboard:
            m = row.get("metrics", {})
            if task_type == "classification":
                pdf.cell(10,  4, str(row.get("rank", "")), border=1)
                pdf.cell(50,  4, str(row.get("model_name", ""))[:22], border=1)
                pdf.cell(25,  4, str(m.get("accuracy", "N/A")), border=1)
                pdf.cell(25,  4, str(m.get("f1_score", "N/A")), border=1)
                pdf.cell(25,  4, str(m.get("roc_auc", "N/A")), border=1)
                pdf.cell(25,  4, str(row.get("training_time_sec", "N/A")), border=1)
            else:
                pdf.cell(10,  4, str(row.get("rank", "")), border=1)
                pdf.cell(60,  4, str(row.get("model_name", ""))[:28], border=1)
                pdf.cell(30,  4, str(m.get("r2_score", "N/A")), border=1)
                pdf.cell(30,  4, str(m.get("mae", "N/A")), border=1)
                pdf.cell(30,  4, str(m.get("rmse", "N/A")), border=1)
            pdf.ln()

    # ===========================================================================
    # 7. BEST MODEL + FEATURE IMPORTANCE
    # ===========================================================================
    pdf.section_title("6. Best Model & Feature Importance")
    pdf.kv("Best Model", best_model)
    for k, v in best_metrics.items():
        pdf.kv(f"  {k.replace('_', ' ').title()}", str(v))

    fi_rows = executor_output.get("feature_importance", [])
    if fi_rows:
        pdf.ln(3)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(0, 5, "Top Feature Importances:", ln=True)
        pdf.set_font("Helvetica", "", 9)
        for f in fi_rows[:10]:
            name = f.get("feature", f.get("name", "?"))
            imp  = f.get("importance", f.get("coefficient", 0))
            pct  = f.get("importance_pct", 0)
            pdf.bullet(f"#{f.get('rank', '?')} {name}: {float(imp):.4f} ({float(pct):.1f}%)")

    # ===========================================================================
    # 8. ML ENGINEER STRATEGY
    # ===========================================================================
    pdf.section_title("7. ML Engineer Strategy & Model Rationale")
    for mp in ml_output.get("model_plan", []):
        pdf.set_font("Helvetica", "B", 9)
        pdf.body_text(f"> {mp.get('model_name', '?')}")
        pdf.body_text(mp.get("rationale", ""), indent=5)

    # ===========================================================================
    # 9. VALIDATION SUMMARY
    # ===========================================================================
    pdf.section_title("8. Reviewer Validation Summary")
    for check in reviewer_output.get("checks", []):
        icon = "OK" if check.get("passed") else "FAIL"
        pdf.set_font("Helvetica", "B" if check.get("passed") else "", 9)
        pdf.bullet(f"{icon} {check.get('check', '?')}: {check.get('detail', '')}")

    # ===========================================================================
    # 10. RECOMMENDATIONS
    # ===========================================================================
    pdf.section_title("9. Business Impact & Recommendations")
    task = task_type
    recs = [
        f"Deploy {best_model} as the primary prediction model for {objective[:60]}.",
        "Monitor model performance on new data with a monthly re-training cadence.",
        "Investigate top-3 features for targeted business interventions.",
        "Set up an A/B test to validate model-driven decisions against baseline.",
        "Review data quality issues (missing values, outliers) identified in EDA for future data collection.",
    ]
    if task == "classification":
        recs.append(f"Use {best_model} prediction scores to prioritize high-risk cases for proactive action.")
    else:
        recs.append("Use predicted values for demand planning and resource allocation.")

    for rec in recs:
        pdf.bullet(rec)

    # ===========================================================================
    # 11. ARTIFACTS LIST
    # ===========================================================================
    pdf.section_title("10. Generated Artifacts")
    artifacts = executor_output.get("artifacts", [])
    for art in artifacts:
        pdf.bullet(art)

    pdf.output(str(pdf_path))
    print(f"[ReportService] PDF saved: {pdf_path} ({pdf_path.stat().st_size:,} bytes)")
    return pdf_path
