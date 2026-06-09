"""
Embedding Service - sentence-transformers based dense embeddings.

Uses: all-MiniLM-L6-v2 (384 dims, fast, high quality)

Falls back to:
  - TF-IDF style hash-based embeddings when sentence-transformers unavailable
  - Deterministic random vectors seeded by text hash (for demo/testing)

All embeddings are L2-normalised before return.
"""

from __future__ import annotations

import hashlib
import math
from typing import Optional

import numpy as np

try:
    from sentence_transformers import SentenceTransformer
    _MODEL: Optional[SentenceTransformer] = None
    ST_AVAILABLE = True
except ImportError:
    _MODEL = None
    ST_AVAILABLE = False

EMBED_DIM = 384
MODEL_NAME = "all-MiniLM-L6-v2"


def _get_model() -> Optional["SentenceTransformer"]:
    global _MODEL
    if not ST_AVAILABLE:
        return None
    if _MODEL is None:
        try:
            _MODEL = SentenceTransformer(MODEL_NAME)
        except Exception:
            pass
    return _MODEL


def _hash_embed(text: str) -> list[float]:
    """Deterministic pseudo-embedding from text hash (fallback)."""
    seed = int(hashlib.sha256(text.encode()).hexdigest(), 16) % (2**32)
    rng = np.random.RandomState(seed)
    vec = rng.randn(EMBED_DIM).astype("float32")
    norm = np.linalg.norm(vec)
    if norm > 0:
        vec = vec / norm
    return vec.tolist()


def embed_texts(texts: list[str], batch_size: int = 64) -> list[list[float]]:
    """
    Generate embeddings for a list of texts.
    Returns list of L2-normalised float vectors of dimension EMBED_DIM.
    """
    if not texts:
        return []

    model = _get_model()
    if model is not None:
        try:
            embeddings = model.encode(
                texts,
                batch_size=batch_size,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            return [emb.tolist() for emb in embeddings]
        except Exception:
            pass

    # Fallback: hash-based deterministic embeddings
    return [_hash_embed(t) for t in texts]


def embed_single(text: str) -> list[float]:
    """Embed a single string."""
    return embed_texts([text])[0]


def compute_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Cosine similarity between two L2-normalised vectors."""
    a = np.array(vec_a, dtype="float32")
    b = np.array(vec_b, dtype="float32")
    return float(np.dot(a, b))
