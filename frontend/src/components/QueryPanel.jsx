import { useState } from "react";
import { api } from "../api/client";
import DetectionCard from "./DetectionCard";

// Highlight canaries within answer text
function AnswerText({ text, allCanaries }) {
  if (!text) return null;
  if (!allCanaries || allCanaries.length === 0) return <span>{text}</span>;

  const parts = [];
  let remaining = text;
  let offset = 0;

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    allCanaries.map(escapeRegex).join("|") + "|⟨WM:CANARY-[A-Z0-9]+-\\d{3}-[A-F0-9]+⟩",
    "g"
  );

  let match;
  let lastIndex = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", text: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: "canary", text: match[0] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ type: "text", text: text.slice(lastIndex) });
  }

  return (
    <span>
      {parts.map((p, i) =>
        p.type === "canary" ? (
          <mark
            key={i}
            className="bg-amber-100 text-amber-800 font-mono text-xs px-1 py-0.5 rounded border border-amber-300 mx-px"
          >
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </span>
  );
}

export default function QueryPanel({ documents }) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const watermarkedDocs = documents.filter((d) => d.is_watermarked);
  const allCanaries = watermarkedDocs.flatMap((d) => d.canary_strings || []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setError("");
    setResult(null);
    setLoading(true);

    try {
      const data = await api.submitQuery(question.trim());
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const EXAMPLES = [
    "What are large language models and how are they trained?",
    "How does quantum error correction work?",
    "What are the main limitations of LLMs?",
    "What is Shor's algorithm?",
  ];

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Corpus status */}
      <div className={`card px-5 py-3 flex items-center gap-3 ${watermarkedDocs.length === 0 ? "border-orange-200 bg-orange-50" : "border-green-200 bg-green-50"}`}>
        <div className={`w-2 h-2 rounded-full shrink-0 ${watermarkedDocs.length > 0 ? "bg-green-500" : "bg-orange-400"}`} />
        <span className="text-sm text-gray-700">
          {watermarkedDocs.length > 0 ? (
            <>
              <span className="font-semibold">{watermarkedDocs.length} watermarked document{watermarkedDocs.length > 1 ? "s" : ""}</span>
              {" "}in corpus —{" "}
              {allCanaries.length} canaries registered
            </>
          ) : (
            <>
              <span className="font-semibold">No watermarked documents.</span>
              {" "}Upload and watermark a document before querying.
            </>
          )}
        </span>
      </div>

      {/* Query form */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-3">Ask the Simulated Model</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            placeholder="Ask a question about the uploaded documents..."
          />
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.slice(0, 2).map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setQuestion(ex)}
                  className="text-xs text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-md transition-colors"
                >
                  {ex.length > 45 ? ex.slice(0, 42) + "…" : ex}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="btn-primary shrink-0"
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Querying...
                </>
              ) : (
                "Ask"
              )}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-2.5 rounded-lg">
          {error}
        </p>
      )}

      {result && (
        <>
          {/* Answer */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <h3 className="text-sm font-semibold">Model Output</h3>
              <span className={`badge ${result.answer_type === "llm" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"}`}>
                {result.answer_type === "llm" ? "LLM synthesis" : "Retrieval"}
              </span>
            </div>
            <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
              <AnswerText text={result.answer} allCanaries={allCanaries} />
            </div>
          </div>

          {/* Detection results */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">
              Watermark Detection Results
            </h3>
            <DetectionCard detections={result.detections} />
          </div>

          {/* Sources */}
          {result.sources?.length > 0 && (
            <details className="card px-5 py-4 cursor-pointer">
              <summary className="text-sm font-medium text-gray-600 list-none flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
                Retrieved sources ({result.sources.length})
              </summary>
              <ul className="mt-3 space-y-2">
                {result.sources.map((s, i) => (
                  <li key={i} className="text-xs">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-700">{s.doc_name}</span>
                      <span className="text-gray-400">score {(s.score * 100).toFixed(1)}%</span>
                    </div>
                    <p className="text-gray-500 bg-gray-50 rounded px-3 py-2 line-clamp-3">
                      {s.chunk.slice(0, 200)}…
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
