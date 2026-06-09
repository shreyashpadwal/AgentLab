"""
AgentLab — Multi-Agent ML Automation Platform
LangGraph Workflow - 7-agent pipeline:
  planner -> analyst -> [researcher] -> ml_engineer -> code_executor -> reviewer -> report_writer

researcher is skipped when no documents exist (analyst routes directly to ml_engineer).
code_executor runs real sklearn training and saves artifacts.
"""
from __future__ import annotations
from typing import Literal

try:
    from langgraph.graph import StateGraph, END
    LANGGRAPH_AVAILABLE = True
except ImportError:
    LANGGRAPH_AVAILABLE = False
    StateGraph = None
    END = "__end__"

from app.agents.state import AgentState
from app.agents.planner_agent       import PlannerAgent
from app.agents.analyst_agent       import AnalystAgent
from app.agents.ml_engineer_agent   import MLEngineerAgent
from app.agents.researcher_agent    import ResearcherAgent
from app.agents.code_executor_agent import CodeExecutorAgent
from app.agents.reviewer_agent      import ReviewerAgent
from app.agents.report_agent        import ReportAgent

# -- Instantiate agents --------------------------------------------------------
planner       = PlannerAgent()
analyst       = AnalystAgent()
ml_engineer   = MLEngineerAgent()
researcher    = ResearcherAgent()
code_executor = CodeExecutorAgent()
reviewer      = ReviewerAgent()
report_writer = ReportAgent()


# -- Routing -------------------------------------------------------------------

def _route_after_reviewer(state: AgentState) -> str:
    status = state.get("status", "running")
    if status in ("awaiting_approval", "completed", "failed"):
        return END
    return END


def _route_after_analyst(state: AgentState) -> str:
    """Route to researcher if docs present, else to ml_engineer."""
    current = state.get("current_agent", "ml_engineer")
    if current == "researcher":
        return "researcher"
    if current == "failed":
        return END
    return "ml_engineer"


def _route_after_code_executor(state: AgentState) -> str:
    current = state.get("current_agent", "reviewer")
    if current == "failed":
        return END
    return "reviewer"


# -- Build graph ---------------------------------------------------------------

def build_workflow():
    if not LANGGRAPH_AVAILABLE:
        return _SequentialWorkflow()

    graph = StateGraph(AgentState)

    graph.add_node("planner",       planner)
    graph.add_node("analyst",       analyst)
    graph.add_node("researcher",    researcher)
    graph.add_node("ml_engineer",   ml_engineer)
    graph.add_node("code_executor", code_executor)
    graph.add_node("reviewer",      reviewer)
    graph.add_node("report_writer", report_writer)

    graph.set_entry_point("planner")

    graph.add_edge("planner", "analyst")

    graph.add_conditional_edges("analyst", _route_after_analyst, {
        "researcher": "researcher",
        "ml_engineer": "ml_engineer",
        END: END,
    })

    graph.add_edge("researcher",   "ml_engineer")
    graph.add_edge("ml_engineer",  "code_executor")

    graph.add_conditional_edges("code_executor", _route_after_code_executor, {
        "reviewer": "reviewer",
        END: END,
    })

    graph.add_conditional_edges("reviewer", _route_after_reviewer, {END: END})
    graph.add_edge("report_writer", END)

    return graph.compile()


# -- Sequential fallback (no LangGraph) ---------------------------------------

class _SequentialWorkflow:
    """Runs agents in order, respecting current_agent routing."""

    _agent_map = {
        "planner":       planner,
        "analyst":       analyst,
        "researcher":    researcher,
        "ml_engineer":   ml_engineer,
        "code_executor": code_executor,
        "reviewer":      reviewer,
        "report_writer": report_writer,
    }

    def invoke(self, state: AgentState) -> AgentState:
        current = state.copy()
        visited: dict[str, int] = {}

        for _ in range(30):
            agent_name = current.get("current_agent", "planner")

            if agent_name in ("completed", "awaiting_approval", "awaiting_human_approval",
                               "failed", "__end__", END):
                break

            agent = self._agent_map.get(agent_name)
            if not agent:
                print(f"[Workflow] Unknown agent: {agent_name} - stopping")
                break

            visited[agent_name] = visited.get(agent_name, 0) + 1
            if visited[agent_name] > 2:
                print(f"[Workflow] Agent {agent_name} visited {visited[agent_name]} times - stopping")
                break

            current = agent(current)

            status = current.get("status", "running")
            if status in ("awaiting_approval", "completed", "failed"):
                break

        return current


# -- Module-level workflow instance --------------------------------------------
workflow = build_workflow()


def create_initial_state(
    run_id: str,
    project_id: str,
    user_id: str,
    objective: str,
    dataset_info: dict,
    document_info: dict,
    project_info: dict,
) -> AgentState:
    return {
        "run_id":        run_id,
        "project_id":    project_id,
        "user_id":       user_id,
        "objective":     objective,
        "dataset_info":  dataset_info,
        "document_info": document_info,
        "project_info":  project_info,
        "planner_output":  None,
        "analyst_output":  None,
        "ml_output":       None,
        "executor_output": None,
        "research_output": None,
        "reviewer_output": None,
        "report_output":   None,
        "current_agent":   "planner",
        "retry_count":     0,
        "max_retries":     2,
        "status":          "running",
        "revision_target": None,
        "reviewer_feedback": None,
        "events":  [],
        "errors":  [],
    }
