import { useState } from "react";
import { api } from "../api/client";

// Highlight canaries (amber) and style substitutions (violet) within text
function HighlightedText({ text, canaries = [], styleWords = [] }) {
  if (!text) return null;

  // Build ordered list of {start, end, type} spans
  const spans = [];

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  for (const c of canaries) {
    let idx = text.indexOf(c);
    while (idx !== -1) {
      spans.push({ start: idx, end: idx + c.length, type: "canary" });
      idx = text.indexOf(c, idx + c.length);
    }
  }

  for (const word of styleWords) {
    const re = new RegExp("\\b" + escapeRegex(word) + "\\b", "gi");
    let m;
    while ((m = re.exec(text)) !== null) {
      spans.push({ start: m.index, end: m.index + m[0].length, type: "style" });
    }
  }

  // Sort and remove overlaps
  spans.sort((a, b) => a.start - b.start);
  const clean = [];
  let lastEnd = 0;
  for (const sp of spans) {
    if (sp.start >= lastEnd) { clean.push(sp); lastEnd = sp.end; }
  }

  const parts = [];
  let pos = 0;
  for (const sp of clean) {
    if (sp.start > pos) parts.push({ type: "text", text: text.slice(pos, sp.start) });
    parts.push({ type: sp.type, text: text.slice(sp.start, sp.end) });
    pos = sp.end;
  }
  if (pos < text.length) parts.push({ type: "text", text: text.slice(pos) });

  return (
    <span>
      {parts.map((p, i) => {
        if (p.type === "canary")
          return (
            <mark
              key={i}
              className="bg-amber-100 text-amber-800 font-mono text-xs px-1 py-0.5 rounded border border-amber-300 mx-px"
              title="Canary watermark"
            >
              {p.text}
            </mark>
          );
        if (p.type === "style")
          return (
            <mark key={i} className="bg-violet-100 text-violet-700 rounded px-px" title="Style watermark">
              {p.text}
            </mark>
          );
        return <span key={i}>{p.text}</span>;
      })}
    </span>
  );
}

export default function WatermarkView({ doc, onWatermarked }) {
  const [methods, setMethods] = useState({ canary: true, style: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!doc) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-400">
        <p className="text-sm">Select a document from the sidebar</p>
      </div>
    );
  }

  const handleWatermark = async () => {
    setError("");
    const selected = Object.entries(methods)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (!selected.length) return setError("Select at least one watermark method.");

    setLoading(true);
    try {
      const updated = await api.applyWatermark(doc.id, selected);
      onWatermarked(updated);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const styleWords = Object.values(doc.style_rules || {});

  return (
    <div className="space-y-5">
      {/* Document header */}
      <div className="card px-6 py-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">{doc.name}</h2>
          <p className="text-xs text-gray-400 mt-0.5 font-mono">{doc.id}</p>
        </div>

        <div className="flex items-center gap-3">
          {!doc.is_watermarked ? (
            <>
              <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={methods.canary}
                  onChange={(e) => setMethods((m) => ({ ...m, canary: e.target.checked }))}
                  className="accent-amber-500"
                />
                Canary strings
              </label>
              <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={methods.style}
                  onChange={(e) => setMethods((m) => ({ ...m, style: e.target.checked }))}
                  className="accent-violet-500"
                />
                Style substitution
              </label>
              <button onClick={handleWatermark} disabled={loading} className="btn-primary">
                {loading ? "Applying..." : "Apply Watermark"}
              </button>
            </>
          ) : (
            <span className="badge bg-indigo-100 text-indigo-700 text-xs">
              Watermarked
            </span>
          )}
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-2 rounded-lg">
          {error}
        </p>
      )}

      {/* Side-by-side text comparison */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-gray-400" />
            <span className="text-sm font-medium text-gray-600">Original</span>
          </div>
          <div className="p-4 text-panel text-gray-700">{doc.original_text}</div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-indigo-500" />
            <span className="text-sm font-medium text-gray-700">Watermarked</span>
            {doc.is_watermarked && (
              <div className="ml-auto flex items-center gap-2 text-xs">
                {doc.watermark_types?.includes("canary") && (
                  <span className="badge bg-amber-100 text-amber-700">canary</span>
                )}
                {doc.watermark_types?.includes("style") && (
                  <span className="badge bg-violet-100 text-violet-700">style</span>
                )}
              </div>
            )}
          </div>
          <div className="p-4 text-panel text-gray-700">
            {doc.is_watermarked ? (
              <HighlightedText
                text={doc.watermarked_text}
                canaries={doc.canary_strings}
                styleWords={styleWords}
              />
            ) : (
              <span className="text-gray-400 italic">
                Apply watermark to see the result here.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Watermark metadata */}
      {doc.is_watermarked && (
        <div className="grid grid-cols-2 gap-4">
          {/* Canary registry */}
          {doc.canary_strings?.length > 0 && (
            <div className="card px-5 py-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <span className="badge bg-amber-100 text-amber-700">Canary Registry</span>
                <span className="text-gray-400 font-normal">
                  {doc.canary_strings.length} strings
                </span>
              </h3>
              <ul className="space-y-1.5">
                {doc.canary_strings.map((c, i) => (
                  <li
                    key={i}
                    className="font-mono text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-md"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Style rules */}
          {Object.keys(doc.style_rules || {}).length > 0 && (
            <div className="card px-5 py-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <span className="badge bg-violet-100 text-violet-700">Style Rules</span>
                <span className="text-gray-400 font-normal">
                  {Object.keys(doc.style_rules).length} substitutions
                </span>
              </h3>
              <ul className="space-y-1.5">
                {Object.entries(doc.style_rules).map(([orig, repl]) => (
                  <li key={orig} className="flex items-center gap-2 text-sm">
                    <span className="font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                      {orig}
                    </span>
                    <span className="text-gray-400">→</span>
                    <span className="font-mono text-violet-700 bg-violet-50 px-2 py-0.5 rounded">
                      {repl}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
