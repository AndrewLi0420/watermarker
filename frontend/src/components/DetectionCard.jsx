const CONFIDENCE_STYLES = {
  High: { bg: "bg-green-50", border: "border-green-200", badge: "bg-green-100 text-green-800", dot: "bg-green-500" },
  Medium: { bg: "bg-yellow-50", border: "border-yellow-200", badge: "bg-yellow-100 text-yellow-800", dot: "bg-yellow-500" },
  Low: { bg: "bg-orange-50", border: "border-orange-200", badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500" },
  None: { bg: "bg-gray-50", border: "border-gray-200", badge: "bg-gray-100 text-gray-600", dot: "bg-gray-400" },
};

export default function DetectionCard({ detections = [] }) {
  if (detections.length === 0) {
    return (
      <div className="card px-5 py-4 border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
          <span className="text-sm font-semibold text-gray-500">No Watermark Detected</span>
        </div>
        <p className="mt-1 text-xs text-gray-400 ml-4.5">
          The response did not contain recognizable watermark evidence.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {detections.map((det, i) => {
        const st = CONFIDENCE_STYLES[det.confidence_label] || CONFIDENCE_STYLES.None;
        const totalMatches =
          (det.canary_matches?.length || 0) + (det.style_matches?.length || 0);

        return (
          <div key={i} className={`card border ${st.border} ${st.bg}`}>
            {/* Header */}
            <div className="px-5 py-3 flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full ${st.dot} shrink-0`} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gray-900">
                    Watermark Detected
                  </span>
                  <span className={`badge ${st.badge}`}>
                    {det.confidence_label} confidence
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Likely source:{" "}
                  <span className="font-semibold text-gray-700">{det.doc_name}</span>
                  {" · "}
                  <span className="font-mono text-gray-400">{det.doc_id.slice(0, 8)}…</span>
                  {" · "}
                  {totalMatches} match{totalMatches !== 1 ? "es" : ""}
                  {" · "}
                  score {(det.confidence * 100).toFixed(0)}%
                </p>
              </div>
            </div>

            <div className="border-t border-gray-200/70 px-5 py-3 space-y-3">
              {/* Canary matches */}
              {det.canary_matches?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-amber-700 mb-1.5">
                    Canary Matches ({det.canary_matches.length})
                  </p>
                  <ul className="space-y-1">
                    {det.canary_matches.map((m, j) => (
                      <li key={j} className="flex items-start gap-2">
                        <span className="font-mono text-xs bg-amber-100 border border-amber-300 text-amber-900 px-2 py-1 rounded-md flex-1 break-all">
                          {m.canary}
                        </span>
                        <span
                          className={`badge shrink-0 ${
                            m.match_type === "exact"
                              ? "bg-green-100 text-green-700"
                              : m.match_type === "fuzzy"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {m.match_type}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Style matches */}
              {det.style_matches?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-violet-700 mb-1.5">
                    Style Watermark Matches ({det.style_matches.length})
                  </p>
                  <ul className="space-y-1">
                    {det.style_matches.map((m, j) => (
                      <li key={j} className="flex items-center gap-2 text-xs text-gray-600">
                        <span className="font-mono bg-violet-50 border border-violet-200 text-violet-800 px-2 py-0.5 rounded">
                          {m.replacement_word}
                        </span>
                        <span className="text-gray-400">watermarked form of</span>
                        <span className="font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                          {m.original_word}
                        </span>
                        <span className="text-gray-400 ml-auto">×{m.occurrences}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
