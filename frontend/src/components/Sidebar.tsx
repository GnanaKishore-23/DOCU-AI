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
    <aside className="flex max-h-[42dvh] flex-col overflow-y-auto screen m-3 mb-0 lg:mb-3 lg:max-h-none lg:w-80 lg:shrink-0">
      <div className="border-b border-silver/15 p-4">
        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex w-full items-center justify-center gap-2 btn-primary rounded-lg px-4 py-2.5 text-sm"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="shrink-0 border-b border-silver/15 p-4 lg:max-h-64 lg:overflow-y-auto">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Selected Documents ({selectedDocumentIds.length})
          </h2>
        </div>

        {readyDocuments.length === 0 ? (
          <p className="text-xs text-steel">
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
                        ? "border-glow/60 bg-glow/10 text-ice"
                        : "border-silver/15 bg-screen-deep/60 text-silver hover:border-silver/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDocument(doc.id)}
                      className="h-3.5 w-3.5 rounded border-silver/30 accent-glow"
                    />
                    <FileText className="h-3.5 w-3.5 shrink-0 text-steel" />
                    <span className="truncate">{doc.filename}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 p-4 lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto">
        <h2 className="mb-2 text-sm font-semibold text-white">
          Conversations
        </h2>

        {conversations.length === 0 ? (
          <p className="text-xs text-steel">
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
                      ? "bg-navy text-white ring-1 ring-accent/50"
                      : "text-silver hover:bg-navy/60"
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
                    className="rounded p-1 text-steel transition hover:bg-screen-deep hover:text-red-400 lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover:opacity-100"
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