from pydantic import BaseModel
from typing import Optional


class DocumentOut(BaseModel):
    id: str
    name: str
    original_text: str
    watermarked_text: Optional[str] = None
    watermark_types: list[str] = []
    canary_strings: list[str] = []
    style_rules: dict[str, str] = {}
    created_at: str
    is_watermarked: bool = False


class WatermarkRequest(BaseModel):
    methods: list[str] = ["canary", "style"]  # "canary", "style", or both


class QueryRequest(BaseModel):
    question: str


class CanaryMatch(BaseModel):
    canary: str
    match_type: str  # "exact", "fuzzy", "unknown"
    confidence: float
    note: Optional[str] = None


class StyleMatch(BaseModel):
    original_word: str
    replacement_word: str
    occurrences: int
    confidence: float


class DetectionResult(BaseModel):
    doc_id: str
    doc_name: str
    canary_matches: list[CanaryMatch] = []
    style_matches: list[StyleMatch] = []
    confidence: float
    confidence_label: str  # "High", "Medium", "Low", "None"


class SourceChunk(BaseModel):
    doc_id: str
    doc_name: str
    chunk: str
    score: float


class QueryOut(BaseModel):
    id: str
    question: str
    answer: str
    answer_type: str  # "retrieval" or "llm"
    sources: list[SourceChunk] = []
    detections: list[DetectionResult] = []
    created_at: str
