import { useState } from "react";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import type { Source } from "../types";

interface SourceCitationProps {
  source: Source;
  index: number;
}

export default function SourceCitation({ source, index }: SourceCitationProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-900/80">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-blue-400 transition hover:bg-slate-800/60"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-medium">
            [{index + 1}] {source.filename}
          </span>
          <span className="shrink-0 text-slate-400">
            — {source.location_label || `Page ${source.page}`}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-800 px-3 py-2 text-xs leading-relaxed text-slate-300">
          <p className="whitespace-pre-wrap">{source.content}</p>
        </div>
      )}
    </div>
  );
}
