import postsData from "@/data/posts.json";
import { readFile } from "fs/promises";
import path from "path";
import { postsSchema, type Post } from "./schemas";

const WORDS_A_MINUTE = 200;

/** Every post, newest first. */
export function getPosts(): Post[] {
  return postsSchema
    .parse(postsData)
    .posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** One post with its text and how many minutes it takes to read. */
export async function getPost(slug: string) {
  const post = getPosts().find((p) => p.slug === slug);
  if (!post) return null;
  const text = await readFile(path.join(process.cwd(), "src/data/posts", `${slug}.mdx`), "utf-8");
  // Code and figures are looked at, not read word by word.
  const words = text.replace(/```[\s\S]*?```|<[^>]*>/g, "").match(/\S+/g)?.length ?? 0;
  return { ...post, text, minutes: Math.max(1, Math.round(words / WORDS_A_MINUTE)) };
}
