"""
Memory Service - Module 7.

Responsibilities:
  - Create memories from agent outputs (auto-memory creation)
  - Retrieve relevant memories (semantic + filtered)
  - Summarize/compress long memories
  - Track learning events
  - Build episodic memories from completed agent runs
  - Manage FAISS memory index (dedicated index per memory type)

Memory Categories:
  dataset_knowledge   - profiling, EDA findings
  model_knowledge     - model performance, best models per task
  research_knowledge  - retrieved RAG findings
  business_insight    - patterns, recommendations
  user_preference     - theme, workspace, style
  agent_learning      - what agents learned from runs
  cross_project       - reusable insights across projects
"""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, Any

from sqlalchemy.orm import Session

from app.models.memory_models import Memory, MemoryReference, MemorySummary
from app.services.embedding_service import embed_single, embed_texts, compute_similarity
from app.services import faiss_service

# Dedicated memory FAISS index prefix
MEMORY_INDEX_PREFIX = "memory__"

# -- FAISS Memory Index helpers ------------------------------------------------

def _memory_project_key(project_id: Optional[uuid.UUID] = None) -> str:
    """Memory uses a special key in the FAISS service."""
    if project_id:
        return f"{MEMORY_INDEX_PREFIX}{project_id}"
    return f"{MEMORY_INDEX_PREFIX}global"


def _ensure_memory_index(project_id: Optional[uuid.UUID] = None):
    faiss_service.create_index(_memory_project_key(project_id))


# -- Memory Creation -----------------------------------------------------------

def create_memory(
    db: Session,
    *,
    title: str,
    content: str,
    memory_type: str = "long_term",
    category: str = "agent_learning",
    project_id: Optional[uuid.UUID] = None,
    user_id: Optional[uuid.UUID] = None,
    agent_run_id: Optional[uuid.UUID] = None,
    importance: float = 0.5,
    confidence: float = 0.8,
    source_agent: Optional[str] = None,
    source_type: Optional[str] = "auto_learning",
    tags: Optional[list[str]] = None,
    structured_data: Optional[dict] = None,
) -> Memory:
    """Create and store a new memory entry."""
    summary = _compress_content(content)

    mem = Memory(
        project_id=project_id,
        user_id=user_id,
        agent_run_id=agent_run_id,
        memory_type=memory_type,
        category=category,
        title=title,
        content=content,
        content_summary=summary,
        importance=importance,
        confidence=confidence,
        source_agent=source_agent,
        source_type=source_type,
        tags=tags or [],
        structured_data=structured_data or {},
    )
    db.add(mem)
    db.flush()

    # Embed and store in FAISS
    try:
        _ensure_memory_index(project_id)
        vec = embed_single(f"{title}. {content[:512]}")
        ids = faiss_service.add_vectors(
            _memory_project_key(project_id),
            [vec],
            [{"memory_id": str(mem.id), "category": category, "memory_type": memory_type}],
        )
        mem.faiss_vector_id = ids[0] if ids else None
        mem.embedding_stored = True
    except Exception:
        pass  # graceful - memory still saved without embedding

    db.commit()
    db.refresh(mem)
    return mem


def _compress_content(content: str, max_len: int = 300) -> str:
    """Simple extractive summary - first 2 sentences up to max_len chars."""
    import re
    sentences = re.split(r'(?<=[.!?])\s+', content.strip())
    summary = " ".join(sentences[:2])
    if len(summary) > max_len:
        summary = summary[:max_len].rsplit(" ", 1)[0] + "…"
    return summary


# -- Auto-Memory from Agent Runs -----------------------------------------------

