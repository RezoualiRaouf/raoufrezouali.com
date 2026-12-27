#!/usr/bin/env node
// Renders the preview of the HTTP server project, a 14-second loop, into
// public/video/: http-server-threads.jpg (the still, which is also the first
// frame), http-server-threads.webm and http-server-threads.mp4.
// Usage: npm run http-server-preview              about 15 minutes on a good
//                                                 graphics card
//        npm run http-server-preview -- --draft   small and rough, three minutes
// Uses sharp, headless Chrome or Edge, ffmpeg, and Blender 4.5 or newer (set
// BLENDER to its path if it is not on the PATH).
//
// timeline.json says when things happen, film.py moves them and scene.py
// builds them. This file draws the words: the request tags, and the server's
// display.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadSharp } from "../logo.mjs";

const sharp = loadSharp();
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const draft = process.argv.includes("--draft");
const work = path.join(tmpdir(), draft ? "http-server-preview-draft" : "http-server-preview");
const out = draft ? work : path.join(root, "public", "video");

const film = JSON.parse(readFileSync(path.join(here, "timeline.json"), "utf8"));
const frames = film.length * film.fps;

const browser = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
]
  .filter(Boolean)
  .find((candidate) => existsSync(candidate));
if (!browser) {
  console.error("No Chrome or Edge binary found. Set CHROME_PATH and retry.");
  process.exit(1);
}

// Better to miss one of these now than after the render.
const blender = process.env.BLENDER ?? "blender";
for (const tool of ["ffmpeg", blender]) {
  if (spawnSync(tool, [tool === blender ? "--version" : "-version"]).error) {
    console.error(`${tool} not found. ${tool === blender ? "Set BLENDER to its path" : "Install it"} and retry.`);
    process.exit(1);
  }
}

rmSync(work, { recursive: true, force: true });
mkdirSync(path.join(work, "words"), { recursive: true });

// ---- The words ------------------------------------------------------------
// 100px here is 1 unit of the scene, drawn four times as large.

const SCALE = 4;
const font = (name) => pathToFileURL(path.join(root, "src", "assets", "fonts", `${name}.woff`)).href;
const css = `
  @font-face { font-family: Inter; font-weight: 500; src: url(${font("inter-latin-500-normal")}); }
  @font-face { font-family: Inter; font-weight: 600; src: url(${font("inter-latin-600-normal")}); }
  @font-face { font-family: "Instrument Serif"; font-style: italic; src: url(${font("instrument-serif-latin-400-italic")}); }
  * { margin: 0; box-sizing: border-box; }
  body { -webkit-font-smoothing: antialiased; white-space: pre; }
  .cell { position: absolute; overflow: hidden; }

  .tag { height: 112px; display: flex; align-items: center; justify-content: center; font: 600 56px/1 Inter; letter-spacing: -0.03em; }
  .request { background: #fff; color: #0e1015; }
  .request i { font-style: normal; font-weight: 500; color: #727684; margin-right: 15px; }
  .ok { background: #0e1015; color: #fff; }
  .refused { background: #db3b00; color: #fff; }

  .display { position: relative; height: 214px; background: #040508; }
  .display div { position: absolute; left: 0; right: 0; overflow: hidden; }
  .display span { position: absolute; }
  .number { top: 18px; height: 120px; font: 600 148px/120px Inter; letter-spacing: -0.05em; color: #fff; }
  .number span { left: 22px; }
  .number .long { left: 25px; top: 6px; font-size: 89px; font-feature-settings: "tnum"; }
  .label { bottom: 12px; height: 62px; font: italic 63px/62px "Instrument Serif"; letter-spacing: -0.01em; color: #a9dcff; }
  .label span { left: 26px; }
  .label .long { top: -7px; font-size: 48.5px; }
`;

