import { cn } from "@/lib/utils";

type Group = { name: string; items: string[] };

// A colour dot per group, in the order of skills.json.
const DOTS = ["bg-brand", "bg-highlight", "bg-foreground/30", "bg-[#0b2545]"];

/** "Docker (familiar)" -> ["Docker", "familiar"]; other brackets stay in the label. */
function splitNote(item: string): [string, string | null] {
  const match = item.match(/^(.*?)\s*\((familiar|studying|training)\)$/i);
  return match ? [match[1], match[2].toLowerCase()] : [item, null];
}

// One row per group: the group name on the left, its tools on the right.
export default function Toolkit({ groups }: { groups: Group[] }) {
  return (
    <dl className="border-b">
      {groups.map((group, i) => (
        <div
          key={group.name}
          className="grid gap-x-10 gap-y-3 border-t py-6 first:border-t-0 sm:grid-cols-[15rem_1fr] sm:items-baseline"
        >
          <dt className="flex items-center gap-4 text-lg font-semibold tracking-tight">
            <span
              aria-hidden="true"
              data-cable="stop"
              className={cn("size-2.5 shrink-0 rounded-full", DOTS[i % DOTS.length])}
            />
            {group.name}
          </dt>
          {/* On phones the tools line up with the group name, which leaves the
              cable a clear, straight way down through the dots. */}
          <dd className="ml-[1.625rem] sm:ml-0">
            <ul className="flex flex-wrap gap-x-1.5 gap-y-2 sm:gap-x-2">
              {group.items.map((item) => {
                const [label, note] = splitNote(item);
                return (
                  <li key={item} className="rounded-full border px-2.5 py-1 text-sm text-foreground/85 sm:px-3">
                    {label}
                    {note && <span className="ml-1.5 text-muted-foreground">· {note}</span>}
                  </li>
                );
              })}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}
