import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Message } from "../types";
import SourceCitation from "./SourceCitation";

interface MessageBubbleProps {
  message: Message;
  isStreaming?: boolean;
}

export default function MessageBubble({
  message,
  isStreaming = false,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable in insecure contexts.
    }
  }

  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
      <div
        className={`group relative max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-blue-600 text-white"
            : "border border-slate-800 bg-slate-800/90 text-slate-100"
        }`}
      >
        <p className="whitespace-pre-wrap break-words">
          {message.content || (isStreaming ? "Preparing answer..." : "")}
          {isStreaming && message.content && (
            <span className="ml-1 inline-block animate-pulse text-blue-400">
              ▍
            </span>
          )}
        </p>

        {!isUser && message.content && !isStreaming && (
          <button
            type="button"
            onClick={handleCopy}
            title="Copy answer"
            className="mt-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 opacity-70 transition hover:bg-slate-700 hover:text-white group-hover:opacity-100"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-green-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy
              </>
            )}
          </button>
        )}
      </div>

      {!isUser && message.sources && message.sources.length > 0 && (
        <div className="mt-2 w-full max-w-3xl space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Sources ({message.sources.length})
          </p>
          {message.sources.map((source, idx) => (
            <SourceCitation
              key={`${source.document_id}-${source.page}-${idx}`}
              source={source}
              index={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}
