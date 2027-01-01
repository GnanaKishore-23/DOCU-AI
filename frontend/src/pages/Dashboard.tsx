import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import DocumentCard from "../components/DocumentCard";
import FileUpload from "../components/FileUpload";
import Navbar from "../components/Navbar";
import api, { getApiErrorMessage } from "../services/api";
import type { DocumentItem } from "../types";

export default function Dashboard() {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchDocuments = useCallback(async () => {
    const response = await api.get<DocumentItem[]>("/documents/");
    return response.data;
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      const data = await fetchDocuments();
      setDocuments(data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load your documents."));
    }
  }, [fetchDocuments]);

  useEffect(() => {
    let cancelled = false;

    api
      .get<DocumentItem[]>("/documents/")
      .then((response) => {
        if (!cancelled) {
          setDocuments(response.data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load your documents."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function uploadDocuments() {
    if (!files.length || loading) return;

    setLoading(true);
    setError("");
    setSuccess("");

    let successful = 0;
    const failed: string[] = [];

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);

        try {
          await api.post("/documents/upload", formData);
          successful++;
        } catch (err: unknown) {
          failed.push(
            `${file.name}: ${getApiErrorMessage(err, "Upload failed")}`
          );
        }
      }

      const data = await fetchDocuments();
      setDocuments(data);

      if (successful > 0) {
        setSuccess(`${successful} file(s) uploaded successfully.`);
        setFiles([]);
      }

      if (failed.length > 0) {
        setError(failed.join("\n"));
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Unable to refresh your documents."));
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteDocument(doc: DocumentItem) {
    const confirmed = window.confirm(
      `Delete "${doc.filename}" and all indexed chunks? This cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(doc.id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/documents/${doc.id}`);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setSuccess(`Deleted "${doc.filename}".`);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Unable to delete document."));
    } finally {
      setDeletingId(null);
    }
  }

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return documents;
    return documents.filter((doc) =>
      doc.filename.toLowerCase().includes(query)
    );
  }, [documents, searchQuery]);

  const totalUnits = documents.reduce(
    (total, doc) => total + (doc.pages || 0),
    0
  );
  const readyDocuments = documents.filter(
    (doc) => doc.status === "ready"
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Navbar />

      <main className="mx-auto max-w-7xl p-6 sm:p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold">Welcome to your workspace</h2>
          <p className="mt-2 text-slate-400">
            Upload documents and interact with them using AI.
          </p>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">Total Documents</p>
            <h3 className="mt-2 text-3xl font-bold">{documents.length}</h3>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">Extracted Content Units</p>
            <h3 className="mt-2 text-3xl font-bold">{totalUnits}</h3>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">Processed Documents</p>
            <h3 className="mt-2 text-3xl font-bold">{readyDocuments}</h3>
          </div>
        </div>

        <FileUpload
          files={files}
          loading={loading}
          error={error}
          success={success}
          onFilesChange={(nextFiles) => {
            setFiles(nextFiles);
            setError("");
            setSuccess("");
          }}
          onUpload={uploadDocuments}
        />

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold">My Documents</h3>
              <p className="mt-1 text-sm text-slate-400">
                Manage your uploaded documents.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by filename..."
                  className="rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500"
                />
              </div>

              <button
                type="button"
                onClick={refreshDocuments}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm transition hover:bg-slate-700"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDocuments.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                deleting={deletingId === doc.id}
                onChat={(id) => navigate(`/chat?document=${id}`)}
                onDelete={handleDeleteDocument}
              />
            ))}
          </div>

          {filteredDocuments.length === 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
              <p className="text-slate-300">
                {documents.length === 0
                  ? "No documents uploaded yet."
                  : "No documents match your filter."}
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {documents.length === 0
                  ? "Upload your first document to get started."
                  : "Try clearing the search box."}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
