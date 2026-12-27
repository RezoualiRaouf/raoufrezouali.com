"use client";

import { useEntrance } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Laptop, Server, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import Figure from "./Figure";

type Packet = {
  name: string;
  from: "server" | "client";
  /** Milliseconds after the request. */
  at: number;
};

// The third request on one connection, captured on the test PC.
const BEFORE: Packet[] = [
  { name: "Request", from: "client", at: 0 },
  { name: "Header", from: "server", at: 0.08 },
  { name: "ACK", from: "client", at: 43.92 },
  { name: "Page", from: "server", at: 43.95 },
];
const AFTER: Packet[] = [
  { name: "Request", from: "client", at: 0 },
  { name: "Header", from: "server", at: 0.05 },
  { name: "Page", from: "server", at: 0.08 },
  { name: "ACK", from: "client", at: 0.11 },
];
/** Between the header and the ACK. */
const WAIT = 43.84;

// The replay takes one step (in milliseconds) for each packet, and shows the
// wait this many times slower than it was.
const STEP = 450;
const SLOWER = 100;

const ms = (time: number) => `${time.toFixed(2)} ms`;
const after = (time: number) => ({ animationDelay: `${time}ms` });

/** Counts the wait up while it plays. */
function WaitClock({ playing }: { playing: boolean }) {
  const [waited, setWaited] = useState(playing ? 0 : WAIT);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now() + 2 * STEP;
    let frame = requestAnimationFrame(function tick(now) {
      const time = Math.min(Math.max((now - start) / SLOWER, 0), WAIT);
      setWaited(time);
      if (time < WAIT) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  return ms(waited);
}

function Host({ icon: Icon, name }: { icon: LucideIcon; name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-2.5 py-1.5 text-xs font-semibold sm:px-3 sm:text-sm">
      <Icon aria-hidden="true" className="hidden size-3.5 sm:block" />
      {name}
    </span>
  );
}

function Column({
  title,
  packets,
  waits = false,
  playing,
}: {
  title: string;
  packets: Packet[];
  /** Whether the server waits after the second packet. */
  waits?: boolean;
  playing: boolean;
}) {
  const startOf = (step: number) => step * STEP + (waits && step >= 2 ? WAIT * SLOWER : 0);
  const page = packets.find(({ name }) => name === "Page");

  return (
    <section>
      <h3 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">{title}</h3>
      <div className="relative mt-4">
        <span aria-hidden="true" className="absolute inset-y-4 left-4 w-0.5 bg-white/60 sm:left-5" />
        <span aria-hidden="true" className="absolute inset-y-4 right-4 w-0.5 bg-white/60 sm:right-5" />
        <div className="relative mb-2 flex justify-between">
          <Host icon={Server} name="Server" />
          <Host icon={Laptop} name="Client" />
        </div>

        <ol>
          {packets.map(({ name, from, at }, i) => {
            const right = from === "server";
            return (
              <Fragment key={name}>
                {waits && i === 2 && (
                  <li className="relative my-2 overflow-hidden rounded-2xl bg-white/25 p-2 text-foreground sm:p-3">
                    <span
                      aria-hidden="true"
                      className={cn("absolute inset-0 origin-top bg-highlight", playing && "animate-[grow-y_linear_both]")}
                      style={playing ? { ...after(startOf(1) + STEP), animationDuration: `${WAIT * SLOWER}ms` } : undefined}
                    />
                    <div className="relative text-[13px] font-medium leading-snug sm:text-[15px]">
                      <p className="mr-3 rounded-xl rounded-tl-none bg-white px-3 py-2 sm:mr-12">
                        I&apos;ll send the page when you confirm the header.
                      </p>
                      <p className="py-4 text-center text-[clamp(1.25rem,6vw,1.5rem)] font-semibold tabular-nums tracking-[-0.03em] sm:py-5 sm:text-4xl">
                        <WaitClock playing={playing} />
                      </p>
                      <p className="ml-3 rounded-xl rounded-br-none bg-white px-3 py-2 sm:ml-12">
                        I&apos;ll confirm it when I have something to send.
                      </p>
                    </div>
                  </li>
                )}
                <li className="relative flex h-16 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className={cn("absolute inset-x-[1.125rem] top-1/2 sm:inset-x-[1.375rem]", right ? "skew-y-2" : "-skew-y-2")}
                  >
                    <span
                      className={cn(
                        "relative block h-0.5 bg-white",
                        right ? "origin-left" : "origin-right",
                        playing && "animate-[grow-x_400ms_ease-out_both]",
                      )}
                      style={playing ? after(startOf(i)) : undefined}
                    >
                      <svg
                        viewBox="0 0 10 12"
                        className={cn(
                          "absolute top-1/2 h-3 w-2.5 -translate-y-1/2 fill-white",
                          right ? "right-0" : "left-0 -scale-x-100",
                        )}
                      >
                        <path d="M0 0L10 6L0 12Z" />
                      </svg>
                    </span>
                  </span>
                  <span
                    className={cn(
                      "relative flex flex-col items-center gap-x-2 rounded-xl bg-white px-2.5 py-1 text-[13px] leading-tight text-foreground sm:flex-row sm:px-3 sm:py-1.5 sm:text-sm",
                      playing && "duration-300 animate-in fade-in fill-mode-both",
                      playing && (right ? "slide-in-from-left-10" : "slide-in-from-right-10"),
                    )}
                    style={playing ? after(startOf(i)) : undefined}
                  >
                    <span className="font-semibold">
                      {name}
                      <span className="sr-only"> from the {from}</span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{ms(at)}</span>
                  </span>
                </li>
              </Fragment>
            );
          })}
        </ol>

        {page && (
          <p
            className={cn(
              "relative mt-2 rounded-2xl bg-foreground px-3 py-3 sm:px-5 sm:py-4",
              playing && "duration-300 animate-in fade-in zoom-in-95 fill-mode-both",
            )}
            style={playing ? after(startOf(packets.length)) : undefined}
          >
            <span className="block text-xs text-white/70 sm:text-sm">Page sent after</span>
            <span className="whitespace-nowrap text-[clamp(1.25rem,6vw,1.5rem)] font-semibold tracking-[-0.03em] sm:text-4xl">
              {ms(page.at)}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}

/** The same request before and after the fix, packet by packet. */
export default function PacketTrace() {
  const panel = useRef<HTMLDivElement>(null);
  const entrance = useEntrance(panel, "-35%");
  const [replays, setReplays] = useState(0);
  const playing = entrance === "shown" || replays > 0;

  return (
    <Figure
      caption="The third request on one connection, captured on the test PC. The wait plays 100 times slower than it was."
      onReplay={() => setReplays(replays + 1)}
    >
      <div
        ref={panel}
        className="relative -mx-3 overflow-hidden rounded-[2rem] bg-brand px-4 py-7 text-white sm:mx-0 sm:px-8 sm:py-9"
      >
        <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0" />
        <div
          key={replays}
          className={cn("relative grid grid-cols-2 items-start gap-4 sm:gap-10", entrance === "hidden" && "opacity-0")}
        >
          <Column title="Before" packets={BEFORE} waits playing={playing} />
          <Column title="After" packets={AFTER} playing={playing} />
        </div>
      </div>
    </Figure>
  );
}