/** Draws the cells ({ file, html, width }) in a grid on one page, and saves each as its own picture. */
async function draw(cells, columns, width, height) {
  const page = path.join(work, "words.html");
  const shot = path.join(work, "words.png");
  const at = (i) => [(i % columns) * width, Math.floor(i / columns) * height];
  const body = cells.map(({ html }, i) => `<div class="cell" style="left:${at(i)[0]}px;top:${at(i)[1]}px;width:${width}px;height:${height}px">${html}</div>`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}</style>${body.join("")}`);
  execFileSync(
    browser,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--hide-scrollbars",
      `--force-device-scale-factor=${SCALE}`,
      // A little taller than needed: the window can lose some height to its frame.
      `--window-size=${columns * width},${Math.ceil(cells.length / columns) * height + 160}`,
      `--user-data-dir=${path.join(work, "profile")}`,
      `--screenshot=${shot}`,
      pathToFileURL(page).href,
    ],
    { stdio: "ignore" },
  );
  await Promise.all(
    cells.map(({ file, width: own = width }, i) =>
      sharp(shot)
        .extract({ left: at(i)[0] * SCALE, top: at(i)[1] * SCALE, width: Math.round(own * SCALE), height: height * SCALE })
        .png()
        .toFile(path.join(work, "words", file)),
    ),
  );
}

// Each tag has the request on its front and the answer on its back.
const tags = film.requests.flatMap(({ path: asked, width }, i) => {
  const [answer, look] = asked.includes("..") ? ["403 Forbidden", "refused"] : ["200 OK", "ok"];
  const face = (side, kind, html) => ({ file: `tag${i}-${side}.png`, width: width * 100, html: `<div class="tag ${kind}" style="width:${width * 100}px">${html}</div>` });
  return [face("front", "request", `<i>GET</i>${asked}`), face("back", look, answer)];
});
await draw(tags, 2, 640, 112);

/** What the display shows on a frame. A new number or label pushes the old one up and out. */
function display(frame) {
  const t = frame / film.fps;
  const { count, refusal } = film;
  const steps = [
    ...[...film.threads].sort((a, b) => a - b).map((born, i) => [born, i + 1]),
    [refusal.cut + 0.05, film.threads.length - 1],
    [count.from, "count"],
    [count.until, 0],
  ].sort((a, b) => a[0] - b[0]);
  const step = steps.findLastIndex(([from]) => from <= t);
  const now = steps.at(step)[1];
  const before = steps.at(step === -1 ? -2 : step - 1)[1];
  const moved = step === -1 ? 1 : 1 - (1 - Math.min(1, (t - steps[step][0]) / 0.38)) ** 4;

  const rise = Math.min(1, Math.max(0, (t - count.from) / (count.to - count.from)));
  const counted = Math.round(count.requests * (1 - (1 - rise) ** 3)).toLocaleString("en-US");
  const number = (value) => (value === "count" ? `class="long">${counted}` : `>${value}`);
  const label = (value) => (value === "count" ? 'class="long">requests a second' : `>${value === 1 ? "thread" : "threads"}`);
  const roll = (what, height) => {
    const [from, to] = [what(before), what(now)];
    const line = (text, y) => `<span style="transform:translateY(${y}px)" ${text}</span>`;
    const still = moved === 1 || (what === label && from === to);
    return still ? line(to, 0) : line(from, -height * moved) + line(to, height * (1 - moved));
  };
  return `<div class="display"><div class="number">${roll(number, 120)}</div><div class="label">${roll(label, 62)}</div></div>`;
}

// Most frames show the same as the one before, so each picture is drawn once.
const files = new Map();
const shown = Array.from({ length: frames }, (_, frame) => {
  const html = display(frame);
  if (!files.has(html)) files.set(html, `display${String(frame).padStart(4, "0")}.png`);
  return files.get(html);
});
const displays = [...files].map(([html, file]) => ({ html, file }));
for (let i = 0; i < displays.length; i += 24) await draw(displays.slice(i, i + 24), 4, 334, 214);
writeFileSync(path.join(work, "words", "displays.json"), JSON.stringify(shown));

// ---- The film -------------------------------------------------------------

const run = (command, args) => execFileSync(command, args, { stdio: "inherit" });
run(blender, ["-b", "--factory-startup", "--python-exit-code", "1", "-P", path.join(here, "film.py"), "--", work, ...(draft ? ["640x400", "16"] : ["1280x800", "64"])]);

const input = ["-v", "error", "-y", "-framerate", String(film.fps), "-i", path.join(work, "frames", "%04d.png")];
const color = ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"];
// One key frame, at the start: the page only ever plays it from there.
const loop = ["-g", String(frames)];
const to = (extension) => path.join(out, `http-server-threads.${extension}`);
const vp9 = [...input, ...color, ...loop, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "52", "-row-mt", "1", "-tile-columns", "2", "-auto-alt-ref", "6", "-lag-in-frames", "25", "-passlogfile", path.join(work, "vp9")];

await sharp(path.join(work, "frames", "0000.png")).jpeg({ quality: 88, mozjpeg: true }).toFile(to("jpg"));
run("ffmpeg", [...vp9, "-pass", "1", "-speed", "4", "-f", "null", "-"]);
run("ffmpeg", [...vp9, "-pass", "2", "-speed", "1", to("webm")]);
run("ffmpeg", [...input, ...color, ...loop, "-c:v", "libx264", "-preset", "veryslow", "-tune", "animation", "-crf", "30", "-movflags", "+faststart", to("mp4")]);

rmSync(draft ? path.join(work, "frames") : work, { recursive: true, force: true }); // about 1 GB
console.log(`HTTP server preview written to ${out}`);
