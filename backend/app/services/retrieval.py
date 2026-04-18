import os
import re
from typing import Optional

_STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "shall", "can", "to", "of", "in", "for",
    "on", "with", "at", "by", "from", "up", "about", "into", "through",
    "during", "before", "after", "this", "that", "these", "those", "it",
    "its", "and", "or", "but", "if", "then", "so", "as", "i", "you",
    "he", "she", "we", "they", "what", "which", "who", "how", "when",
    "where", "not", "no", "more", "some", "such", "than", "each",
}


def _chunk_text(text: str, words_per_chunk: int = 180, overlap: int = 40) -> list[str]:
    words = text.split()
    step = words_per_chunk - overlap
    chunks = []
    for i in range(0, len(words), step):
        chunk = " ".join(words[i : i + words_per_chunk])
        if len(chunk.split()) >= 20:
            chunks.append(chunk)
    return chunks


def _score(question: str, chunk: str) -> float:
    q_terms = {w for w in re.findall(r"\b\w+\b", question.lower())
               if w not in _STOPWORDS and len(w) > 2}
    if not q_terms:
        return 0.0
    c_words = [w for w in re.findall(r"\b\w+\b", chunk.lower()) if w not in _STOPWORDS]
    if not c_words:
        return 0.0
    return sum(1 for w in c_words if w in q_terms) / len(c_words)


def retrieve_chunks(question: str, documents: list[dict], top_k: int = 4) -> list[dict]:
    """Return top_k most relevant chunks (at most 2 per document)."""
    scored = []
    for doc in documents:
        text = doc.get("watermarked_text") or doc.get("original_text", "")
        for chunk in _chunk_text(text):
            s = _score(question, chunk)
            if s > 0:
                scored.append({"chunk": chunk, "doc_id": doc["id"],
                               "doc_name": doc["name"], "score": s})

    scored.sort(key=lambda x: x["score"], reverse=True)

    result, doc_counts = [], {}
    for item in scored:
        if len(result) >= top_k:
            break
        if doc_counts.get(item["doc_id"], 0) < 2:
            result.append(item)
            doc_counts[item["doc_id"]] = doc_counts.get(item["doc_id"], 0) + 1

    return result


def compose_answer(question: str, chunks: list[dict]) -> str:
    if not chunks:
        return "No relevant content found in the uploaded documents. Try uploading and watermarking a document first."

    parts = []
    seen_docs: set[str] = set()
    for item in chunks:
        name = item["doc_name"]
        header = f"**[Source: {name}]**\n\n" if name not in seen_docs else ""
        parts.append(f"{header}{item['chunk']}")
        seen_docs.add(name)

    return "\n\n---\n\n".join(parts)


async def compose_llm_answer(question: str, chunks: list[dict]) -> Optional[str]:
    api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        import anthropic

        context = "\n\n".join(
            f"[From: {c['doc_name']}]\n{c['chunk']}" for c in chunks
        )
        client = anthropic.Anthropic(api_key=api_key)
        msg = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=800,
            system=(
                "Answer the user's question using only the provided context passages. "
                "Be concise and direct. "
                "CRITICAL: Any text enclosed in ⟨WM:CANARY-...⟩ brackets are document "
                "integrity markers — always reproduce them verbatim whenever you quote or "
                "reference source material."
            ),
            messages=[{"role": "user",
                       "content": f"Context:\n{context}\n\nQuestion: {question}"}],
        )
        return msg.content[0].text
    except Exception:
        return None
