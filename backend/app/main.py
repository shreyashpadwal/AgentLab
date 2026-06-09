"""FastAPI application entry point."""

# Force UTF-8 stdout/stderr on Windows to prevent UnicodeEncodeError from print() calls
import sys, io
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import v1_router
from app.config import settings
from app.core.exceptions import register_exception_handlers


app = FastAPI(
    title="AgentLab",
    description="Backend API for AgentLab — Multi-Agent ML Automation Platform.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    redirect_slashes=False,   # Prevent 307 redirects for missing trailing slashes
)

# -- CORS --------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -- Exception handlers -----------------------------------
register_exception_handlers(app)

# -- Routers ----------------------------------------------
app.include_router(v1_router, prefix="/api/v1")


# -- Health check -----------------------------------------
@app.get("/health", tags=["Health"])
def health_check():
    """Simple health-check endpoint."""
    return {"status": "healthy", "version": "1.0.0"}
