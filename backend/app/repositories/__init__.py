# Repositories package - exports singleton instances for convenient import
from app.repositories.project_repo import project_repo
from app.repositories.workspace_repo import workspace_repo

__all__ = ["project_repo", "workspace_repo"]
