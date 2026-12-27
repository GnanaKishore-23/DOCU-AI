
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

interface DocumentItem {
  id: number;
  filename: string;
  pages: number;
  status: string;
}

const ACCEPTED_FILES =
  ".pdf,.docx,.pptx,.xlsx,.xls,.csv,.txt,.md";

export default function Dashboard() {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleLogout() {
    localStorage.removeItem("access_token");
    navigate("/login");
  }

  async function loadDocuments() {
    const response = await api.get("/documents/");
    setDocuments(response.data);
  }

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
        } catch (err: any) {
          console.error(`Upload failed: ${file.name}`, err);

          failed.push(
            `${file.name}: ${
              err.response?.data?.detail || "Upload failed"
            }`
          );
        }
      }

      await loadDocuments();

      setSuccess(`${successful} file(s) uploaded successfully.`);

      if (failed.length) {
        setError(failed.join("\n"));
      }

      if (successful > 0) {
        setFiles([]);

        const input = document.getElementById(
          "document-upload"
        ) as HTMLInputElement;

        if (input) input.value = "";
      }

    } catch (err) {
      console.error("Document loading failed:", err);
      setError("Unable to refresh your documents.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments().catch((err) => {
      console.error(err);
      setError("Unable to load your documents.");
    });
  }, []);

  const totalUnits = documents.reduce(
    (total, doc) => total + (doc.pages || 0),
    0
  );

  const readyDocuments = documents.filter(
    (doc) => doc.status === "ready"
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-white">

      <nav className="border-b border-slate-800 bg-slate-900 px-8 py-5">
        <div className="max-w-7xl mx-auto flex justify-between items-center">

          <div>
            <h1 className="text-2xl font-bold text-blue-400">
              DOCU AI
            </h1>
            <p className="text-xs text-slate-400">
              Intelligent Document Assistant
            </p>
          </div>

          <div className="flex items-center gap-5">
            <button
              onClick={() => navigate("/dashboard")}
              className="text-blue-400 font-semibold"
            >
              Dashboard
            </button>

            <button
              onClick={() => navigate("/chat")}
              className="text-slate-300 hover:text-white"
            >
              AI Chat
            </button>

            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg"
            >
              Logout
            </button>
          </div>

        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-8">

        <div className="mb-8">
          <h2 className="text-3xl font-bold">
            Welcome to your workspace
          </h2>
          <p className="text-slate-400 mt-2">
            Upload documents and interact with them using AI.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
            <p className="text-slate-400">Total Documents</p>
            <h3 className="text-3xl font-bold mt-2">
              {documents.length}
            </h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
            <p className="text-slate-400">Extracted Content Units</p>
            <h3 className="text-3xl font-bold mt-2">
              {totalUnits}
            </h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
            <p className="text-slate-400">Processed Documents</p>
            <h3 className="text-3xl font-bold mt-2">
              {readyDocuments}
            </h3>
          </div>

        </div>

        <section className="bg-slate-900 border border-slate-800 p-7 rounded-xl mb-8">

          <h3 className="text-xl font-semibold mb-2">
            Upload Documents
          </h3>

          <p className="text-slate-400 mb-5">
            Upload PDF, Word, PowerPoint, Excel, CSV, TXT and Markdown files.
          </p>

          <input
            id="document-upload"
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            disabled={loading}
            onChange={(e) => {
              setFiles(Array.from(e.target.files || []));
              setError("");
              setSuccess("");
            }}
            className="block w-full text-sm text-slate-300
              file:mr-4 file:py-2 file:px-4
              file:rounded-lg file:border-0
              file:bg-blue-600 file:text-white
              hover:file:bg-blue-700"
          />

          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-slate-300">
                Selected files: {files.length}
              </p>

              {files.map((file) => (
                <p
                  key={`${file.name}-${file.size}`}
                  className="text-sm text-blue-400"
                >
                  {file.name}
                </p>
              ))}
            </div>
          )}

          <button
            onClick={uploadDocuments}
            disabled={!files.length || loading}
            className="mt-5 bg-blue-600 hover:bg-blue-700
              px-6 py-3 rounded-lg font-semibold
              disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? "Processing files..." : "Upload Files"}
          </button>

          {error && (
            <p className="text-red-400 mt-4 whitespace-pre-wrap">
              {error}
            </p>
          )}

          {success && (
            <p className="text-green-400 mt-4">
              {success}
            </p>
          )}

        </section>

        <section>

          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-xl font-semibold">
                My Documents
              </h3>
              <p className="text-slate-400 text-sm mt-1">
                Manage your uploaded documents.
              </p>
            </div>

            <button
              onClick={() => loadDocuments().catch(console.error)}
              className="bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-lg"
            >
              Refresh
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">

            {documents.map((doc) => (
              <div
                key={doc.id}
                className="bg-slate-900 border border-slate-800
                  p-6 rounded-xl hover:border-blue-500 transition"
              >

                <div className="flex justify-between items-start gap-2">
                  <h4 className="font-semibold break-all">
                    {doc.filename}
                  </h4>

                  <span className={`text-xs px-2 py-1 rounded ${
                    doc.status === "ready"
                      ? "bg-green-900 text-green-300"
                      : doc.status === "failed"
                      ? "bg-red-900 text-red-300"
                      : "bg-yellow-900 text-yellow-300"
                  }`}>
                    {doc.status}
                  </span>
                </div>

                <p className="text-slate-400 text-sm mt-4">
                  {doc.pages} extracted units
                </p>

                <button
                  onClick={() =>
                    navigate(`/chat?document=${doc.id}`)
                  }
                  disabled={doc.status !== "ready"}
                  className="mt-5 w-full bg-blue-600
                    hover:bg-blue-700 px-4 py-2 rounded-lg
                    disabled:opacity-40"
                >
                  Chat with Document
                </button>

              </div>
            ))}

          </div>

          {documents.length === 0 && (
            <div className="bg-slate-900 border border-slate-800
              rounded-xl p-10 text-center">
              <p className="text-slate-300">
                No documents uploaded yet.
              </p>
              <p className="text-slate-500 text-sm mt-2">
                Upload your first document to get started.
              </p>
            </div>
          )}

        </section>

      </main>
    </div>
  );
}
