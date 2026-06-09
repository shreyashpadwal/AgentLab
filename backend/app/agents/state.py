"""
LangGraph shared state - the single source of truth flowing through all agents.

Every agent reads from this state and returns an updated copy.
No direct agent-to-agent calls; all communication happens via state mutations.
"""

from __future__ import annotations
from typing import Any, Optional
from typing_extensions import TypedDict


class AgentState(TypedDict):
    # -- Identity --------------------------------------------
    run_id: str
    project_id: str
    user_id: str

    # -- Context passed in by the service layer ---------------
    objective: str
    dataset_info: Optional[dict[str, Any]]    # {row_count, column_count, columns_meta, ...}
    document_info: Optional[dict[str, Any]]   # {count, documents: [...]}
    project_info: Optional[dict[str, Any]]    # {name, description, status}

    # -- Agent outputs (accumulated through the run) ----------
    planner_output: Optional[dict[str, Any]]
    analyst_output: Optional[dict[str, Any]]
    ml_output: Optional[dict[str, Any]]
    executor_output: Optional[dict[str, Any]]   # from CodeExecutorAgent (real training)
    research_output: Optional[dict[str, Any]]
    reviewer_output: Optional[dict[str, Any]]
    report_output: Optional[dict[str, Any]]


    # -- Execution control -----------------------------------
    current_agent: str          # name of the agent that just ran / will run next
    retry_count: int            # how many times reviewer has requested revisions
    max_retries: int            # ceiling (default 2)
    status: str                 # running | awaiting_approval | completed | failed
    revision_target: Optional[str]   # agent name that must re-run (set by reviewer)
    reviewer_feedback: Optional[str] # feedback injected into the revision target

    # -- Monitoring ------------------------------------------
    events: list[dict[str, Any]]   # ordered list of {agent, type, message, timestamp}
    errors: list[str]               # any exceptions that were caught
