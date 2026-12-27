import { getPost, getPosts } from "@/lib/posts";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { readFile } from "fs/promises";
import { ImageResponse } from "next/og";
import path from "path";

export const alt = `A post by ${SITE_NAME}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Same values as --brand and --highlight in globals.css.
const BLUE = "#0099ff";
const ORANGE = "#ff5a1f";
const GRID = 60;

export function generateStaticParams() {
  return getPosts().map(({ slug }) => ({ slug }));
}

const font = (file: string) => readFile(path.join(process.cwd(), "src/assets/fonts", file));

// Link preview card of a post: its title over the site's cable.
export default async function PostImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return new Response(null, { status: 404 });
  const [semibold, serif] = await Promise.all([
    font("inter-latin-600-normal.woff"),
    font("instrument-serif-latin-400-italic.woff"),
  ]);
  const fontSize = post.title.length > 60 ? 84 : 104;
  // Accent words that follow each other stay on one line.
  const parts: { text: string; accent: boolean }[] = [];
  for (const word of post.title.split(" ")) {
    const accent = post.accent?.includes(word) ?? false;
    const last = parts.at(-1);
    if (accent && last?.accent) last.text += ` ${word}`;
    else parts.push({ text: word, accent });
  }

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: "76px 80px",
          background: BLUE,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.13) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.13) 1px, transparent 1px)",
          backgroundSize: `${GRID}px ${GRID}px`,
          color: "white",
          fontFamily: "Inter",
          fontWeight: 600,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", fontSize, lineHeight: 0.98 }}>
          {parts.map(({ text, accent }, i) => (
            <span
              key={i}
              style={{
                marginRight: fontSize * 0.2,
                ...(accent
                  ? { fontFamily: "Instrument Serif", fontWeight: 400, fontSize: fontSize * 1.08 }
                  : { letterSpacing: "-0.045em" }),
              }}
            >
              {text}
            </span>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: "auto", marginBottom: 74, fontSize: 28 }}>
          {SITE_NAME} · {new URL(SITE_URL).hostname}
        </div>
        {/* The cable and its RJ45 plug, as in src/components/Plug.tsx. */}
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d="M-20 560H1000" stroke={ORANGE} strokeWidth="16" fill="none" />
          <g transform="translate(1000 560) scale(2.4)">
            <path d="M0 -5 L10 -8 L10 8 L0 5 Z" fill={ORANGE} />
            <rect x="10" y="-10" width="26" height="20" rx="2.5" fill="#fff" stroke={ORANGE} strokeWidth="2" />
            <path
              d="M33 -10 L18 -15.5 L16 -14 L28 -10 Z"
              fill="#fff"
              stroke={ORANGE}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: semibold, weight: 600 },
        { name: "Instrument Serif", data: serif, weight: 400 },
      ],
    },
  );
}
