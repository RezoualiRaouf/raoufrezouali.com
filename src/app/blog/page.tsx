import Posts from "@/components/Posts";
import PostsWithSearch from "@/components/PostsWithSearch";
import RevealText from "@/components/RevealText";
import { getPosts } from "@/lib/posts";
import type { Metadata } from "next";

// From this many posts on, the page gets a search box and sorting.
const SEARCH_FROM = 8;

export function generateMetadata(): Metadata {
  return {
    title: "Blog",
    description: "Notes and write-ups by Raouf Rezouali.",
    // An empty blog page stays out of search results (it is already left out
    // of the menu and the sitemap).
    ...(getPosts().length > 0 ? {} : { robots: { index: false, follow: true } }),
  };
}

export default function BlogPage() {
  const posts = getPosts();
  return (
    <article className="flex flex-col gap-14 py-16 sm:py-24">
      <RevealText
        as="h1"
        trigger="load"
        text="All writing."
        accent={["writing."]}
        className="display text-[clamp(3rem,8vw,6rem)]"
      />

      {posts.length === 0 ? (
        <p className="text-lg text-muted-foreground">No posts yet. Check back soon.</p>
      ) : posts.length < SEARCH_FROM ? (
        <Posts posts={posts} headingLevel="h2" />
      ) : (
        <PostsWithSearch posts={posts} />
      )}
    </article>
  );
}
