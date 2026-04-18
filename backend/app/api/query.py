import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.database import get_conn
from app.models.schemas import QueryRequest, QueryOut
from app.services import retrieval as ret_svc
from app.services import detection as det_svc

router = APIRouter()


@router.post("/", response_model=QueryOut)
async def submit_query(body: QueryRequest):
    if not body.question.strip():
        raise HTTPException(400, "Question cannot be empty.")

    # Load all watermarked documents
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM documents WHERE is_watermarked=1"
        ).fetchall()

    if not rows:
        raise HTTPException(
            400,
            "No watermarked documents found. Upload and watermark at least one document first."
        )

    docs = []
    for row in rows:
        d = dict(row)
        d["canary_strings"] = json.loads(d.get("canary_strings") or "[]")
        d["style_rules"] = json.loads(d.get("style_rules") or "{}")
        docs.append(d)

    # Retrieve relevant chunks
    chunks = ret_svc.retrieve_chunks(body.question, docs, top_k=4)

    # Compose answer
    llm_answer = await ret_svc.compose_llm_answer(body.question, chunks)
    if llm_answer:
        answer = llm_answer
        answer_type = "llm"
    else:
        answer = ret_svc.compose_answer(body.question, chunks)
        answer_type = "retrieval"

    # Run detection on combined answer + source chunks
    # (chunks definitely contain canaries; LLM answer may also preserve them)
    combined_text = answer + "\n\n" + "\n\n".join(c["chunk"] for c in chunks)

    retrieved_doc_ids = {c["doc_id"] for c in chunks}
    detections = []

    for doc in docs:
        if doc["id"] not in retrieved_doc_ids:
            continue

        canary_matches = det_svc.detect_canaries(combined_text, doc["canary_strings"])
        style_matches = det_svc.detect_style(combined_text, doc["style_rules"])

        if canary_matches or style_matches:
            confidence, label = det_svc.compute_confidence(canary_matches, style_matches)
            detections.append({
                "doc_id": doc["id"],
                "doc_name": doc["name"],
                "canary_matches": canary_matches,
                "style_matches": style_matches,
                "confidence": confidence,
                "confidence_label": label,
            })

    # Persist
    query_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        conn.execute(
            "INSERT INTO query_logs VALUES (?, ?, ?, ?, ?, ?)",
            (
                query_id,
                body.question,
                answer,
                answer_type,
                json.dumps([{"doc_id": c["doc_id"], "doc_name": c["doc_name"],
                             "score": c["score"]} for c in chunks]),
                now,
            ),
        )
        for det in detections:
            conn.execute(
                "INSERT INTO detections VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    str(uuid.uuid4()),
                    query_id,
                    det["doc_id"],
                    det["doc_name"],
                    json.dumps(det["canary_matches"]),
                    json.dumps(det["style_matches"]),
                    det["confidence"],
                    det["confidence_label"],
                    now,
                ),
            )

    return {
        "id": query_id,
        "question": body.question,
        "answer": answer,
        "answer_type": answer_type,
        "sources": [
            {"doc_id": c["doc_id"], "doc_name": c["doc_name"],
             "chunk": c["chunk"], "score": c["score"]}
            for c in chunks
        ],
        "detections": detections,
        "created_at": now,
    }
