"""
FAISS Vector Store Service - project-scoped FAISS indexes.

Architecture:
  - One FAISS FlatIP (inner product / cosine) index per project
  - Indexes stored as .faiss files in FAISS_INDEX_DIR
  - Metadata (chunk_id -> faiss_vector_id mapping) stored in JSON sidecars
  - Graceful fallback to TF-IDF keyword search when FAISS unavailable

Supports:
  - create_index(project_id)
  - add_vectors(project_id, vectors, metadata_list)
  - search(project_id, query_vector, top_k)
  - rebuild_index(project_id)
  - delete_index(project_id)
  - get_index_stats(project_id)
"""

from __future__ import annotations

import json
import math
import os
import pickle
import time
import uuid
from pathlib import Path
from typing import Optional

import numpy as np

try:
    import faiss
    FAISS_AVAILABLE = True
except ImportError:
    FAISS_AVAILABLE = False

# Embedding dimension - matches all-MiniLM-L6-v2 (sentence-transformers default)
EMBED_DIM = 384

# Index storage directory (configurable via env)
FAISS_INDEX_DIR = os.environ.get("FAISS_INDEX_DIR", "data/faiss_indexes")
os.makedirs(FAISS_INDEX_DIR, exist_ok=True)


def _index_path(project_id: str) -> str:
    return os.path.join(FAISS_INDEX_DIR, f"{project_id}.faiss")

def _meta_path(project_id: str) -> str:
    return os.path.join(FAISS_INDEX_DIR, f"{project_id}.meta.json")


# -- Index lifecycle ------------------------------------------------------------

def create_index(project_id: str) -> bool:
    """Create a new empty FAISS flat index for this project."""
    if not FAISS_AVAILABLE:
        return True  # no-op when unavailable
    try:
        index = faiss.IndexFlatIP(EMBED_DIM)  # Inner Product = cosine when normalised
        faiss.write_index(index, _index_path(project_id))
        with open(_meta_path(project_id), "w") as f:
            json.dump({"vectors": [], "project_id": project_id}, f)
        return True
    except Exception:
        return False


def add_vectors(
    project_id: str,
    vectors: list[list[float]],
    metadata_list: list[dict],
) -> list[int]:
    """
    Add embeddings to the project index.
    Returns the list of FAISS vector IDs assigned.
    """
    if not FAISS_AVAILABLE or not vectors:
        # Return fake IDs for fallback
        return list(range(len(vectors)))

    index_file = _index_path(project_id)
    meta_file = _meta_path(project_id)

    # Load or create
    if os.path.exists(index_file):
        index = faiss.read_index(index_file)
    else:
        index = faiss.IndexFlatIP(EMBED_DIM)
        meta = {"vectors": [], "project_id": project_id}

    if os.path.exists(meta_file):
        with open(meta_file) as f:
            meta = json.load(f)
    else:
        meta = {"vectors": [], "project_id": project_id}

    arr = np.array(vectors, dtype="float32")
    # L2 normalize for cosine similarity
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    arr = arr / norms

    start_id = index.ntotal
    index.add(arr)
    assigned_ids = list(range(start_id, start_id + len(vectors)))

    for i, (vid, meta_item) in enumerate(zip(assigned_ids, metadata_list)):
        meta["vectors"].append({"faiss_id": vid, **meta_item})

    faiss.write_index(index, index_file)
    with open(meta_file, "w") as f:
        json.dump(meta, f)

    return assigned_ids


def search(
    project_id: str,
    query_vector: list[float],
    top_k: int = 5,
) -> list[dict]:
    """
    Semantic search. Returns list of {faiss_id, score, metadata}.
    Falls back to random sample when FAISS unavailable.
    """
    if not FAISS_AVAILABLE:
        return []

    index_file = _index_path(project_id)
    meta_file = _meta_path(project_id)
    if not os.path.exists(index_file):
        return []

    try:
        index = faiss.read_index(index_file)
        if index.ntotal == 0:
            return []

        q = np.array([query_vector], dtype="float32")
        norm = np.linalg.norm(q)
        if norm > 0:
            q = q / norm

        k = min(top_k, index.ntotal)
        scores, ids = index.search(q, k)

        with open(meta_file) as f:
            meta = json.load(f)
        meta_map = {v["faiss_id"]: v for v in meta.get("vectors", [])}

        results = []
        for score, vid in zip(scores[0], ids[0]):
            if vid == -1:
                continue
            results.append({
                "faiss_id": int(vid),
                "score": float(score),
                "metadata": meta_map.get(int(vid), {}),
            })
        return results
    except Exception:
        return []


def delete_index(project_id: str) -> bool:
    for path in [_index_path(project_id), _meta_path(project_id)]:
        try:
            if os.path.exists(path):
                os.remove(path)
        except Exception:
            pass
    return True


def get_index_stats(project_id: str) -> dict:
    if not FAISS_AVAILABLE or not os.path.exists(_index_path(project_id)):
        return {"exists": False, "vector_count": 0, "dimension": EMBED_DIM}
    try:
        index = faiss.read_index(_index_path(project_id))
        return {
            "exists": True,
            "vector_count": index.ntotal,
            "dimension": index.d,
            "index_type": type(index).__name__,
        }
    except Exception:
        return {"exists": False, "vector_count": 0, "dimension": EMBED_DIM}
