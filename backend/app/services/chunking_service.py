"""
Chunking Service - splits extracted document text into overlapping chunks.

Supports:
  - Fixed-size character chunking with overlap
  - Sentence-boundary-aware splitting (preferred when nltk available)
  - Page-aware chunking (preserves page_number metadata)
"""

from __future__ import annotations

import re
from typing import Optional


def _split_sentences(text: str) -> list[str]:
    """Simple regex sentence splitter."""
    sentences = re.split(r'(?<=[.!?])\s+', text.strip())
    return [s.strip() for s in sentences if s.strip()]


def chunk_text(
    text: str,
    chunk_size: int = 512,
    chunk_overlap: int = 50,
    pages: Optional[list[dict]] = None,
) -> list[dict]:
    """
    Split text into overlapping chunks.

    Returns list of:
      {
        chunk_index: int,
        text: str,
        char_start: int,
        char_end: int,
        page_number: int | None,
        token_count: int,  # approx (chars / 4)
      }
    """
    if not text or not text.strip():
        return []

    chunks = []
    start = 0
    chunk_index = 0

    # Build page boundary map: char_offset -> page_num
    page_map: list[tuple[int, int]] = []  # (char_end, page_num)
    if pages:
        pos = 0
        for page in pages:
            pos += len(page.get("text", ""))
            page_map.append((pos, page.get("page_num", 1)))

    def _get_page(char_pos: int) -> Optional[int]:
        for boundary, pg in page_map:
            if char_pos <= boundary:
                return pg
        return page_map[-1][1] if page_map else None

    while start < len(text):
        end = min(start + chunk_size, len(text))

        # Extend to nearest sentence boundary (don't cut mid-word)
        if end < len(text):
            # Try to end at a sentence boundary within ±50 chars
            search_window = text[max(0, end - 50): min(len(text), end + 50)]
            m = re.search(r'[.!?]\s', search_window)
            if m:
                end = max(0, end - 50) + m.end()

        chunk_text_str = text[start:end].strip()
        if chunk_text_str:
            chunks.append({
                "chunk_index": chunk_index,
                "text": chunk_text_str,
                "char_start": start,
                "char_end": end,
                "page_number": _get_page(start),
                "token_count": max(1, len(chunk_text_str) // 4),
            })
            chunk_index += 1

        # Advance with overlap
        start = end - chunk_overlap if end - chunk_overlap > start else end

    return chunks


def chunk_by_pages(
    pages: list[dict],
    chunk_size: int = 512,
    chunk_overlap: int = 50,
) -> list[dict]:
    """
    Chunk each page independently to preserve page metadata.
    """
    all_chunks: list[dict] = []
    global_index = 0

    for page in pages:
        page_text = page.get("text", "")
        page_num = page.get("page_num", 1)
        if not page_text.strip():
            continue

        page_chunks = chunk_text(page_text, chunk_size, chunk_overlap)
        for c in page_chunks:
            c["chunk_index"] = global_index
            c["page_number"] = page_num
            all_chunks.append(c)
            global_index += 1

    return all_chunks
