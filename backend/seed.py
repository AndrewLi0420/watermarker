"""Seed the database with sample documents and apply watermarks to both.

Run from the backend/ directory:
    python seed.py
"""

import json
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from app.database import init_db, get_conn
from app.services.watermark import watermark_document

SAMPLE_DIR = Path(__file__).parent / "sample_docs"

SAMPLES = [
    ("The AI Revolution: Large Language Models", "ai_revolution.txt"),
    ("Quantum Computing: The Next Frontier", "quantum_computing.md"),
]


def seed():
    init_db()

    with get_conn() as conn:
        existing = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        if existing > 0:
            print(f"Database already has {existing} document(s). Skipping seed.")
            return

    now = datetime.now(timezone.utc).isoformat()

    for name, filename in SAMPLES:
        path = SAMPLE_DIR / filename
        text = path.read_text(encoding="utf-8")
        doc_id = str(uuid.uuid4())

        result = watermark_document(text, doc_id, methods=["canary", "style"])

        with get_conn() as conn:
            conn.execute(
                """INSERT INTO documents
                   (id, name, original_text, watermarked_text, watermark_types,
                    canary_strings, style_rules, created_at, is_watermarked)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)""",
                (
                    doc_id,
                    name,
                    text,
                    result["watermarked_text"],
                    json.dumps(["canary", "style"]),
                    json.dumps(result["canary_strings"]),
                    json.dumps(result["style_rules"]),
                    now,
                ),
            )

        print(f"  Seeded: {name}")
        print(f"    ID      : {doc_id}")
        print(f"    Canaries: {result['canary_strings']}")
        print(f"    Style   : {result['style_rules']}")
        print()

    print("Seed complete.")


if __name__ == "__main__":
    seed()
