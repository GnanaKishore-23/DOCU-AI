import { useRef, useState, type DragEvent } from "react";
import { FileUp, X } from "lucide-react";

const ACCEPTED_FILES = ".pdf,.docx,.pptx,.xlsx,.xls,.csv,.txt,.md";

interface FileUploadProps {
  files: File[];
  loading: boolean;
  error: string;
  success: string;
  onFilesChange: (files: File[]) => void;
  onUpload: () => void;
}

export default function FileUpload({
  files,
  loading,
  error,
  success,
  onFilesChange,
  onUpload,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const incoming = Array.from(fileList);
    const existingKeys = new Set(files.map((f) => `${f.name}-${f.size}`));
    const merged = [
      ...files,
      ...incoming.filter((f) => !existingKeys.has(`${f.name}-${f.size}`)),
    ];
    onFilesChange(merged);
  }

  function removeFile(index: number) {
    onFilesChange(files.filter((_, i) => i !== index));
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (loading) return;
    addFiles(event.dataTransfer.files);
  }

  function handleUploadClick() {
    onUpload();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <section className="mb-8 rounded-xl border border-slate-800 bg-slate-900 p-6 sm:p-7">
      <h3 className="mb-1 text-xl font-semibold text-white">Upload Documents</h3>
      <p className="mb-5 text-sm text-slate-400">
        Supports PDF, Word, PowerPoint, Excel, CSV, TXT, and Markdown files (up to
        20 MB each).
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!loading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
          isDragging
            ? "border-blue-500 bg-blue-500/10"
            : "border-slate-700 bg-slate-950/60 hover:border-slate-500"
        }`}
      >
        <FileUp className="mb-3 h-8 w-8 text-blue-400" />
        <p className="text-sm text-slate-300">
          Drag and drop files here, or{" "}
          <button
            type="button"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
            className="font-semibold text-blue-400 hover:text-blue-300 disabled:opacity-50"
          >
            browse from your device
          </button>
        </p>

        <input
          ref={inputRef}
          id="document-upload"
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          disabled={loading}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
      </div>

      {files.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Selected ({files.length})
          </p>
          <ul className="space-y-1.5">
            {files.map((file, index) => (
              <li
                key={`${file.name}-${file.size}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
              >
                <div className="min-w-0 truncate">
                  <span className="text-blue-400">{file.name}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {formatSize(file.size)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => removeFile(index)}
                  aria-label={`Remove ${file.name}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleUploadClick}
          disabled={!files.length || loading}
          className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "Processing files..." : "Upload Files"}
        </button>

        {files.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => onFilesChange([])}
            className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-slate-800"
          >
            Clear selection
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 whitespace-pre-wrap rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-4 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400">
          {success}
        </div>
      )}
    </section>
  );
}
