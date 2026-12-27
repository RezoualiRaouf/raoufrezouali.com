import MDXContent from "@/components/MDXContent";
import RevealText from "@/components/RevealText";
import { getPost, getPosts } from "@/lib/posts";
import { SITE_NAME, SITE_TAGLINE, postJsonLd } from "@/lib/site";
import { formatDate } from "@/lib/utils";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type PostPageProps = {
  params: Promise<{ slug: string }>;
};

// Every post is built in advance; any other address is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getPosts().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary,
    authors: [{ name: SITE_NAME }],
    openGraph: {
      type: "article",
      url: "./",
      siteName: SITE_NAME,
      locale: "en_US",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      tags: post.tags,
    },
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const facts = [
    ["Published", <time key="date" dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>],
    ...(post.updatedAt
      ? [["Updated", <time key="update" dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>]]
      : []),
    ["Reading time", `${post.minutes} min`],
    ["Topics", post.tags.join(", ")],
  ];

  return (
    <article className="py-12 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(postJsonLd(post)) }}
      />

      <Link href="/blog" className="ulink inline-flex items-center gap-1.5 text-sm font-medium">
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        All writing
      </Link>
      <RevealText
        as="h1"
        trigger="load"
        text={post.title}
        accent={post.accent}
        stagger={45}
        className="display mt-8 max-w-4xl text-balance text-[clamp(2.75rem,7.4vw,5.5rem)]"
      />
      <p className="mt-8 max-w-2xl text-xl leading-relaxed text-muted-foreground motion-safe:animate-fade-up motion-safe:[animation-delay:450ms]">
        {post.summary}
      </p>

      {/* The facts stand beside the text on wide screens and above it on small ones. */}
      <div className="mt-12 grid gap-x-10 gap-y-10 border-t pt-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <dl className="flex flex-wrap gap-x-10 gap-y-5 lg:sticky lg:top-28 lg:flex-col lg:self-start">
          {facts.map(([term, value]) => (
            <div key={String(term)}>
              <dt className="eyebrow">{term}</dt>
              <dd className="mt-1 text-foreground/90">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="min-w-0 max-w-[42rem]">
          <div className="prose prose-lg max-w-none">
            <MDXContent source={post.text} />
          </div>

          <footer className="mt-16 border-t pt-8">
            <p className="text-lg leading-relaxed">
              I&apos;m <span className="font-semibold">{SITE_NAME}</span>, {SITE_TAGLINE}.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 font-medium">
              <Link href="/#contact" className="ulink inline-flex items-center gap-1">
                Let&apos;s talk
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
              <Link href="/#work" className="ulink inline-flex items-center gap-1">
                See my work
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </footer>
        </div>
      </div>
    </article>
  );
}
