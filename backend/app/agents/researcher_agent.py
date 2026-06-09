"""
Research Agent - processes uploaded PDFs, chunks text, retrieves relevant findings.
Executes ONLY when documents are present.
Strictly NO model training, code execution, or data analysis.
"""
from __future__ import annotations
import os
import re
from app.agents.base_agent import BaseAgent


def _extract_text_from_pdf(file_path: str) -> str:
    """Extract text from PDF using PyMuPDF (fitz) or pdfplumber fallback."""
    text = ""
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(file_path)
        for page in doc:
            text += page.get_text()
        doc.close()
        return text
    except ImportError:
        pass
    try:
        import pdfplumber
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                t = page.extract_text()
                if t:
                    text += t + "\n"
        return text
    except ImportError:
        pass
    return ""


def _chunk_text(text: str, chunk_size: int = 400, overlap: int = 80) -> list[str]:
    """Split text into overlapping word-based chunks."""
    words = text.split()
    chunks = []
    i = 0
    while i < len(words):
        chunk = " ".join(words[i:i + chunk_size])
        if len(chunk.strip()) > 30:
            chunks.append(chunk)
        i += chunk_size - overlap
    return chunks


def _score_chunk(chunk: str, query: str) -> float:
    """Simple keyword-overlap relevance score."""
    query_words = set(re.sub(r"[^a-zA-Z0-9 ]", " ", query.lower()).split())
    chunk_words = set(re.sub(r"[^a-zA-Z0-9 ]", " ", chunk.lower()).split())
    if not query_words:
        return 0.0
    overlap = len(query_words & chunk_words)
    return overlap / len(query_words)


class ResearcherAgent(BaseAgent):
    name = "researcher"
    description = "Research Agent"

    def run(self, state: dict) -> dict:
        document_info = state.get("document_info") or {}
        objective     = state.get("objective", "")
        analyst_output = state.get("analyst_output") or {}
        project_id = str(state.get("project_id") or "")

        documents = [
            doc for doc in document_info.get("documents", [])
            if not doc.get("project_id") or str(doc.get("project_id")) == project_id
        ]
        n_docs = len(documents)

        print(f"[ResearchAgent] Processing {n_docs} documents")

        # -- Skip gracefully if no documents -----------------------------------
        if n_docs == 0:
            return {
                **state,
                "research_output": {
                    "status": "skipped",
                    "reason": "No documents uploaded",
                    "findings": [],
                    "summary_text": "No documents to process.",
                },
                "current_agent": "ml_engineer",
            }

        all_findings = []
        doc_summaries = []
        total_chunks = 0
        total_retrieved = 0

        for doc in documents[:5]:  # process up to 5 docs
            doc_name = doc.get("name", "unknown.pdf")
            file_path = doc.get("file_path", "")

            # Resolve absolute path
            try:
                from app.services.storage_service import get_abs_path
                abs_path = str(get_abs_path(file_path))
            except Exception:
                abs_path = file_path

            print(f"[ResearchAgent] Processing: {doc_name} -> {abs_path}")

            if not os.path.exists(abs_path):
                print(f"[ResearchAgent] File not found: {abs_path}")
                doc_summaries.append({
                    "document": doc_name, "status": "not_found",
                    "chunks_generated": 0, "chunks_retrieved": 0, "findings": [],
                })
                continue

            # Extract text
            raw_text = _extract_text_from_pdf(abs_path)
            if not raw_text.strip():
                # Fallback: try reading as plain text
                try:
                    with open(abs_path, "r", encoding="utf-8", errors="ignore") as f:
                        raw_text = f.read()
                except Exception:
                    pass

            char_count = len(raw_text)
            print(f"[ResearchAgent] Extracted {char_count:,} chars from {doc_name}")

            if char_count < 50:
                doc_summaries.append({
                    "document": doc_name, "status": "empty",
                    "chunks_generated": 0, "chunks_retrieved": 0, "findings": [],
                })
                continue

            # Chunk
            chunks = _chunk_text(raw_text, chunk_size=300, overlap=60)
            total_chunks += len(chunks)
            print(f"[ResearchAgent] {len(chunks)} chunks from {doc_name}")

            # Retrieve relevant chunks using keyword scoring
            query = f"{objective} {analyst_output.get('target_col', '')} analysis features"
            scored = [(i+1, chunk, _score_chunk(chunk, query)) for i, chunk in enumerate(chunks)]
            scored.sort(key=lambda x: x[2], reverse=True)
            top_chunks = [(idx, chunk) for idx, chunk, score in scored[:8] if score > 0]

            if not top_chunks:
                top_chunks = []

            total_retrieved += len(top_chunks)

            # Extract findings from top chunks
            findings = []
            for chunk_idx, chunk_text in top_chunks:
                # Take first 2 sentences as the "finding"
                sentences = re.split(r"(?<=[.!?])\s+", chunk_text.strip())
                excerpt = " ".join(sentences[:2]).strip()
                if len(excerpt) > 40:
                    findings.append({
                        "document": doc_name,
                        "chunk_index": chunk_idx,
                        "excerpt": excerpt[:400],
                        "relevance_score": round(_score_chunk(chunk_text, query), 3),
                    })

            all_findings.extend(findings[:5])
            doc_summaries.append({
                "document": doc_name,
                "status": "processed",
                "char_count": char_count,
                "chunks_generated": len(chunks),
                "chunks_retrieved": len(top_chunks),
                "findings": findings[:5],
            })

        # Build summary text
        if all_findings:
            top_excerpts = [f'"{f["excerpt"][:150]}..." - {f["document"]}' for f in all_findings[:4]]
            summary_text = (
                f"Processed {n_docs} document(s). "
                f"{total_chunks} chunks indexed, {total_retrieved} relevant chunks retrieved.\n\n"
                "Key findings:\n" + "\n\n".join(top_excerpts)
            )
        else:
            summary_text = (
                f"Processed {n_docs} document(s). "
                f"{total_chunks} chunks indexed but no highly relevant content found "
                f"for objective: {objective[:80]}"
            )

        research_output = {
            "status": "completed",
            "documents_processed": n_docs,
            "total_chunks": total_chunks,
            "total_retrieved": total_retrieved,
            "findings": all_findings,
            "document_summaries": doc_summaries,
            "summary_text": summary_text,
        }

        print(f"[ResearchAgent] Done: {total_chunks} chunks, {len(all_findings)} findings")
        return {
            **state,
            "research_output": research_output,
            "current_agent": "ml_engineer",
        }
