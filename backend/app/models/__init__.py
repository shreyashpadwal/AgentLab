"""Import all models so Alembic and other tools can discover them."""

from app.models.base import Base, TimestampMixin
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.models.project import Project
from app.models.dataset import Dataset
from app.models.document import Document
from app.models.activity import ProjectActivity
from app.models.agent_run import AgentRun, AgentStep
from app.models.ml_models import DatasetAnalysis, ModelRun, ModelArtifact
from app.models.rag_models import KnowledgeDocument, KnowledgeChunk, ResearchQuery, ResearchResult
from app.models.memory_models import Memory, MemoryReference, MemorySummary
from app.models.evaluation_models import (
    Evaluation, EvaluationMetric, ReviewerFeedback, ApprovalDecision, QualityHistory
)
from app.models.report_models import (
    Report, ReportVersion, BusinessInsight, Recommendation, RiskAssessment
)

__all__ = [
    "Base", "TimestampMixin",
    "User", "Workspace", "WorkspaceMember",
    "Project", "Dataset", "Document", "ProjectActivity",
    "AgentRun", "AgentStep",
    "DatasetAnalysis", "ModelRun", "ModelArtifact",
    "KnowledgeDocument", "KnowledgeChunk", "ResearchQuery", "ResearchResult",
    "Memory", "MemoryReference", "MemorySummary",
    "Evaluation", "EvaluationMetric", "ReviewerFeedback", "ApprovalDecision", "QualityHistory",
    "Report", "ReportVersion", "BusinessInsight", "Recommendation", "RiskAssessment",
]
