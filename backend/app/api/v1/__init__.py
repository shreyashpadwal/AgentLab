"""API v1 router - all sub-routers."""

from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.workspaces import router as workspaces_router
from app.api.v1.projects import router as projects_router
from app.api.v1.stats import router as stats_router
from app.api.v1.datasets import router as datasets_router
from app.api.v1.documents import router as documents_router
from app.api.v1.activity import router as activity_router
from app.api.v1.agent_runs import router as agent_runs_router
from app.api.v1.websocket import router as ws_router
from app.api.v1.ml import router as ml_router
from app.api.v1.rag import router as rag_router
from app.api.v1.memory import router as memory_router
from app.api.v1.evaluation import router as evaluation_router
from app.api.v1.reporting import router as reporting_router
from app.api.v1.artifacts import router as artifacts_router

v1_router = APIRouter()

v1_router.include_router(auth_router,        prefix="/auth",       tags=["Authentication"])
v1_router.include_router(users_router,       prefix="/users",      tags=["Users"])
v1_router.include_router(workspaces_router,  prefix="/workspaces", tags=["Workspaces"])
v1_router.include_router(projects_router,                          tags=["Projects"])
v1_router.include_router(stats_router,       prefix="/stats",      tags=["Stats"])
v1_router.include_router(datasets_router,                          tags=["Datasets"])
v1_router.include_router(documents_router,                         tags=["Documents"])
v1_router.include_router(activity_router,                          tags=["Activity"])
v1_router.include_router(agent_runs_router,                        tags=["Agent Runs"])
v1_router.include_router(artifacts_router,                         tags=["Artifacts"])
v1_router.include_router(ws_router,                                tags=["WebSocket"])
v1_router.include_router(ml_router,                                tags=["ML Engine"])
v1_router.include_router(rag_router,                               tags=["Knowledge Base"])
v1_router.include_router(memory_router,                            tags=["Memory System"])
v1_router.include_router(evaluation_router,                        tags=["Evaluation & QA"])
v1_router.include_router(reporting_router,                         tags=["Reporting & BI"])

