import { useState, useEffect, useCallback } from "react";
import { api } from "./api/client";
import Sidebar from "./components/Sidebar";
import WatermarkView from "./components/WatermarkView";
import QueryPanel from "./components/QueryPanel";
import UploadModal from "./components/UploadModal";

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("inspect"); // "inspect" | "query"
  const [showUpload, setShowUpload] = useState(false);
  const [loading, setLoading] = useState(true);

  const selectedDoc = documents.find((d) => d.id === selectedId) || null;

  const loadDocuments = useCallback(async () => {
    try {
      const docs = await api.listDocuments();
      setDocuments(docs);
      if (docs.length > 0 && !selectedId) {
        setSelectedId(docs[0].id);
      }
    } catch (e) {
      console.error("Failed to load documents:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleUploaded = (doc) => {
    setDocuments((prev) => [doc, ...prev]);
    setSelectedId(doc.id);
    setShowUpload(false);
    setActiveTab("inspect");
  };

  const handleWatermarked = (updatedDoc) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d))
    );
    setSelectedId(updatedDoc.id);
  };

  const handleDelete = async (id) => {
    await api.deleteDocument(id);
    const remaining = documents.filter((d) => d.id !== id);
    setDocuments(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id || null);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        documents={documents}
        selectedId={selectedId}
        onSelect={(id) => { setSelectedId(id); setActiveTab("inspect"); }}
        onUpload={() => setShowUpload(true)}
        onDelete={handleDelete}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top tab bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-4">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab("inspect")}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === "inspect"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Inspect Watermark
            </button>
            <button
              onClick={() => setActiveTab("query")}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === "query"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Query &amp; Detect
            </button>
          </div>
          <div className="ml-auto text-xs text-gray-400">
            {documents.filter((d) => d.is_watermarked).length} watermarked /{" "}
            {documents.length} total
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64 text-gray-400">
              Loading...
            </div>
          ) : activeTab === "inspect" ? (
            <WatermarkView
              doc={selectedDoc}
              onWatermarked={handleWatermarked}
            />
          ) : (
            <QueryPanel documents={documents} />
          )}
        </main>
      </div>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onUploaded={handleUploaded}
        />
      )}
    </div>
  );
}
