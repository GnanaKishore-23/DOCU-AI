import { FileText, MessageSquarePlus, Trash2 } from "lucide-react";
import type { Conversation, DocumentItem } from "../types";

interface SidebarProps {
  documents: DocumentItem[];
  selectedDocumentIds: number[];
  conversations: Conversation[];
  activeConversationId: number | null;
  onToggleDocument: (documentId: number) => void;
  onSelectConversation: (conversationId: number) => void;
  onDeleteConversation: (conversationId: number) => void;
  onNewChat: () => void;
}

export default function Sidebar({
  documents,
  selectedDocumentIds,
  conversations,
  activeConversationId,
  onToggleDocument,
  onSelectConversation,
  onDeleteConversation,
  onNewChat,
}: SidebarProps) {
  const readyDocuments = documents.filter((doc) => doc.status === "ready");

  return (
    <aside className="flex w-full flex-col border-b border-slate-800 bg-slate-900 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="border-b border-slate-800 p-4">
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="max-h-56 overflow-y-auto border-b border-slate-800 p-4 lg:max-h-64">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Selected Documents ({selectedDocumentIds.length})
          </h2>
        </div>

        {readyDocuments.length === 0 ? (
          <p className="text-xs text-slate-500">
            No processed documents available. Upload one on the Dashboard.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {readyDocuments.map((doc) => {
              const checked = selectedDocumentIds.includes(doc.id);
              return (
                <li key={doc.id}>
                  <label
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                      checked
                        ? "border-blue-500/60 bg-blue-500/10 text-blue-200"
                        : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDocument(doc.id)}
                      className="h-3.5 w-3.5 rounded border-slate-600 accent-blue-600"
                    />
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{doc.filename}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Conversations
        </h2>

        {conversations.length === 0 ? (
          <p className="text-xs text-slate-500">
            Your saved chat history will appear here.
          </p>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conversation) => {
              const isActive = conversation.id === activeConversationId;
              return (
                <li
                  key={conversation.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
                    isActive
                      ? "bg-slate-800 text-white"
                      : "text-slate-300 hover:bg-slate-800/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conversation.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {conversation.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conversation.id)}
                    aria-label={`Delete conversation ${conversation.title}`}
                    className="rounded p-1 text-slate-500 opacity-0 transition hover:bg-slate-700 hover:text-red-400 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
