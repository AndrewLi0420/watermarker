import sqlite3
from pathlib import Path

DATA_DIR = Path(__file__).parent.parent / "data"
DB_PATH = DATA_DIR / "watermark.db"


def get_conn() -> sqlite3.Connection:
    DATA_DIR.mkdir(exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS documents (
                id               TEXT PRIMARY KEY,
                name             TEXT NOT NULL,
                original_text    TEXT NOT NULL,
                watermarked_text TEXT,
                watermark_types  TEXT,   -- JSON array e.g. ["canary","style"]
                canary_strings   TEXT,   -- JSON array of canary strings
                style_rules      TEXT,   -- JSON object {"original": "replacement"}
                created_at       TEXT NOT NULL,
                is_watermarked   INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS query_logs (
                id          TEXT PRIMARY KEY,
                question    TEXT NOT NULL,
                answer      TEXT NOT NULL,
                answer_type TEXT NOT NULL,  -- "retrieval" or "llm"
                sources     TEXT,           -- JSON array
                created_at  TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS detections (
                id               TEXT PRIMARY KEY,
                query_id         TEXT NOT NULL,
                doc_id           TEXT NOT NULL,
                doc_name         TEXT NOT NULL,
                canary_matches   TEXT,    -- JSON array
                style_matches    TEXT,    -- JSON array
                confidence       REAL NOT NULL,
                confidence_label TEXT NOT NULL,
                created_at       TEXT NOT NULL
            );
        """)
