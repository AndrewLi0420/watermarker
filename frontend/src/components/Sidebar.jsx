export default function Sidebar({ documents, selectedId, onSelect, onUpload, onDelete }) {
  return (
    <aside className="w-72 bg-white border-r border-gray-200 flex flex-col shrink-0">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-lg">🔍</span>
          <h1 className="text-sm font-bold text-gray-900">Watermark Detector</h1>
        </div>
        <p className="text-xs text-gray-400">LLM Training Data Provenance</p>
      </div>

      {/* Upload button */}
      <div className="px-4 pt-4 pb-2">
        <button onClick={onUpload} className="btn-primary w-full justify-center">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Add Document
        </button>
      </div>

      {/* Document list */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {documents.length === 0 ? (
          <p className="text-xs text-gray-400 text-center mt-8 px-4">
            No documents yet. Click "Add Document" to get started.
          </p>
        ) : (
          <ul className="space-y-1 mt-1">
            {documents.map((doc) => (
              <li key={doc.id}>
                <button
                  onClick={() => onSelect(doc.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg group flex items-start gap-2 transition-colors ${
                    selectedId === doc.id
                      ? "bg-indigo-50 text-indigo-900"
                      : "hover:bg-gray-50 text-gray-700"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {doc.is_watermarked ? (
                        <span className="badge bg-indigo-100 text-indigo-700">
                          Watermarked
                        </span>
                      ) : (
                        <span className="badge bg-gray-100 text-gray-500">
                          Raw
                        </span>
                      )}
                      {doc.canary_strings?.length > 0 && (
                        <span className="text-xs text-amber-600">
                          {doc.canary_strings.length} canaries
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(doc.id); }}
                    className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity p-0.5 rounded"
                    title="Delete"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
