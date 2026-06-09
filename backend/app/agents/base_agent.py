"""
BaseAgent - abstract base class for all 6 data-science agents.

Contract:
  - Every agent implements `run(state) -> dict` (pure state transform)
  - __call__ wraps run() with event logging, timing, and error handling
  - Agents NEVER call other agents directly - they only update state
"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any


class BaseAgent(ABC):
    name: str = "base"
    description: str = "Base agent"

    def __init__(self, groq_client: Any = None):
        """
        groq_client: optional Groq API client - passed in by the service layer.
        Agents work without it (using structured mock outputs) and can upgrade
        to real LLM calls when GROQ_API_KEY is configured.
        """
        self.groq_client = groq_client

    # -- Internal helpers ----------------------------------------------------

    def _now(self) -> str:
        return datetime.now(timezone.utc).isoformat()

    def _add_event(
        self,
        state: dict,
        event_type: str,
        message: str,
        extra: dict | None = None,
    ) -> dict:
        """Append an event to state['events'] immutably."""
        event: dict[str, Any] = {
            "agent": self.name,
            "type": event_type,
            "message": message,
            "timestamp": self._now(),
        }
        if extra:
            event.update(extra)
        return {**state, "events": state.get("events", []) + [event]}

    # -- Public interface ----------------------------------------------------

    @abstractmethod
    def run(self, state: dict) -> dict:
        """
        Core agent logic. Must return a NEW state dict (never mutate in-place).
        Read from state, produce output, set current_agent to the next agent.
        """

    def __call__(self, state: dict) -> dict:
        """LangGraph node entrypoint. Wraps run() with observability."""
        t0 = time.perf_counter()
        state = self._add_event(state, "started", f"{self.description} started")

        try:
            result = self.run(state)
            duration_ms = int((time.perf_counter() - t0) * 1000)
            result = self._add_event(
                result,
                "completed",
                f"{self.description} completed in {duration_ms}ms",
                {"duration_ms": duration_ms},
            )
            return result

        except Exception as exc:
            state = self._add_event(
                state, "failed", f"{self.description} failed: {exc}"
            )
            errors = state.get("errors", [])
            return {
                **state,
                "errors": errors + [str(exc)],
                "status": "failed",
                "current_agent": "failed",
            }
