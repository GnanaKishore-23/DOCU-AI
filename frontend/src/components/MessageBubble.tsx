import { useState } from "react";
import { Check, Copy } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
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
            ? "border border-accent/60 bg-accent/20 text-white"
            : "border border-silver/20 bg-navy/50 text-white"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <div className="answer">
            <Markdown remarkPlugins={[remarkGfm]}>
              {message.content || (isStreaming ? "Preparing answer..." : "")}
            </Markdown>
          </div>
        )}
        {isStreaming && (
          <span className="scanning mt-2 block h-4 w-40 rounded bg-glow/5" aria-hidden="true" />
        )}

        {!isUser && message.content && !isStreaming && (
          <button
            type="button"
            onClick={handleCopy}
            title="Copy answer"
            className="mt-2 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-steel opacity-70 transition hover:bg-navy hover:text-white group-hover:opacity-100"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-glow" />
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
          <p className="text-[11px] font-semibold uppercase tracking-wide text-steel">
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