import { RotateCcw } from "lucide-react";

/** A figure in a post, with its caption and, if it moves, a way to see it again. */
export default function Figure({
  caption,
  onReplay,
  children,
}: {
  caption: React.ReactNode;
  onReplay?: () => void;
  children: React.ReactNode;
}) {
  return (
    <figure className="not-prose my-12 text-foreground sm:my-14">
      {children}
      <div className="mt-4 flex flex-col items-start gap-x-8 gap-y-3 sm:flex-row sm:justify-between">
        <figcaption className="max-w-md text-sm leading-relaxed text-muted-foreground">{caption}</figcaption>
        {onReplay && (
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-foreground"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Play again
          </button>
        )}
      </div>
    </figure>
  );
}
