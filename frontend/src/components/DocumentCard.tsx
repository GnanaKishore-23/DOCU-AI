import { MessageSquare, Trash2 } from "lucide-react";
import type { DocumentItem } from "../types";

interface DocumentCardProps {
  document: DocumentItem;
  deleting?: boolean;
  onChat: (documentId: number) => void;
  onDelete: (document: DocumentItem) => void;
}

const STATUS_STYLES: Record<string, string> = {
  ready: "bg-green-900/70 text-green-300 border-green-700/50",
  failed: "bg-red-900/70 text-red-300 border-red-700/50",
  processing: "bg-yellow-900/70 text-yellow-300 border-yellow-700/50",
};

export default function DocumentCard({
  document: doc,
  deleting = false,
  onChat,
  onDelete,
}: DocumentCardProps) {
  const statusClass =
    STATUS_STYLES[doc.status] ||
    "bg-slate-800 text-slate-300 border-slate-700";

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-6 transition hover:border-blue-500/60">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h4 className="break-all font-semibold text-white">{doc.filename}</h4>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${statusClass}`}
          >
            {doc.status}
          </span>
        </div>

        <p className="mt-3 text-sm text-slate-400">
          {doc.pages} extracted unit{doc.pages === 1 ? "" : "s"}
        </p>

        {doc.created_at && (
          <p className="mt-1 text-xs text-slate-500">
            Added {new Date(doc.created_at).toLocaleDateString()}
          </p>
        )}
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChat(doc.id)}
          disabled={doc.status !== "ready" || deleting}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <MessageSquare className="h-4 w-4" />
          Chat
        </button>

        <button
          type="button"
          onClick={() => onDelete(doc)}
          disabled={deleting}
          aria-label={`Delete ${doc.filename}`}
          title="Delete document"
          className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
