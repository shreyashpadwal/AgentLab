"""
WebSocket connection manager + endpoint for real-time agent run updates.

Clients connect to: ws://host/api/v1/ws/agent-runs/{run_id}
Server pushes JSON messages: {type, agent, message, data, timestamp}
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Dict, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


class ConnectionManager:
    """Manages WebSocket connections keyed by run_id."""

    def __init__(self) -> None:
        self._connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, run_id: str, ws: WebSocket) -> None:
        await ws.accept()
        self._connections.setdefault(run_id, set()).add(ws)

    def disconnect(self, run_id: str, ws: WebSocket) -> None:
        bucket = self._connections.get(run_id)
        if bucket:
            bucket.discard(ws)

    async def broadcast(self, run_id: str, message: dict) -> None:
        """Send a JSON message to all clients watching a run."""
        bucket = self._connections.get(run_id, set())
        dead: Set[WebSocket] = set()
        for ws in bucket:
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        for ws in dead:
            bucket.discard(ws)

    async def broadcast_event(
        self,
        run_id: str,
        event_type: str,
        agent: str,
        message: str,
        data: dict | None = None,
    ) -> None:
        await self.broadcast(run_id, {
            "type":      event_type,
            "agent":     agent,
            "message":   message,
            "data":      data or {},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })


# Singleton - imported by other modules to broadcast events
ws_manager = ConnectionManager()


@router.websocket("/ws/agent-runs/{run_id}")
async def agent_run_websocket(websocket: WebSocket, run_id: str) -> None:
    """
    Connect and listen for real-time agent events on a specific run.
    The client can send a ping ('ping') and will receive 'pong'.
    """
    await ws_manager.connect(run_id, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            if raw.strip().lower() == "ping":
                await websocket.send_json({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
    except WebSocketDisconnect:
        ws_manager.disconnect(run_id, websocket)
