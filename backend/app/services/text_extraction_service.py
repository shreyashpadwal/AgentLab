"""
Text Extraction Service - PDF, DOCX, TXT extraction with page metadata.

Returns:
  - raw_text: full concatenated text
  - pages: [{page_num, text, char_count}]
  - metadata: {title, author, page_count, ...}
"""

from __future__ import annotations

import os
import re
from typing import Optional

try:
    import PyPDF2
    PYPDF2_AVAILABLE = True
except ImportError:
    PYPDF2_AVAILABLE = False

try:
    from docx import Document as DocxDocument
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False


def _clean_text(text: str) -> str:
    """Remove noise while preserving semantic meaning."""
    # Normalize whitespace
    text = re.sub(r'\r\n', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r'[ \t]{2,}', ' ', text)
    # Remove control characters except newlines/tabs
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
    return text.strip()


def extract_pdf(file_path: str) -> dict:
    if not PYPDF2_AVAILABLE:
        return {"success": False, "error": "PyPDF2 is not installed; cannot extract PDF text.", "raw_text": "", "pages": [], "page_count": 0}

    try:
        reader = PyPDF2.PdfReader(file_path)
        pages = []
        full_text_parts = []

        for i, page in enumerate(reader.pages):
            page_text = page.extract_text() or ""
            page_text = _clean_text(page_text)
            pages.append({
                "page_num": i + 1,
                "text": page_text,
                "char_count": len(page_text),
            })
            full_text_parts.append(f"[Page {i+1}]\n{page_text}")

        raw_text = "\n\n".join(full_text_parts)
        meta = reader.metadata or {}

        return {
            "raw_text": raw_text,
            "pages": pages,
            "page_count": len(pages),
            "metadata": {
                "title": str(meta.get("/Title", "")),
                "author": str(meta.get("/Author", "")),
                "file_type": "pdf",
            },
            "success": True,
        }
    except Exception as exc:
        return {"success": False, "error": str(exc), "raw_text": "", "pages": [], "page_count": 0}


def extract_docx(file_path: str) -> dict:
    if not DOCX_AVAILABLE:
        return {"success": False, "error": "python-docx is not installed; cannot extract DOCX text.", "raw_text": "", "pages": [], "page_count": 0}

    try:
        doc = DocxDocument(file_path)
        paragraphs = []
        current_page = 1

        for para in doc.paragraphs:
            text = _clean_text(para.text)
            if not text:
                continue
            paragraphs.append({
                "text": text,
                "style": para.style.name if para.style else "Normal",
            })

        raw_text = "\n\n".join(p["text"] for p in paragraphs)
        # Simulate pages at ~300 words per page
        words = raw_text.split()
        page_count = max(1, len(words) // 300)
        pages = []
        chunk_size = max(1, len(paragraphs) // page_count)
        for i in range(page_count):
            start = i * chunk_size
            end = start + chunk_size
            page_paras = paragraphs[start:end]
            page_text = "\n\n".join(p["text"] for p in page_paras)
            pages.append({"page_num": i + 1, "text": page_text, "char_count": len(page_text)})

        return {
            "raw_text": raw_text,
            "pages": pages,
            "page_count": page_count,
            "metadata": {"title": os.path.basename(file_path), "file_type": "docx"},
            "success": True,
        }
    except Exception as exc:
        return {"success": False, "error": str(exc), "raw_text": "", "pages": [], "page_count": 0}


def extract_txt(file_path: str) -> dict:
    try:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            raw_text = _clean_text(f.read())
        words = raw_text.split()
        page_count = max(1, len(words) // 300)
        chars_per_page = len(raw_text) // page_count
        pages = []
        for i in range(page_count):
            page_text = raw_text[i * chars_per_page:(i + 1) * chars_per_page]
            pages.append({"page_num": i + 1, "text": page_text, "char_count": len(page_text)})
        return {
            "raw_text": raw_text,
            "pages": pages,
            "page_count": page_count,
            "metadata": {"title": os.path.basename(file_path), "file_type": "txt"},
            "success": True,
        }
    except Exception as exc:
        return {"success": False, "error": str(exc), "raw_text": "", "pages": [], "page_count": 0}


def extract_document(file_path: str) -> dict:
    """Dispatch to correct extractor based on file extension."""
    if not os.path.exists(file_path):
        return {"success": False, "error": f"Document file not found: {file_path}", "raw_text": "", "pages": [], "page_count": 0}

    ext = os.path.splitext(file_path)[-1].lower().lstrip(".")
    if ext == "pdf":
        return extract_pdf(file_path)
    elif ext in ("docx", "doc"):
        return extract_docx(file_path)
    elif ext == "txt":
        return extract_txt(file_path)
    else:
        # Try plain text fallback
        return extract_txt(file_path)


