import { cn } from "@/lib/utils";
import { MDXRemote, MDXRemoteProps } from "next-mdx-remote/rsc";
import { JSX } from "react";
import remarkGfm from "remark-gfm";
import { highlight } from "sugar-high";
import Counter from "./Counter";
import Mermaid from "./Mermaid";
import ClientGrid from "./posts/ClientGrid";
import PacketTrace from "./posts/PacketTrace";
import RequestBars from "./posts/RequestBars";
import {
  Table as UITable,
  TableBody as UITableBody,
  TableCell as UITableCell,
  TableHead as UITableHead,
  TableHeader as UITableHeader,
  TableRow as UITableRow,
} from "./ui/table";

/** `code` inside a sentence, or a whole block when it names its language. */
function Code({ className = "", children, ...props }: JSX.IntrinsicElements["code"]) {
  const language = className.replace("language-", "");
  const code = String(children);
  if (!language) return <code {...props}>{children}</code>;
  if (language === "mermaid") return <Mermaid chart={code.trim()} />;
  if (language === "console") return <Console text={code.trimEnd()} />;
  return <code {...props} dangerouslySetInnerHTML={{ __html: highlight(code) }} />;
}

/** Focusable, so that long lines can be scrolled with the keyboard. */
function Pre(props: JSX.IntrinsicElements["pre"]) {
  return <pre tabIndex={0} {...props} />;
}

/** A terminal: what was typed after "$ " stands out from what came back. */
function Console({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <code>
      {lines.map((line, i) => {
        const prompt = line.startsWith("$ ");
        // A command goes on in the next line after a backslash.
        const typed = prompt || lines[i - 1]?.endsWith("\\");
        return (
          <span key={i} className={cn("block", !typed && "text-white/60")}>
            {prompt && <span className="select-none text-highlight">$ </span>}
            {prompt ? line.slice(2) : line}
          </span>
        );
      })}
    </code>
  );
}

function Table({ className, ...props }: JSX.IntrinsicElements["table"]) {
  return (
    <div className="my-10">
      <UITable
        className={cn(
          "my-0 text-base tabular-nums [&_:is(td,th):first-child]:pl-0 [&_:is(td,th):last-child]:pr-0 [&_:is(td,th)]:px-3 [&_:is(td,th)]:py-3.5 [&_tr:hover]:bg-transparent",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function TableHeaderSection(props: JSX.IntrinsicElements["thead"]) {
  const { className, ...rest } = props;
  return (
    <UITableHeader
      {...rest}
      className={cn(
        "[&_th]:h-auto [&_th]:text-sm [&_th]:font-semibold [&_th]:text-foreground",
        className,
      )}
    />
  );
}

const components = {
  code: Code,
  pre: Pre,
  Counter,
  table: Table,
  thead: TableHeaderSection,
  tbody: UITableBody,
  th: UITableHead,
  td: UITableCell,
  tr: UITableRow,
  // Figures drawn for one post.
  ClientGrid,
  PacketTrace,
  RequestBars,
};

export default function MDXContent(
  props: JSX.IntrinsicAttributes & MDXRemoteProps,
) {
  const { components: componentsProp, options: optionsProp, ...rest } = props;

  const mergedComponents = {
    ...components,
    ...(componentsProp || {}),
  };

  const mergedOptions: MDXRemoteProps["options"] = {
    ...(optionsProp || {}),
    mdxOptions: {
      ...(optionsProp?.mdxOptions || {}),
      remarkPlugins: [
        remarkGfm,
        ...(optionsProp?.mdxOptions?.remarkPlugins || []),
      ],
    },
  };

  return (
    <MDXRemote
      {...rest}
      components={mergedComponents}
      options={mergedOptions}
    />
  );
}
