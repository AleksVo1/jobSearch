import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";

import { notFound, reviewHeaders } from "./access";
import { parseRange } from "./range";

// The files are not in public/. Keep output tracing scoped to the assets
// directory, and resolve routes only through this exact allowlist.
const assets = {
  "story-uk.mp4": "video/mp4",
  "story-en.mp4": "video/mp4",
  "story-uk.vtt": "text/vtt; charset=utf-8",
  "story-en.vtt": "text/vtt; charset=utf-8",
  "story-uk.jpg": "image/jpeg",
  "story-en.jpg": "image/jpeg",
  "mark.png": "image/png",
  "chevron.svg": "image/svg+xml",
  "OFL.txt": "text/plain; charset=utf-8",
  "display.woff": "font/woff",
  "text.woff": "font/woff",
  "landing.css": "text/css; charset=utf-8",
  "landing.js": "text/javascript; charset=utf-8",
  "contact.js": "text/javascript; charset=utf-8",
} as const;

export async function mediaResponse(request: Request, name: string) {
  const key = Object.keys(assets).find((file) => file === name);
  if (!key) return notFound();
  const type = assets[key as keyof typeof assets];
  const file = join(process.cwd(), "src/components/landing-preview/assets", key);
  const { size } = await stat(file);
  const headers = new Headers(reviewHeaders);
  headers.set("Content-Type", type);

  const video = type === "video/mp4";
  if (video) headers.set("Accept-Ranges", "bytes");
  const requested = video && request.method === "GET" ? request.headers.get("range") : null;
  const range = requested !== null ? parseRange(requested, size) : null;
  if (requested !== null && !range) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("Content-Length", String(range ? range.end - range.start + 1 : size));
  if (request.method === "HEAD") return new Response(null, { headers });

  const stream = createReadStream(file, { ...range, signal: request.signal });
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    status: range ? 206 : 200,
    headers,
  });
}

// The visible transcript comes from the same reviewed captions as the track;
// never read or serialize the MP4 while rendering the document.
export async function transcript(locale: "uk" | "en") {
  const path = join(process.cwd(), "src/components/landing-preview/assets", `story-${locale}.vtt`);
  const source = await readFile(path, "utf8");
  return source.trim().split(/\r?\n\r?\n/).slice(1).map((block) => {
    const [timing, ...lines] = block.split(/\r?\n/);
    return { time: timing.slice(3, 8), text: lines.join(" ") };
  });
}
