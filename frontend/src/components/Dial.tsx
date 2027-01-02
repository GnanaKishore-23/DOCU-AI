import { ChevronLeft, ChevronRight } from "lucide-react";

interface DialProps {
  count: number;
  index: number;
  onChange: (index: number) => void;
}

export default function Dial({ count, index, onChange }: DialProps) {
  const disabled = count < 2;
  const angle = count > 1 ? -135 + (270 * index) / (count - 1) : 0;
  const step = (by: number) => onChange((index + by + count) % count);

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        disabled={disabled}
        onClick={() => step(1)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") step(1);
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown") step(-1);
          else return;
          e.preventDefault();
        }}
        aria-label="Next document"
        className="knob relative h-36 w-36 disabled:cursor-default sm:h-52 sm:w-52"
      >
        <span
          className="knob-cap absolute inset-[15%] block"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <span className="absolute left-1/2 top-2 h-8 w-2 -translate-x-1/2 rounded bg-accent" />
        </span>
      </button>

      <div className="flex items-center gap-3 text-sm font-bold">
        <button type="button" disabled={disabled} onClick={() => step(-1)} aria-label="Previous document" className="key p-1.5 disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-16 text-center tabular-nums">
          {count ? index + 1 : 0} of {count}
        </span>
        <button type="button" disabled={disabled} onClick={() => step(1)} aria-label="Next document" className="key p-1.5 disabled:opacity-40">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}