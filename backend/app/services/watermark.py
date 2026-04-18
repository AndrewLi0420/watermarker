import hashlib
import re

# Four style rulesets; doc_id's first hex digit selects one deterministically.
_RULESETS = [
    {
        "use": "utilize",
        "show": "demonstrate",
        "help": "assist",
        "get": "obtain",
        "important": "crucial",
        "also": "additionally",
        "many": "numerous",
        "new": "novel",
        "large": "substantial",
        "often": "frequently",
    },
    {
        "use": "employ",
        "show": "indicate",
        "help": "facilitate",
        "get": "acquire",
        "important": "significant",
        "also": "furthermore",
        "many": "multiple",
        "new": "emerging",
        "large": "considerable",
        "often": "commonly",
    },
    {
        "use": "leverage",
        "show": "reveal",
        "help": "enable",
        "get": "receive",
        "important": "essential",
        "also": "moreover",
        "many": "various",
        "new": "recent",
        "large": "extensive",
        "often": "regularly",
    },
    {
        "use": "apply",
        "show": "exhibit",
        "help": "support",
        "get": "achieve",
        "important": "critical",
        "also": "likewise",
        "many": "abundant",
        "new": "contemporary",
        "large": "significant",
        "often": "routinely",
    },
]

CANARY_PATTERN = re.compile(r"⟨WM:CANARY-[A-Z0-9]+-\d{3}-[A-F0-9]+⟩")


def get_ruleset(doc_id: str) -> dict:
    idx = int(doc_id[0], 16) % len(_RULESETS)
    return _RULESETS[idx]


def insert_canaries(text: str, doc_id: str, every_n: int = 3) -> tuple[str, list[str]]:
    paragraphs = [p.strip() for p in re.split(r"\n\n+", text) if p.strip()]
    canaries: list[str] = []
    result: list[str] = []
    seq = 0

    for i, para in enumerate(paragraphs):
        result.append(para)
        if (i + 1) % every_n == 0:
            h = hashlib.sha256(f"{doc_id}-seq{seq}-WMSEED".encode()).hexdigest()[:8].upper()
            canary = f"⟨WM:CANARY-{doc_id[:6].upper()}-{seq:03d}-{h}⟩"
            canaries.append(canary)
            result.append(canary)
            seq += 1

    return "\n\n".join(result), canaries


def apply_style(text: str, doc_id: str) -> tuple[str, dict]:
    ruleset = get_ruleset(doc_id)
    result = text
    applied: dict[str, str] = {}

    for original, replacement in ruleset.items():
        pattern = re.compile(r"\b" + re.escape(original) + r"\b", re.IGNORECASE)
        if pattern.search(result):
            # Preserve capitalisation of the first letter
            def _replace(m: re.Match) -> str:
                return replacement.capitalize() if m.group()[0].isupper() else replacement

            result = pattern.sub(_replace, result)
            applied[original] = replacement

    return result, applied


def watermark_document(text: str, doc_id: str, methods: list[str]) -> dict:
    wm_text = text
    canaries: list[str] = []
    style_rules: dict[str, str] = {}

    if "canary" in methods:
        wm_text, canaries = insert_canaries(wm_text, doc_id)

    if "style" in methods:
        wm_text, style_rules = apply_style(wm_text, doc_id)

    return {
        "watermarked_text": wm_text,
        "canary_strings": canaries,
        "style_rules": style_rules,
    }
