import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, RefreshCw, Search, Trash2, Upload, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Dial from "../components/Dial";
import Navbar from "../components/Navbar";
import api, { getApiErrorMessage } from "../services/api";
import type { DocumentItem } from "../types";

const ACCEPTED_FILES = ".pdf,.docx,.pptx,.xlsx,.xls,.csv,.txt,.md";

export default function Dashboard() {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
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

  const index = Math.max(
    0,
    filteredDocuments.findIndex((doc) => doc.id === selectedId)
  );
  const selected: DocumentItem | undefined = filteredDocuments[index];

  function addFiles(list: FileList | null) {
    if (!list || loading) return;
    const known = new Set(files.map((f) => `${f.name}-${f.size}`));
    setFiles([
      ...files,
      ...Array.from(list).filter((f) => !known.has(`${f.name}-${f.size}`)),
    ]);
    setError("");
    setSuccess("");
  }

  return (
    <div
      className="backdrop min-h-screen"
      onDragOver={(e) => {
        e.preventDefault();
        if (!loading) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      <Navbar />

      <main className="mx-auto max-w-7xl p-4 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <section
            aria-label="Display"
            className={`screen flex min-h-[26rem] min-w-0 flex-col p-6 sm:p-9 ${
              dragging || loading ? "scanning" : ""
            }`}
          >
            <p className="text-sm text-steel">
              {documents.length} document{documents.length === 1 ? "" : "s"},{" "}
              {totalUnits} pages read, {readyDocuments} ready
            </p>

            {files.length > 0 ? (
              <>
                <h2 className="mt-5 text-2xl text-glow">
                  {loading ? "Reading your files" : "Ready to upload"}
                </h2>
                <ul className="mt-5 max-h-48 space-y-2 overflow-y-auto">
                  {files.map((file, i) => (
                    <li key={`${file.name}-${file.size}`} className="flex items-center justify-between gap-3 border-b border-silver/15 pb-2 text-sm">
                      <span className="min-w-0 truncate">{file.name}</span>
                      <button type="button" disabled={loading} onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${file.name}`} className="p-1 text-steel hover:text-white disabled:opacity-40">
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-3 pt-6">
                  <button type="button" disabled={loading} onClick={uploadDocuments} className="btn-primary rounded-xl px-6 py-3 text-sm disabled:opacity-50">
                    {loading ? "Uploading..." : `Upload ${files.length} file${files.length === 1 ? "" : "s"}`}
                  </button>
                  <button type="button" disabled={loading} onClick={() => setFiles([])} className="btn-ghost rounded-xl px-5 py-3 text-sm disabled:opacity-40">
                    Clear
                  </button>
                </div>
              </>
            ) : selected ? (
              <>
                <h2 className="mt-5 break-words text-xl leading-snug text-glow sm:text-3xl">
                  {selected.filename}
                </h2>
                <p className="mt-3 flex items-center gap-2.5 text-base">
                  <span className={`led led-${selected.status}`} />
                  <span>
                    <span className="capitalize">{selected.status}</span>
                    {selected.created_at &&
                      `, added ${new Date(selected.created_at).toLocaleDateString()}`}
                  </span>
                </p>

                <div className="mt-auto pt-8">
                  <div aria-hidden="true" className="flex h-24 items-end gap-[3px] overflow-hidden">
                    {Array.from({ length: Math.min(selected.pages, 90) }, (_, i) => (
                      <span key={i} className="w-2 shrink rounded-sm bg-gradient-to-b from-glow to-accent" style={{ height: `${55 + ((i * 37) % 45)}%` }} />
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-steel">
                    {selected.pages} page{selected.pages === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" disabled={selected.status !== "ready" || deletingId === selected.id} onClick={() => navigate(`/chat?document=${selected.id}`)} className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-40">
                    <MessageSquare className="h-4 w-4" />
                    Ask this document
                  </button>
                  <button type="button" disabled={deletingId === selected.id} onClick={() => handleDeleteDocument(selected)} className="btn-ghost inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm disabled:opacity-40">
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              </>
            ) : (
              <div className="m-auto text-center">
                <h2 className="text-2xl text-glow">
                  {documents.length === 0 ? "No documents yet" : "No matches"}
                </h2>
                <p className="mt-3 text-sm text-steel">
                  {documents.length === 0
                    ? "Press Upload or drop a file anywhere."
                    : "Clear the search box to see all documents."}
                </p>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-4 whitespace-pre-wrap text-sm text-red-400">{error}</p>
            )}
            {success && (
              <p role="status" className="mt-4 text-sm text-glow">{success}</p>
            )}
          </section>

          <div className="flex items-center justify-around gap-6 lg:flex-col lg:justify-center">
            <Dial
              count={filteredDocuments.length}
              index={index}
              onChange={(i) => setSelectedId(filteredDocuments[i].id)}
            />
            <div className="text-center lg:w-full">
              <button type="button" disabled={loading} onClick={() => inputRef.current?.click()} className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl px-8 py-5 text-lg disabled:opacity-50">
                <Upload className="h-5 w-5" />
                Upload
              </button>
              <p className="mt-4 max-w-56 text-xs text-graphite lg:mx-auto">
                PDF, Word, PowerPoint, Excel, CSV, TXT or Markdown, up to 20 MB each
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPTED_FILES}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </div>

        <div className="mb-5 mt-10 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg">My documents</h3>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-steel" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by filename"
                aria-label="Filter by filename"
                className="screen field w-52 rounded-lg py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <button type="button" onClick={refreshDocuments} aria-label="Refresh" className="key mb-1 p-2.5">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {filteredDocuments.map((doc) => (
            <button
              key={doc.id}
              type="button"
              aria-pressed={doc.id === selected?.id}
              onClick={() => setSelectedId(doc.id)}
              className="key flex min-h-36 min-w-0 flex-col justify-between p-5 text-left"
            >
              <span className={`led led-${doc.status}`} />
              <span className="min-w-0">
                <span className="block break-words font-extrabold">{doc.filename}</span>
                <span className="mt-1 block text-sm text-graphite">
                  <span className="capitalize">{doc.status}</span>, {doc.pages} page{doc.pages === 1 ? "" : "s"}
                </span>
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}