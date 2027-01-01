import { useEffect, useRef } from "react";
import { Send, Square } from "lucide-react";
import type { Message } from "../types";
import MessageBubble from "./MessageBubble";

const SUGGESTIONS = [
  "Summarize the key takeaways from the selected documents.",
  "List any important dates, numbers, or action items.",
  "What conclusions or recommendations are mentioned?",
];

interface ChatWindowProps {
  messages: Message[];
  question: string;
  loading: boolean;
  error: string;
  selectedDocumentCount: number;
  onQuestionChange: (value: string) => void;
  onSend: (overrideQuestion?: string) => void;
  onStop?: () => void;
}

export default function ChatWindow({
  messages,
  question,
  loading,
  error,
  selectedDocumentCount,
  onQuestionChange,
  onSend,
  onStop,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {messages.length === 0 ? (
          <div className="mx-auto mt-12 max-w-xl text-center">
            <h2 className="text-2xl font-semibold text-white">
              Welcome to DOCU AI
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {selectedDocumentCount > 0
                ? `Ask anything across ${selectedDocumentCount} selected document${
                    selectedDocumentCount === 1 ? "" : "s"
                  }.`
                : "Select at least one processed document from the sidebar to begin."}
            </p>

            {selectedDocumentCount > 0 && (
              <div className="mt-6 flex flex-col gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={loading}
                    onClick={() => onSend(suggestion)}
                    className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-left text-sm text-slate-300 transition hover:border-blue-500/60 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((message, index) => (
            <MessageBubble
              key={message.id ?? `msg-${index}`}
              message={message}
              isStreaming={
                loading &&
                message.role === "assistant" &&
                index === messages.length - 1
              }
            />
          ))
        )}

        {error && (
          <div className="mx-auto max-w-3xl rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <footer className="border-t border-slate-800 bg-slate-950/90 p-4 sm:p-5">
        <div className="mx-auto flex max-w-4xl items-end gap-3">
          <textarea
            rows={1}
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            placeholder={
              selectedDocumentCount > 0
                ? "Ask something about your selected documents... (Shift+Enter for newline)"
                : "Select a document first..."
            }
            disabled={loading || selectedDocumentCount === 0}
            className="max-h-36 flex-1 resize-none rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
          />

          {loading && onStop ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition hover:bg-red-500"
            >
              <Square className="h-4 w-4" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSend()}
              disabled={
                loading || !question.trim() || selectedDocumentCount === 0
              }
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
