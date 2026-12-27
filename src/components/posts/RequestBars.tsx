"use client";

import { useEntrance } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useRef } from "react";
import Figure from "./Figure";

// The middle one of three runs each, counted after a start phase of 4 seconds.
// "After" is the old server with only TCP_NODELAY added.
const RESULTS = [
  { label: "Before", requests: 2162, color: "bg-highlight" },
  { label: "After", requests: 103242, color: "bg-brand" },
];
const MOST = Math.max(...RESULTS.map(({ requests }) => requests));

/** The result of the post at a glance: two bars on one scale. */
export default function RequestBars() {
  const list = useRef<HTMLDListElement>(null);
  const entrance = useEntrance(list, "-20%");

  return (
    <Figure caption="Requests a second, with 96 connections that each ask again as soon as they have an answer. The middle one of three runs. Both bars have the same scale.">
      <dl ref={list} className="grid gap-8">
        {RESULTS.map(({ label, requests, color }) => (
          <div key={label}>
            <dt className="font-medium">{label}</dt>
            <dd>
              <span className="block text-5xl font-semibold tracking-[-0.045em] sm:text-6xl">
                {requests.toLocaleString("en-US")}
              </span>
              <span
                aria-hidden="true"
                style={{ width: `${(requests / MOST) * 100}%` }}
                className={cn(
                  "mt-3 block h-6 origin-left rounded-r",
                  color,
                  entrance === "hidden" && "scale-x-0",
                  entrance === "shown" && "animate-[grow-x_1.6s_cubic-bezier(0.2,0.7,0.2,1)_both]",
                )}
              />
            </dd>
          </div>
        ))}
      </dl>
    </Figure>
  );
}
