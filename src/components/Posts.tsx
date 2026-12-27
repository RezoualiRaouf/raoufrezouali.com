import type { Post } from "@/lib/schemas";
import { formatDate } from "@/lib/utils";
import Link from "next/link";

// Post rows in the style of the project rows: title, summary, date and topics.
export default function Posts({
  posts,
  headingLevel: Heading = "h3",
}: {
  posts: Post[];
  /** "h2" when the list sits directly under the page's h1. */
  headingLevel?: "h2" | "h3";
}) {
  return (
    <ul className="border-b">
      {posts.map((post) => (
        <li key={post.slug} className="group border-t py-8 first:border-t-0 md:py-10">
          <Heading className="max-w-3xl text-balance text-3xl font-semibold tracking-[-0.03em] transition-transform duration-500 ease-out group-hover:translate-x-2 motion-reduce:transform-none sm:text-4xl">
            <Link
              href={`/blog/${post.slug}`}
              data-cursor="Read"
              className="transition-colors group-hover:text-brand-strong"
            >
              {post.title}
            </Link>
          </Heading>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{post.summary}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time> · {post.tags.join(" · ")}
          </p>
        </li>
      ))}
    </ul>
  );
}
