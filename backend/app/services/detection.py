import re
from app.services.watermark import CANARY_PATTERN


def detect_canaries(text: str, known_canaries: list[str]) -> list[dict]:
    matches: list[dict] = []
    seen: set[str] = set()

    for canary in known_canaries:
        if canary in text:
            matches.append({"canary": canary, "match_type": "exact", "confidence": 1.0})
            seen.add(canary)
        else:
            # Fuzzy: look for any canary from the same document (same 6-char doc prefix)
            m = re.search(r"CANARY-([A-Z0-9]{6})-", canary)
            if m:
                prefix = m.group(1)
                found = re.findall(r"⟨WM:CANARY-" + re.escape(prefix) + r"-\d{3}-[A-F0-9]+⟩", text)
                for f in found:
                    if f not in seen:
                        matches.append({
                            "canary": f,
                            "match_type": "fuzzy",
                            "confidence": 0.7,
                            "note": f"Similar canary from same source (registered: {canary})",
                        })
                        seen.add(f)

    # Also surface any unregistered canaries present in the text
    all_in_text = set(CANARY_PATTERN.findall(text))
    registered = set(known_canaries)
    for c in all_in_text:
        if c not in seen:
            matches.append({"canary": c, "match_type": "unknown", "confidence": 0.5,
                            "note": "Canary found but not in registry"})
            seen.add(c)

    return matches


def detect_style(text: str, style_rules: dict) -> list[dict]:
    matches: list[dict] = []
    for original, replacement in style_rules.items():
        pattern = re.compile(r"\b" + re.escape(replacement) + r"\b", re.IGNORECASE)
        hits = pattern.findall(text)
        if hits:
            matches.append({
                "original_word": original,
                "replacement_word": replacement,
                "occurrences": len(hits),
                "confidence": min(len(hits) * 0.25, 1.0),
            })
    return matches


def compute_confidence(canary_matches: list, style_matches: list) -> tuple[float, str]:
    score = 0.0
    for m in canary_matches:
        score += m["confidence"]
    for m in style_matches:
        score += m["confidence"] * 0.3

    score = min(score, 1.0)

    if score >= 0.7:
        return score, "High"
    elif score >= 0.35:
        return score, "Medium"
    elif score > 0:
        return score, "Low"
    return 0.0, "None"
