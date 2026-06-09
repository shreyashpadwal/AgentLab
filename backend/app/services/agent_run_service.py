"""
Agent Run Service - orchestrates the 7-agent pipeline with real-time DB step updates.

Pipeline: planner -> analyst -> [researcher] -> ml_engineer -> code_executor -> reviewer -> report_writer

Each agent writes a 'running' step BEFORE execution and 'completed'/'failed' AFTER,
so the frontend polling sees real-time progress during the run.
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.agents.workflow import create_initial_state
from app.agents.planner_agent import PlannerAgent
from app.agents.analyst_agent import AnalystAgent
from app.agents.researcher_agent import ResearcherAgent
from app.agents.ml_engineer_agent import MLEngineerAgent
from app.agents.code_executor_agent import CodeExecutorAgent
from app.agents.reviewer_agent import ReviewerAgent
from app.agents.report_agent import ReportAgent
from app.config import settings
from app.models.agent_run import AgentRun
from app.repositories.agent_run_repo import agent_run_repo
from app.repositories.activity_repo import activity_repo
from app.schemas.agent_run import AgentRunResponse

AGENT_OUTPUT_KEYS = {
    "planner":       "planner_output",
    "analyst":       "analyst_output",
    "researcher":    "research_output",
    "ml_engineer":   "ml_output",
    "code_executor": "executor_output",
    "reviewer":      "reviewer_output",
    "report_writer": "report_output",
}

TERMINAL_STATES = {"awaiting_approval", "completed", "failed", "cancelled"}
TERMINAL_AGENTS = {"completed", "awaiting_approval", "awaiting_human_approval",
                   "failed", "__end__", "report_writer_done"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _fresh_agent_map() -> dict:
    """Create a new stateless agent set for every run."""
    return {
        "planner":       PlannerAgent(),
        "analyst":       AnalystAgent(),
        "researcher":    ResearcherAgent(),
        "ml_engineer":   MLEngineerAgent(),
        "code_executor": CodeExecutorAgent(),
        "reviewer":      ReviewerAgent(),
        "report_writer": ReportAgent(),
    }


def _upsert_step(
    db: Session, run: AgentRun, agent_name: str, status: str, step_index: int,
    output_data: dict | None = None, error_message: str | None = None,
    started_at: datetime | None = None, completed_at: datetime | None = None,
    duration_ms: int | None = None,
) -> None:
    from app.models.agent_run import AgentStep
    existing = db.query(AgentStep).filter(
        AgentStep.run_id == run.id,
        AgentStep.agent_name == agent_name,
    ).first()
    if existing:
        existing.status = status
        if output_data is not None: existing.output_data = output_data
        if error_message is not None: existing.error_message = error_message
        if started_at:    existing.started_at = started_at
        if completed_at:  existing.completed_at = completed_at
        if duration_ms:   existing.duration_ms = duration_ms
        db.commit()
    else:
        agent_run_repo.create_step(
            db, run_id=run.id, agent_name=agent_name, status=status,
            step_index=step_index, output_data=output_data,
            started_at=started_at, completed_at=completed_at, duration_ms=duration_ms,
        )


class AgentRunService:

    def create_run(self, db: Session, project_id: uuid.UUID, user_id: uuid.UUID, objective: str) -> AgentRun:
        run = agent_run_repo.create_run(db, project_id=project_id, user_id=user_id,
                                         objective=objective, status="pending")
        activity_repo.create(db, project_id=project_id, event_type="agent_run_started",
                              title="Agent run queued",
                              description=f'Objective: "{objective[:100]}"',
                              user_id=user_id, meta={"run_id": str(run.id)})
        print(f"[AgentRunService] Created run {run.id} for project {project_id}")
        return run

    def execute_run(
        self, db: Session, run_id: uuid.UUID,
        dataset_info: dict | None = None,
        document_info: dict | None = None,
        project_info: dict | None = None,
    ) -> AgentRun:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="Agent run not found")

        print(f"[AgentRunService] === Starting execution for run {run_id} ===")
        print(f"[AgentRunService] Dataset: {dataset_info}")
        print(f"[AgentRunService] Docs: {(document_info or {}).get('count', 0)}")

        dataset_info = dataset_info or {}
        document_info = document_info or {}
        project_info = project_info or {}
        agent_map = _fresh_agent_map()

        run = agent_run_repo.update_run(db, run, status="running",
                                         started_at=_now(), current_agent="planner")

        state = create_initial_state(
            run_id=str(run_id), project_id=str(run.project_id),
            user_id=str(run.user_id) if run.user_id else "",
            objective=run.objective,
            dataset_info=dataset_info,
            document_info=document_info,
            project_info=project_info,
        )

        all_errors: list[str] = []
        step_idx = 0
        visited: dict[str, int] = {}

        try:
            for _ in range(30):  # safety cap
                agent_name = state.get("current_agent", "planner")
                pipeline_status = state.get("status", "running")

                if pipeline_status in TERMINAL_STATES or agent_name in TERMINAL_AGENTS:
                    break

                agent = agent_map.get(agent_name)
                if not agent:
                    print(f"[AgentRunService] Unknown agent '{agent_name}' - stopping")
                    break

                visited[agent_name] = visited.get(agent_name, 0) + 1
                if visited[agent_name] > 2:
                    print(f"[AgentRunService] {agent_name} visited too many times - stopping")
                    break

                print(f"[AgentRunService] > Running: {agent_name} (visit #{visited[agent_name]})")
                step_start = _now()
                _upsert_step(db, run, agent_name, "running", step_idx, started_at=step_start)
                agent_run_repo.update_run(db, run, current_agent=agent_name)

                t0 = time.perf_counter()
                try:
                    state = agent(state)
                    duration_ms = int((time.perf_counter() - t0) * 1000)
                    step_end = _now()
                    step_status = "completed"
                    output_key = AGENT_OUTPUT_KEYS.get(agent_name)
                    output_data = state.get(output_key) if output_key else None
                    print(f"[AgentRunService] OK {agent_name} done in {duration_ms}ms -> next: {state.get('current_agent')}")
                except Exception as exc:
                    import traceback; traceback.print_exc()
                    duration_ms = int((time.perf_counter() - t0) * 1000)
                    step_end = _now()
                    step_status = "failed"
                    output_data = {"error": str(exc)}
                    all_errors.append(f"{agent_name}: {exc}")
                    state = {**state, "status": "failed", "current_agent": "failed",
                             "errors": state.get("errors", []) + [str(exc)]}
                    print(f"[AgentRunService] FAIL {agent_name} FAILED: {exc}")

                _upsert_step(db, run, agent_name, step_status, step_idx,
                             output_data=output_data, started_at=step_start,
                             completed_at=step_end, duration_ms=duration_ms)
                step_idx += 1

                if step_status == "failed":
                    break

                new_pipeline_status = state.get("status", "running")
                if new_pipeline_status in TERMINAL_STATES:
                    break

        except Exception as exc:
            import traceback; traceback.print_exc()
            all_errors.append(f"Fatal: {exc}")
            state = {**state, "status": "failed"}

        # -- Final DB update ---------------------------------------------------
        final_status = state.get("status", "failed")
        final_agent  = state.get("current_agent", "unknown")
        all_errors.extend(state.get("errors", []))

        print(f"[AgentRunService] === Pipeline done: status={final_status} agent={final_agent} ===")

        run = agent_run_repo.update_run(
            db, run,
            status=final_status,
            current_agent=final_agent,
            execution_plan=state.get("planner_output"),
            final_output={
                "run_context": {
                    "project_id": str(run.project_id),
                    "run_id": str(run_id),
                    "dataset_id": dataset_info.get("dataset_id"),
                    "dataset_name": dataset_info.get("dataset_name") or dataset_info.get("original_filename") or dataset_info.get("name"),
                    "dataset_shape": [dataset_info.get("row_count"), dataset_info.get("column_count")],
                    "target_column": (
                        (state.get("ml_output") or {}).get("target_column")
                        or (state.get("analyst_output") or {}).get("target_col")
                        or dataset_info.get("hint_target")
                    ),
                    "columns": dataset_info.get("columns") or [
                        c.get("name") for c in dataset_info.get("columns_meta", []) if isinstance(c, dict)
                    ],
                },
                "dataset_info":    dataset_info,
                "document_info":   document_info,
                "project_info":    project_info,
                "planner_output":  state.get("planner_output"),
                "analyst_output":  state.get("analyst_output"),
                "ml_output":       state.get("ml_output"),
                "executor_output": state.get("executor_output"),
                "research_output": state.get("research_output"),
                "reviewer_output": state.get("reviewer_output"),
                "report_output":   state.get("report_output"),
                "events":          state.get("events", []),
                "errors":          all_errors,
                "status":          final_status,
            },
            retry_count=state.get("retry_count", 0),
            completed_at=_now() if final_status in ("completed", "failed") else None,
        )

        # Activity log
        if final_status == "awaiting_approval":
            activity_repo.create(db, project_id=run.project_id,
                event_type="agent_approval_requested", title="Human approval requested",
                description="All 6 agents completed. Awaiting your sign-off before report generation.",
                user_id=run.user_id, meta={"run_id": str(run_id)})
        elif final_status == "completed":
            activity_repo.create(db, project_id=run.project_id,
                event_type="agent_run_completed", title="Agent run completed",
                description="All agents finished. Report generated.",
                user_id=run.user_id, meta={"run_id": str(run_id)})
        elif final_status == "failed":
            activity_repo.create(db, project_id=run.project_id,
                event_type="agent_run_failed", title="Agent run failed",
                description=f"Errors: {'; '.join(all_errors[:2])}",
                user_id=run.user_id, meta={"run_id": str(run_id)})

        return run

    def execute_run_background(
        self, run_id: uuid.UUID,
        dataset_info: dict | None = None,
        document_info: dict | None = None,
        project_info: dict | None = None,
    ) -> None:
        from app.database import SessionLocal
        import traceback
        print(f"[AgentRunService] Background task started for run_id={run_id}")
        db = SessionLocal()
        try:
            self.execute_run(db=db, run_id=run_id, dataset_info=dataset_info,
                              document_info=document_info, project_info=project_info)
            print(f"[AgentRunService] Background task DONE for run_id={run_id}")
        except Exception as exc:
            print(f"[AgentRunService] Background task FAILED: {exc}")
            traceback.print_exc()
            try:
                run = agent_run_repo.get_run(db, run_id)
                if run:
                    agent_run_repo.update_run(db, run, status="failed",
                                               error_message=str(exc), completed_at=_now())
            except Exception:
                pass
        finally:
            db.close()

    def fail_run(self, db: Session, run_id: uuid.UUID, error: str) -> AgentRun | None:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            return None
        return agent_run_repo.update_run(
            db,
            run,
            status="failed",
            current_agent="failed",
            error_message=error,
            final_output={
                "run_context": {
                    "project_id": str(run.project_id),
                    "run_id": str(run_id),
                },
                "status": "failed",
                "errors": [error],
            },
            completed_at=_now(),
        )

    def approve_run(self, db: Session, run_id: uuid.UUID, user_id: uuid.UUID,
                    feedback: str | None = None) -> AgentRun:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="Agent run not found")
        if run.status != "awaiting_approval":
            raise HTTPException(status_code=400, detail=f"Run status is '{run.status}', not 'awaiting_approval'")

        saved = run.final_output or {}
        saved_state = {
            "run_id": str(run_id), "project_id": str(run.project_id),
            "user_id": str(user_id), "objective": run.objective,
            "dataset_info": saved.get("dataset_info") or {},
            "document_info": saved.get("document_info") or {},
            "project_info": saved.get("project_info") or {},
            "planner_output":  saved.get("planner_output"),
            "analyst_output":  saved.get("analyst_output"),
            "ml_output":       saved.get("ml_output"),
            "executor_output": saved.get("executor_output"),
            "research_output": saved.get("research_output"),
            "reviewer_output": saved.get("reviewer_output"),
            "report_output":   None,
            "current_agent":   "report_writer",
            "retry_count":     saved.get("retry_count", 0),
            "max_retries":     2, "status": "running",
            "revision_target": None, "reviewer_feedback": None,
            "events": saved.get("events", []), "errors": saved.get("errors", []),
        }

        print(f"[AgentRunService] Running report_writer for run {run_id}")
        t0 = time.perf_counter()
        final_state = _fresh_agent_map()["report_writer"](saved_state)
        duration_ms = int((time.perf_counter() - t0) * 1000)
        print(f"[AgentRunService] report_writer done in {duration_ms}ms")

        _upsert_step(db, run, "report_writer", "completed", 6,
                     output_data=final_state.get("report_output"), duration_ms=duration_ms)

        updated_output = {**saved, "report_output": final_state.get("report_output")}
        run = agent_run_repo.update_run(
            db, run, status="completed", current_agent="completed",
            approved_at=_now(), approved_by=user_id, approval_feedback=feedback,
            final_output=updated_output, completed_at=_now(),
        )
        activity_repo.create(db, project_id=run.project_id, event_type="agent_run_approved",
            title="Run approved - Report generated",
            description=feedback or "User approved. Report written.",
            user_id=user_id, meta={"run_id": str(run_id)})
        return run

    def reject_run(self, db: Session, run_id: uuid.UUID, user_id: uuid.UUID,
                   feedback: str | None = None) -> AgentRun:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="Agent run not found")
        run = agent_run_repo.update_run(db, run, status="failed",
            error_message=f"Rejected: {feedback or 'No reason'}", completed_at=_now())
        activity_repo.create(db, project_id=run.project_id, event_type="agent_run_rejected",
            title="Run rejected", description=feedback or "Rejected by user",
            user_id=user_id, meta={"run_id": str(run_id)})
        return run

    def cancel_run(self, db: Session, run_id: uuid.UUID) -> AgentRun:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="Agent run not found")
        return agent_run_repo.update_run(db, run, status="cancelled", completed_at=_now())

    def get_run(self, db: Session, run_id: uuid.UUID) -> AgentRun:
        run = agent_run_repo.get_run(db, run_id)
        if not run:
            raise HTTPException(status_code=404, detail="Agent run not found")
        return run

    def list_runs(self, db: Session, project_id: uuid.UUID,
                  skip: int = 0, limit: int = 20) -> tuple[list[AgentRun], int]:
        return agent_run_repo.list_runs(db, project_id, skip=skip, limit=limit)


agent_run_service = AgentRunService()
