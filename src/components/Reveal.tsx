"use client";

import { useEntrance } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useRef } from "react";

// Slides content up into place the first time it scrolls into view. Content
// already on screen at load, and everything without JavaScript, stays visible.
export default function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const state = useEntrance(ref);

  return (
    <div
      ref={ref}
      style={state === "shown" ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        state === "hidden" && "translate-y-8 opacity-0",
        state === "shown" && "translate-y-0 opacity-100 transition-all duration-700 ease-out",
        className,
      )}
    >
      {children}
    </div>
  );
}
