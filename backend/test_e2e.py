#!/usr/bin/env python3
"""
Phase 11 — End-to-End Validation Script

Tests the complete Autonomous Data Science Team workflow:
1. Register / Login
2. Create Workspace
3. Create Project (inside workspace)
4. Upload Dataset (CSV)
5. Upload PDF Document
6. Run Agents
7. Check Memory, Reports, Insights
8. Check ML, Evaluation endpoints
9. Verify Debug endpoint

Run: python backend/test_e2e.py
"""

import sys
import os
import time
import json
import requests

# Force UTF-8 output
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE = "http://localhost:8000/api/v1"
EMAIL    = f"e2e_{int(time.time())}@test.com"
PASSWORD = "E2eTest@12345"
NAME     = "E2E Test User"

RESULTS: list[dict] = []


def step(name: str, ok: bool, detail: str = "") -> bool:
    icon = "[OK]" if ok else "[FAIL]"
    msg = f"  {icon} {name}"
    if detail:
        msg += f" -- {detail}"
    print(msg)
    RESULTS.append({"step": name, "passed": ok, "detail": detail})
    return ok


def run_e2e() -> int:
    print("\n" + "=" * 60)
    print("Autonomous Data Science Team -- E2E Validation")
    print("=" * 60)

    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})

    # ── 1. Register ───────────────────────────────────────────────
    print("\n[PHASE 1] Authentication")
    try:
        r = session.post(f"{BASE}/auth/register", json={
            "full_name": NAME, "email": EMAIL,
            "password": PASSWORD, "confirm_password": PASSWORD,
        })
        if not step("Register new user", r.status_code == 201, f"status={r.status_code}"):
            print("  [!] Backend not reachable or register failed. Is backend running on :8000?")
            if r.status_code != 201:
                print(f"      Response: {r.text[:200]}")
            return _report()

        tokens = r.json()
        access_token = tokens.get("access_token")
        session.headers.update({"Authorization": f"Bearer {access_token}"})
        step("Got access token", bool(access_token))

        r = session.get(f"{BASE}/auth/me")
        step("GET /auth/me (200)", r.status_code == 200, r.json().get("email", str(r.status_code)))

    except requests.ConnectionError:
        step("Connect to backend", False, "Connection refused — backend not running on port 8000")
        return _report()

    # ── 2. Workspace ──────────────────────────────────────────────
    print("\n[PHASE 2] Workspace & Project")
    r = session.post(f"{BASE}/workspaces", json={
        "name": "E2E Test Workspace", "description": "Auto-generated e2e workspace"
    })
    step("POST /workspaces (201)", r.status_code == 201, f"status={r.status_code} {r.text[:100] if r.status_code != 201 else ''}")
    workspace_id = r.json().get("id") if r.status_code == 201 else None

    r2 = session.get(f"{BASE}/workspaces")
    step("GET /workspaces (200)", r2.status_code == 200, f"count={len(r2.json().get('workspaces', r2.json() if isinstance(r2.json(), list) else []))}")

    # ── 3. Project ────────────────────────────────────────────────
    project_id = None
    if workspace_id:
        r = session.post(f"{BASE}/workspaces/{workspace_id}/projects", json={
            "name": "E2E Test Project", "description": "Auto e2e project"
        })
        step("POST /workspaces/{id}/projects (201)", r.status_code == 201, f"status={r.status_code}")
        project_id = r.json().get("id") if r.status_code == 201 else None
    else:
        step("Create project", False, "skipped -- no workspace_id")

    r3 = session.get(f"{BASE}/projects")
    step("GET /projects (200)", r3.status_code == 200, f"status={r3.status_code}")

    # ── 4. Stats ──────────────────────────────────────────────────
    print("\n[PHASE 3] Stats")
    r = session.get(f"{BASE}/stats")
    step("GET /stats (200)", r.status_code == 200, json.dumps(r.json()) if r.status_code == 200 else f"status={r.status_code}")

    # ── 5. Dataset upload ─────────────────────────────────────────
    print("\n[PHASE 4] Dataset Pipeline")
    dataset_id = None
    if project_id:
        csv_content = b"id,age,income,churn\n1,25,50000,0\n2,35,75000,1\n3,45,90000,0\n4,22,30000,1\n5,55,120000,0"
        r = requests.post(
            f"{BASE}/projects/{project_id}/datasets",
            files={"file": ("e2e_test.csv", csv_content, "text/csv")},
            data={"name": "E2E Dataset"},
            headers={"Authorization": session.headers["Authorization"]},
        )
        step("POST /projects/{id}/datasets (201)", r.status_code == 201, f"status={r.status_code} {r.text[:120] if r.status_code != 201 else ''}")
        dataset_id = r.json().get("id") if r.status_code == 201 else None

        r2 = session.get(f"{BASE}/projects/{project_id}/datasets")
        step("GET /projects/{id}/datasets (200)", r2.status_code == 200, f"count={r2.json().get('total', '?')}")
    else:
        step("Dataset upload", False, "skipped -- no project_id")

    # ── 6. Document upload ────────────────────────────────────────
    print("\n[PHASE 5] RAG / Document Pipeline")
    doc_id = None
    if project_id:
        r = requests.post(
            f"{BASE}/projects/{project_id}/documents",
            files={"file": ("e2e_test.pdf", b"%PDF-1.4 1 0 obj<</Type/Catalog>>endobj", "application/pdf")},
            data={"name": "E2E Document"},
            headers={"Authorization": session.headers["Authorization"]},
        )
        step("POST /projects/{id}/documents (201)", r.status_code == 201, f"status={r.status_code} {r.text[:120] if r.status_code != 201 else ''}")
        doc_id = r.json().get("id") if r.status_code == 201 else None

        r2 = session.get(f"{BASE}/projects/{project_id}/documents")
        step("GET /projects/{id}/documents (200)", r2.status_code == 200, f"status={r2.status_code}")
    else:
        step("Document upload", False, "skipped -- no project_id")

    # ── 7. Agent run ──────────────────────────────────────────────
    print("\n[PHASE 6] Agent Execution (LangGraph)")
    run_id = None
    if project_id:
        r = session.post(f"{BASE}/projects/{project_id}/agent-runs", json={
            "objective": "Analyze churn dataset and identify key predictors"
        })
        step("POST /projects/{id}/agent-runs (201)", r.status_code == 201, f"status={r.status_code}")
        run_id = r.json().get("id") if r.status_code == 201 else None

        if run_id:
            print("  [*] Waiting 10s for agents to process...")
            time.sleep(10)

            r2 = session.get(f"{BASE}/agent-runs/{run_id}")
            step("GET /agent-runs/{id} (200)", r2.status_code == 200)
            if r2.status_code == 200:
                data = r2.json()
                step("Agent run has status", bool(data.get("status")), f"status={data.get('status')}")

            r3 = session.get(f"{BASE}/agent-runs/{run_id}/debug")
            step("GET /agent-runs/{id}/debug (200)", r3.status_code == 200)
            if r3.status_code == 200:
                debug = r3.json()
                final = debug.get("final_output", {})
                step("Planner output in state", bool(final.get("planner_output")))
                step("Events recorded", len(final.get("events", [])) > 0, f"count={len(final.get('events', []))}")

            r4 = session.get(f"{BASE}/agent-runs/{run_id}/logs")
            step("GET /agent-runs/{id}/logs (200)", r4.status_code == 200)

            r5 = session.get(f"{BASE}/projects/{project_id}/agent-runs")
            step("GET project agent-runs list (200)", r5.status_code == 200, f"total={r5.json().get('total', '?')}")
    else:
        step("Agent run", False, "skipped -- no project_id")

    # ── 8. Memory ─────────────────────────────────────────────────
    print("\n[PHASE 7] Memory System")
    r = session.get(f"{BASE}/memories")
    step("GET /memories (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/memories/stats")
    step("GET /memories/stats (200)", r.status_code == 200)

    # ── 9. Knowledge base ─────────────────────────────────────────
    print("\n[PHASE 8] Knowledge Base (RAG)")
    if project_id:
        r = session.get(f"{BASE}/projects/{project_id}/knowledge")
        step("GET /projects/{id}/knowledge (200)", r.status_code == 200, f"status={r.status_code}")

    # ── 10. Reports & Insights ────────────────────────────────────
    print("\n[PHASE 9] Reports & Insights")
    r = session.get(f"{BASE}/reports")
    step("GET /reports (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/insights")
    step("GET /insights (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/recommendations")
    step("GET /recommendations (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/risks")
    step("GET /risks (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/analytics")
    step("GET /analytics (200)", r.status_code == 200)

    r = session.get(f"{BASE}/activity")
    step("GET /activity (200)", r.status_code == 200)

    if project_id:
        r = session.get(f"{BASE}/projects/{project_id}/reports")
        step("GET /projects/{id}/reports (200)", r.status_code == 200)

    # ── 11. ML Engine ─────────────────────────────────────────────
    print("\n[PHASE 10] ML Engine")
    if project_id:
        r = session.get(f"{BASE}/projects/{project_id}/models")
        step("GET /projects/{id}/models (200)", r.status_code == 200, f"status={r.status_code}")

    # ── 12. Evaluation ────────────────────────────────────────────
    print("\n[PHASE 11] Evaluation & QA")
    r = session.get(f"{BASE}/evaluations")
    step("GET /evaluations (200)", r.status_code == 200, f"total={r.json().get('total', '?')}")

    r = session.get(f"{BASE}/analytics/quality")
    step("GET /analytics/quality (200)", r.status_code == 200)

    return _report()


def _report() -> int:
    print("\n" + "=" * 60)
    total  = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["passed"])
    failed = total - passed
    pct    = int(passed / total * 100) if total else 0

    print(f"Results: {passed}/{total} passed ({pct}%)")
    if failed:
        print(f"\nFailed steps:")
        for r in RESULTS:
            if not r["passed"]:
                print(f"  * {r['step']}: {r['detail']}")

    label = "PRODUCTION READY" if pct >= 90 else "NEARLY READY" if pct >= 75 else "NEEDS WORK" if pct >= 60 else "CRITICAL ISSUES"
    print(f"\nProduction Readiness: {pct}% -- {label}")
    print("=" * 60 + "\n")

    with open("e2e_results.json", "w", encoding="utf-8") as f:
        json.dump({"total": total, "passed": passed, "pct": pct, "label": label, "results": RESULTS}, f, indent=2)
    print("Full results saved to e2e_results.json")
    return pct


if __name__ == "__main__":
    pct = run_e2e()
    sys.exit(0 if pct >= 70 else 1)