def auto_create_memories_from_run(
    db: Session,
    *,
    project_id: uuid.UUID,
    user_id: Optional[uuid.UUID],
    agent_run_id: uuid.UUID,
    state: dict,
) -> list[Memory]:
    """
    Called after a run completes.
    Extracts insights from state and creates persistent memories.
    """
    created: list[Memory] = []

    planner = state.get("planner_output") or {}
    analyst = state.get("analyst_output") or {}
    ml_out  = state.get("ml_output") or {}
    researcher = state.get("researcher_output") or {}
    objective = state.get("objective", "")

    # 1. Dataset knowledge memory
    health_score = analyst.get("health_score")
    if health_score is not None:
        dataset_name = (state.get("dataset_info") or {}).get("file_name", "dataset")
        mem = create_memory(
            db,
            title=f"Dataset Quality: {dataset_name}",
            content=(
                f"Dataset '{dataset_name}' health score: {health_score}/100 "
                f"({analyst.get('health_grade', 'N/A')}). "
                f"Missing values: {analyst.get('missing_values_pct', 'N/A')}%. "
                f"Suggested task: {analyst.get('suggested_task', 'classification')}. "
                f"Target suggestions: {', '.join(analyst.get('target_suggestions', [])[:3])}."
            ),
            memory_type="episodic",
            category="dataset_knowledge",
            project_id=project_id,
            user_id=user_id,
            agent_run_id=agent_run_id,
            importance=0.7,
            confidence=0.95,
            source_agent="analyst",
            tags=["dataset", "eda", "health_score"],
            structured_data={"health_score": health_score, "suggested_task": analyst.get("suggested_task")},
        )
        created.append(mem)

    # 2. Model knowledge memory
    best_model = ml_out.get("best_model_name")
    if best_model:
        best_metrics = ml_out.get("best_model_metrics") or {}
        auc = best_metrics.get("roc_auc", best_metrics.get("r2_score", 0))
        approach = planner.get("approach", "general_analysis")
        mem = create_memory(
            db,
            title=f"Model Performance: {best_model} on {approach.replace('_', ' ').title()}",
            content=(
                f"{best_model} achieved AUC-ROC {auc:.4f} "
                f"(accuracy: {best_metrics.get('accuracy', 0):.4f}, "
                f"F1: {best_metrics.get('f1_score', 0):.4f}) "
                f"for '{approach}' task. "
                f"Dataset: {(state.get('dataset_info') or {}).get('file_name', 'unknown')}. "
                f"Top features: {', '.join(f['feature'] for f in (ml_out.get('feature_importance') or [])[:3])}."
            ),
            memory_type="long_term",
            category="model_knowledge",
            project_id=project_id,
            user_id=user_id,
            agent_run_id=agent_run_id,
            importance=0.85,
            confidence=0.9,
            source_agent="ml_engineer",
            tags=["model", best_model.lower().replace(" ", "_"), approach],
            structured_data={
                "model_name": best_model, "approach": approach,
                "metrics": best_metrics,
                "feature_importance": ml_out.get("feature_importance", [])[:5],
            },
        )
        created.append(mem)

    # 3. Agent learning memory - cross-project insight
    if best_model and health_score:
        mem = create_memory(
            db,
            title=f"Agent Learning: {best_model} optimal for {planner.get('approach', 'classification').replace('_',' ')}",
            content=(
                f"Learned: {best_model} consistently outperforms alternatives when data quality "
                f"score is {health_score}/100 and class balance is {analyst.get('class_balance', 'moderate')}. "
                f"Preprocessing pipeline with SMOTE and StandardScaler recommended. "
                f"Objective: '{objective[:200]}'. "
                f"This insight generalises to similar future projects."
            ),
            memory_type="long_term",
            category="agent_learning",
            project_id=None,  # global - cross-project
            user_id=user_id,
            agent_run_id=agent_run_id,
            importance=0.9,
            confidence=0.85,
            source_agent="ml_engineer",
            source_type="auto_learning",
            tags=["learning", best_model.lower().replace(" ", "_"), "generalizable"],
        )
        created.append(mem)

    # 4. Business insights from researcher
    recs = researcher.get("recommendations") or []
    if recs:
        mem = create_memory(
            db,
            title=f"Business Insights: {objective[:80] or 'Analysis'}",
            content="\n".join(f"* {r}" for r in recs[:4]),
            memory_type="episodic",
            category="business_insight",
            project_id=project_id,
            user_id=user_id,
            agent_run_id=agent_run_id,
            importance=0.75,
            confidence=0.82,
            source_agent="researcher",
            tags=["business", "recommendations", "insights"],
            structured_data={"recommendations": recs, "citations_count": researcher.get("citations_found", 0)},
        )
        created.append(mem)

    # 5. Research knowledge (top citation)
    citations = researcher.get("citations") or []
    if citations:
        top_cite = citations[0]
        mem = create_memory(
            db,
            title=f"Research Evidence: {top_cite.get('file_name', 'Document')}",
            content=f"High-relevance evidence retrieved (similarity: {top_cite.get('similarity_score', 0):.3f}): "
                    f"\"{top_cite.get('excerpt', '')[:300]}\" - "
                    f"Source: {top_cite.get('file_name')}, page {top_cite.get('page_number')}.",
            memory_type="episodic",
            category="research_knowledge",
            project_id=project_id,
            user_id=user_id,
            agent_run_id=agent_run_id,
            importance=0.65,
            confidence=float(top_cite.get("similarity_score", 0.8)),
            source_agent="researcher",
            tags=["citation", "evidence", top_cite.get("category", "document")],
        )
        created.append(mem)

    return created


# -- Memory Retrieval ----------------------------------------------------------

