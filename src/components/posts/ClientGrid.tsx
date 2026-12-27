"use client";

import { useEntrance } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useEffect, useId, useRef, useState } from "react";
import Figure from "./Figure";

const CLIENTS = 3000;
const COLUMNS = 100;
const ROWS = CLIENTS / COLUMNS;
const SECONDS = 30;

// Connections the server was serving, counted once a second while wrk kept
// 3,000 of them open.
const RUNS = [
  {
    label: "Before",
    places: 7,
    color: "text-highlight",
    served: [
      0, 177, 567, 949, 1116, 1242, 1298, 1332, 1374, 1387, 1397, 1399, 1405, 1405, 1425, 1465, 1474, 1496, 1496, 1496,
      1496, 1496, 1496, 1496, 1496, 1496, 1496, 1516, 1534, 1554, 1571,
    ],
  },
  {
    label: "After",
    places: 4096,
    color: "text-brand",
    served: [0, ...Array<number>(SECONDS).fill(CLIENTS)],
  },
];

const number = (n: number) => n.toLocaleString("en-US");

// The first n squares, row by row.
function area(n: number) {
  const rows = Math.floor(n / COLUMNS);
  return `M0 0H${COLUMNS}V${rows}H${n % COLUMNS}V${rows + 1}H0Z`;
}

// The gaps between the squares, drawn over the two areas. That way 3,000
// squares are three shapes, not 3,000.
const GAPS = [
  ...Array.from({ length: COLUMNS - 1 }, (_, x) => `M${x + 1} 0V${ROWS}`),
  ...Array.from({ length: ROWS - 1 }, (_, y) => `M0 ${y + 1}H${COLUMNS}`),
].join("");

/** 3,000 clients that connect at once, and how many of them get served. */
export default function ClientGrid() {
  const grids = useRef<HTMLDivElement>(null);
  const entrance = useEntrance(grids, "-35%");
  const slider = useId();
  const [second, setSecond] = useState(SECONDS);
  const [playing, setPlaying] = useState(false);

  // Wait at the start until the figure is on screen, then play it once.
  const [seen, setSeen] = useState(entrance);
  if (seen !== entrance) {
    setSeen(entrance);
    setSecond(0);
    setPlaying(entrance === "shown");
  }

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSecond((s) => Math.min(s + 1, SECONDS)), 200);
    return () => clearInterval(timer);
  }, [playing]);
  if (playing && second === SECONDS) setPlaying(false);

  return (
    <Figure
      caption={
        <>
          Every square is one client, and the coloured ones are being served. Counted once a second while{" "}
          <code>wrk</code> kept 3,000 connections open.
        </>
      }
      onReplay={() => {
        setSecond(0);
        setPlaying(true);
      }}
    >
      <div ref={grids} className="grid gap-8">
        {RUNS.map(({ label, places, color, served }) => (
          <div key={label}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6">
              <p className="font-medium">
                {label} <span className="font-normal text-muted-foreground">{number(places)} places in line</span>
              </p>
              <p className="tabular-nums text-muted-foreground">
                <span className="text-2xl font-semibold tracking-[-0.03em] text-foreground">{number(served[second])}</span>{" "}
                of {number(CLIENTS)} served
              </p>
            </div>
            <svg aria-hidden="true" viewBox={`0 0 ${COLUMNS} ${ROWS}`} className={`w-full ${color}`}>
              <path d={`M0 0H${COLUMNS}V${ROWS}H0Z`} className="fill-border" />
              <path d={area(served[second])} fill="currentColor" />
              <path
                d={GAPS}
                fill="none"
                className="stroke-background"
                vectorEffect="non-scaling-stroke"
                shapeRendering="crispEdges"
              />
            </svg>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-4">
        <label htmlFor={slider} className="w-20 shrink-0 text-sm font-medium tabular-nums">
          After {second} s
        </label>
        <input
          id={slider}
          type="range"
          min={0}
          max={SECONDS}
          value={second}
          aria-valuetext={`After ${second} seconds: ${RUNS.map((run) => `${run.label.toLowerCase()} ${number(run.served[second])}`).join(", ")} clients served`}
          onChange={(e) => {
            setPlaying(false);
            setSecond(e.target.valueAsNumber);
          }}
          // The line is thin, but the area that takes a touch is as high as the knob.
          style={{
            backgroundImage: `linear-gradient(90deg, hsl(var(--foreground)) ${(second / SECONDS) * 100}%, hsl(var(--border)) 0)`,
          }}
          className={cn(
            "h-6 w-full appearance-none rounded-full bg-transparent bg-[length:100%_4px] bg-center bg-no-repeat",
            "[&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-foreground",
            "[&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-foreground",
          )}
        />
      </div>
    </Figure>
  );
}
