# LLM Training Data Watermark Detector

A prototype that embeds invisible-but-detectable watermarks into documents, simulates LLM training exposure via RAG, and detects those watermarks in model outputs.

## Architecture

```
frontend/   React + Vite + Tailwind — 4 components, single-page app
backend/
  app/
    api/        documents.py   query.py
    services/   watermark.py   retrieval.py   detection.py
    models/     schemas.py
  database.py   SQLite (3 tables: documents, query_logs, detections)
  sample_docs/  two pre-loaded demo documents
  seed.py       loads and watermarks sample docs on first run
```

**Watermark methods:**
- **Canary strings** — inserts `⟨WM:CANARY-{DOC_ID}-{SEQ}-{HASH}⟩` after every 3 paragraphs. Deterministic (reproducible from doc ID). Exact and fuzzy detection.
- **Style substitution** — deterministically replaces common words ("use" → "utilize", "show" → "demonstrate", etc.) using a ruleset keyed to the document ID.

**Simulated model** — TF-IDF-style retrieval over the watermarked corpus. If `ANTHROPIC_API_KEY` is set, Claude Haiku synthesizes the answer while being instructed to preserve watermark markers.

**Detection** — exact regex search for canary strings + occurrence counting for style substitutions. Confidence score: High / Medium / Low / None.

## Setup

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Optional: enable LLM synthesis
cp .env.example .env
# edit .env and add your ANTHROPIC_API_KEY

# Seed demo documents (runs once — skips if data exists)
python seed.py

# Start API server
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

## Demo Flow

1. The app loads with two pre-watermarked sample documents (seeded automatically).
2. Click a document in the sidebar → **Inspect Watermark** tab shows original vs watermarked text side-by-side. Canaries are highlighted in amber, style substitutions in violet.
3. Switch to **Query & Detect** tab.
4. Ask a question like *"What are large language models?"* or *"How does quantum error correction work?"*
5. The system retrieves relevant passages from the watermarked corpus and returns an answer.
6. The **Detection Results** panel shows:
   - Confidence: **High**
   - Matched canaries (exact match, monospace)
   - Style substitution matches
   - Source document attribution

### Try uploading your own document

1. Click **Add Document** in the sidebar.
2. Paste text or upload a `.txt`, `.md`, or `.pdf` file.
3. In the Inspect tab, click **Apply Watermark**.
4. Ask questions about it in the Query tab.

## Sample Questions

| Question | Expected source |
|---|---|
| What are large language models? | ai_revolution.txt |
| How does transformer architecture work? | ai_revolution.txt |
| What is RLHF? | ai_revolution.txt |
| How does quantum error correction work? | quantum_computing.md |
| What is Shor's algorithm? | quantum_computing.md |
| What are NISQ computers? | quantum_computing.md |

## Resetting the database

```bash
rm backend/data/watermark.db
python backend/seed.py
```