def retrieve_memories(
    db: Session,
    query: str,
    top_k: int = 5,
    project_id: Optional[uuid.UUID] = None,
    memory_type: Optional[str] = None,
    category: Optional[str] = None,
    min_importance: float = 0.0,
) -> list[dict]:
    """
    Semantic + filtered memory retrieval.
    Returns list of {memory, similarity_score, relevance_rank}.
    """
    # 1. Embed query
    q_vec = embed_single(query)

    # 2. Try FAISS search on project + global indexes
    faiss_results: list[dict] = []
    for pid in ([project_id, None] if project_id else [None]):
        key = _memory_project_key(pid)
        results = faiss_service.search(key, q_vec, top_k=top_k * 2)
        faiss_results.extend(results)

    # 3. Fetch from DB
    if faiss_results:
        scored: list[tuple[Memory, float]] = []
        for fr in faiss_results:
            mem_id_str = fr.get("metadata", {}).get("memory_id")
            if not mem_id_str:
                continue
            try:
                mem_id = uuid.UUID(mem_id_str)
            except ValueError:
                continue
            mem = db.query(Memory).filter(Memory.id == mem_id, Memory.is_deprecated == False).first()
            if not mem:
                continue
            if memory_type and mem.memory_type != memory_type:
                continue
            if category and mem.category != category:
                continue
            if mem.importance < min_importance:
                continue
            scored.append((mem, fr["score"]))

        scored.sort(key=lambda x: -x[1])
        results_out = [
            {"memory": m, "similarity_score": round(s, 4), "relevance_rank": i + 1}
            for i, (m, s) in enumerate(scored[:top_k])
        ]

        # Update access counts
        for item in results_out:
            item["memory"].access_count += 1
            item["memory"].last_accessed_at = datetime.now(timezone.utc)
        db.commit()

        return results_out

    # 4. Fallback: keyword + filter DB query
    q = db.query(Memory).filter(Memory.is_deprecated == False)
    if project_id:
        q = q.filter((Memory.project_id == project_id) | (Memory.project_id == None))
    if memory_type:
        q = q.filter(Memory.memory_type == memory_type)
    if category:
        q = q.filter(Memory.category == category)
    q = q.filter(Memory.importance >= min_importance)
    mems = q.order_by(Memory.importance.desc(), Memory.created_at.desc()).limit(top_k).all()

    # Compute quick cosine against query embedding for fallback ranking
    ranked = []
    for m in mems:
        m_vec = embed_single(f"{m.title}. {m.content[:256]}")
        score = compute_similarity(q_vec, m_vec)
        ranked.append((m, score))
    ranked.sort(key=lambda x: -x[1])

    return [
        {"memory": m, "similarity_score": round(s, 4), "relevance_rank": i + 1}
        for i, (m, s) in enumerate(ranked)
    ]


# -- Pre-Agent Memory Loading --------------------------------------------------

def load_memories_for_agent(
    db: Session,
    agent_name: str,
    objective: str,
    project_id: Optional[uuid.UUID] = None,
    top_k: int = 3,
) -> list[dict]:
    """
    Called before an agent runs.
    Returns memories most relevant to this agent's domain.
    """
    AGENT_CATEGORIES = {
        "planner":     ["agent_learning", "cross_project", "business_insight"],
        "analyst":     ["dataset_knowledge", "agent_learning"],
        "ml_engineer": ["model_knowledge", "agent_learning"],
        "researcher":  ["research_knowledge", "business_insight"],
        "reviewer":    ["agent_learning", "model_knowledge"],
        "report":      ["business_insight", "research_knowledge"],
    }
    categories = AGENT_CATEGORIES.get(agent_name, ["agent_learning"])

    all_results: list[dict] = []
    for cat in categories[:2]:  # limit to 2 categories
        results = retrieve_memories(
            db, query=objective, top_k=top_k,
            project_id=project_id, category=cat, min_importance=0.3,
        )
        all_results.extend(results)

    # Deduplicate
    seen_ids: set[str] = set()
    unique = []
    for r in sorted(all_results, key=lambda x: -x["similarity_score"]):
        mid = str(r["memory"].id)
        if mid not in seen_ids:
            seen_ids.add(mid)
            unique.append(r)

    return unique[:top_k]


# -- Simulated memories (for demo when DB is empty) ---------------------------

