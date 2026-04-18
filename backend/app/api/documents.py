import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Form, File, UploadFile, HTTPException, Depends
from fastapi.responses import JSONResponse

from app.database import get_conn
from app.models.schemas import DocumentOut, WatermarkRequest
from app.services import watermark as wm_svc

router = APIRouter()


def _doc_row_to_dict(row) -> dict:
    d = dict(row)
    d["watermark_types"] = json.loads(d.get("watermark_types") or "[]")
    d["canary_strings"] = json.loads(d.get("canary_strings") or "[]")
    d["style_rules"] = json.loads(d.get("style_rules") or "{}")
    d["is_watermarked"] = bool(d.get("is_watermarked"))
    return d


@router.get("/", response_model=list[DocumentOut])
def list_documents():
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM documents ORDER BY created_at DESC"
        ).fetchall()
    return [_doc_row_to_dict(r) for r in rows]


@router.post("/", response_model=DocumentOut)
async def upload_document(
    name: str = Form(...),
    text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
):
    doc_text: str = ""

    if file is not None:
        raw = await file.read()
        filename = file.filename or ""

        if filename.lower().endswith(".pdf"):
            try:
                import io
                import pdfplumber
                with pdfplumber.open(io.BytesIO(raw)) as pdf:
                    doc_text = "\n\n".join(
                        p.extract_text() or "" for p in pdf.pages
                    ).strip()
            except Exception as exc:
                raise HTTPException(400, f"PDF parse error: {exc}")
        else:
            try:
                doc_text = raw.decode("utf-8")
            except UnicodeDecodeError:
                raise HTTPException(400, "File must be UTF-8 encoded text or a PDF.")
    elif text:
        doc_text = text.strip()
    else:
        raise HTTPException(400, "Provide either a file or pasted text.")

    if not doc_text:
        raise HTTPException(400, "Document appears to be empty.")

    doc_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        conn.execute(
            """INSERT INTO documents (id, name, original_text, watermark_types,
               canary_strings, style_rules, created_at, is_watermarked)
               VALUES (?, ?, ?, '[]', '[]', '{}', ?, 0)""",
            (doc_id, name, doc_text, now),
        )

    return _doc_row_to_dict(
        get_conn().execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
    )


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: str):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Document not found.")
    return _doc_row_to_dict(row)


@router.delete("/{doc_id}")
def delete_document(doc_id: str):
    with get_conn() as conn:
        conn.execute("DELETE FROM documents WHERE id=?", (doc_id,))
    return {"deleted": doc_id}


@router.post("/{doc_id}/watermark", response_model=DocumentOut)
def apply_watermark(doc_id: str, body: WatermarkRequest):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Document not found.")

        result = wm_svc.watermark_document(row["original_text"], doc_id, body.methods)

        conn.execute(
            """UPDATE documents
               SET watermarked_text=?, watermark_types=?, canary_strings=?,
                   style_rules=?, is_watermarked=1
               WHERE id=?""",
            (
                result["watermarked_text"],
                json.dumps(body.methods),
                json.dumps(result["canary_strings"]),
                json.dumps(result["style_rules"]),
                doc_id,
            ),
        )

        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()

    return _doc_row_to_dict(row)