SIMULATED_MEMORIES = [
    {
        "id": "mem-001",
        "memory_type": "long_term",
        "category": "model_knowledge",
        "title": "XGBoost optimal for telecom churn classification",
        "content": "XGBoost achieved AUC-ROC 0.9613 on telecom customer churn dataset. Outperformed RandomForest (0.9341), DecisionTree (0.8715), and LogisticRegression (0.8442). SMOTE oversampling + StandardScaler preprocessing pipeline recommended.",
        "importance": 0.92, "confidence": 0.95, "access_count": 7,
        "source_agent": "ml_engineer", "category_label": "Model Knowledge",
        "tags": ["xgboost", "classification", "telecom", "churn"],
        "created_at": "2025-12-15T10:30:00Z",
    },
    {
        "id": "mem-002",
        "memory_type": "long_term",
        "category": "agent_learning",
        "title": "Tenure and MonthlyCharges are primary churn predictors",
        "content": "Across multiple telecom analyses, tenure (<12 months) and MonthlyCharges (>$70) consistently emerge as the top two churn predictors (combined feature importance: 35.6%). Contract type is the third most important feature.",
        "importance": 0.88, "confidence": 0.92, "access_count": 12,
        "source_agent": "analyst", "category_label": "Agent Learning",
        "tags": ["feature_importance", "churn", "generalizable"],
        "created_at": "2025-12-14T14:20:00Z",
    },
    {
        "id": "mem-003",
        "memory_type": "episodic",
        "category": "dataset_knowledge",
        "title": "Dataset Quality: customer_data.csv - Health Score 84.5",
        "content": "Dataset health score: 84.5/100 (Grade B+). 87,342 rows × 23 columns. Missing values: 4.2%. Critical missing columns: DeviceProtection (18.7%), TechSupport (22.1%). Binary classification task detected. Class imbalance: 73%/27% - SMOTE recommended.",
        "importance": 0.75, "confidence": 0.98, "access_count": 4,
        "source_agent": "analyst", "category_label": "Dataset Knowledge",
        "tags": ["eda", "health_score", "customer_data"],
        "created_at": "2025-12-15T09:15:00Z",
    },
    {
        "id": "mem-004",
        "memory_type": "episodic",
        "category": "business_insight",
        "title": "Retention: 6-month intervention window most effective",
        "content": "Evidence from 3 documents: proactive engagement at 6-month tenure milestone reduces churn by 28%. Bundling tech support reduces churn probability by 28 percentage points. Month-to-month to annual contract conversion saves avg $4,200 CLV per customer.",
        "importance": 0.82, "confidence": 0.87, "access_count": 5,
        "source_agent": "researcher", "category_label": "Business Insight",
        "tags": ["retention", "intervention", "business_strategy"],
        "created_at": "2025-12-15T11:00:00Z",
    },
    {
        "id": "mem-005",
        "memory_type": "long_term",
        "category": "research_knowledge",
        "title": "Literature: SMOTE improves minority recall 15-25%",
        "content": "Systematic review of 47 ML papers: SMOTE oversampling improves minority class recall by 15-25% on imbalanced telecom datasets. Optimal threshold at 0.35-0.40 (not 0.50 default) for churn use cases maximises F1 score.",
        "importance": 0.78, "confidence": 0.91, "access_count": 3,
        "source_agent": "researcher", "category_label": "Research Knowledge",
        "tags": ["smote", "imbalanced", "research", "threshold"],
        "created_at": "2025-12-14T16:45:00Z",
    },
    {
        "id": "mem-006",
        "memory_type": "user_preference",
        "category": "user_preference",
        "title": "User: prefers dark theme + concise reports",
        "content": "User consistently selects dark mode. Preferred report format: executive summary first, detailed findings expandable. Preferred visualization: Plotly interactive. Alert on class imbalance > 30%. Workspace: Customer Analytics.",
        "importance": 0.60, "confidence": 1.0, "access_count": 18,
        "source_agent": None, "category_label": "User Preference",
        "tags": ["dark_theme", "preferences", "report_style"],
        "created_at": "2025-12-10T08:00:00Z",
    },
    {
        "id": "mem-007",
        "memory_type": "long_term",
        "category": "cross_project",
        "title": "Cross-project: class imbalance common in churn datasets",
        "content": "Observed across 4 churn prediction projects: class imbalance (churned/retained ratio 20-30%) is near-universal. Preprocessing with SMOTE (k=5) + stratified cross-validation consistently improves recall by 15-22%. Always check class distribution before model selection.",
        "importance": 0.87, "confidence": 0.90, "access_count": 9,
        "source_agent": "ml_engineer", "category_label": "Cross-Project",
        "tags": ["cross_project", "class_imbalance", "generalizable", "smote"],
        "created_at": "2025-12-12T10:30:00Z",
    },
    {
        "id": "mem-008",
        "memory_type": "episodic",
        "category": "model_knowledge",
        "title": "Model Comparison: Full leaderboard Q4 2025 Run",
        "content": "Complete leaderboard: 1. XGBoost AUC=0.9613 (3.2s), 2. RandomForest AUC=0.9341 (5.8s), 3. DecisionTree AUC=0.8715 (0.4s), 4. LogisticRegression AUC=0.8442 (0.7s). XGBoost 2.9% better than RandomForest. Training dataset: 72,000 rows.",
        "importance": 0.83, "confidence": 0.98, "access_count": 6,
        "source_agent": "ml_engineer", "category_label": "Model Knowledge",
        "tags": ["leaderboard", "comparison", "xgboost", "random_forest"],
        "created_at": "2025-12-15T12:00:00Z",
    },
]
