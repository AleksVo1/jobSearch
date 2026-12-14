export type DescriptionBlock = { kind: "heading" | "paragraph" | "list_item"; text: string };
export type PilotDescription =
  | { state: "complete"; blocks: DescriptionBlock[]; reason: null }
  | { state: "unavailable"; blocks: []; reason: "not_full" | "empty" | "unsupported_markup" | "too_large" };

const MAX_HTML_BYTES = 128 * 1024;
const MAX_TEXT_BYTES = 96 * 1024;
const MAX_BLOCKS = 240;

const ENTITIES = new Map<string, string>([
  ["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["nbsp", " "],
  ["ndash", "–"], ["mdash", "—"], ["hellip", "…"], ["bull", "•"], ["middot", "·"],
  ["lsquo", "‘"], ["rsquo", "’"], ["ldquo", "“"], ["rdquo", "”"], ["laquo", "«"], ["raquo", "»"],
  ["copy", "©"], ["reg", "®"], ["trade", "™"], ["euro", "€"], ["pound", "£"], ["yen", "¥"],
  ["eacute", "é"], ["Eacute", "É"], ["ouml", "ö"], ["uuml", "ü"], ["aacute", "á"],
]);
const RAW_HIDDEN = new Set(["script", "style", "iframe", "textarea", "xmp"]);
const HIDDEN = new Set(["template", "object", "svg", "math", "canvas", "video", "audio", "form", "noscript"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const BREAK = new Set(["address", "article", "aside", "blockquote", "br", "caption", "dd", "div", "dl", "dt", "figure",
  "figcaption", "footer", "header", "hr", "main", "ol", "p", "section", "table", "tbody", "td", "th", "thead", "tr", "ul"]);

function unavailable(reason: Extract<PilotDescription, { state: "unavailable" }>["reason"]): PilotDescription {
  return { state: "unavailable", blocks: [], reason };
}

function endOfTag(html: string, start: number): number {
  let quote = "";
  for (let index = start; index < html.length; index++) {
    const char = html[index];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === ">") return index + 1;
    else if (char === "<") return -1;
  }
  return -1;
}

function decode(value: string): string | null {
  let unsupported = false;
  const text = value.replace(/&(#(?:x[\da-f]{1,8}|\d{1,10})|[a-z][a-z\d]{1,31});/giu, (entity, key: string) => {
    if (!key.startsWith("#")) {
      const decoded = ENTITIES.get(key) ?? ENTITIES.get(key.toLowerCase());
      if (decoded !== undefined) return decoded;
    } else {
      const hex = key[1].toLowerCase() === "x";
      const point = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)) return String.fromCodePoint(point);
    }
    unsupported = true;
    return entity;
  });
  return unsupported ? null : text;
}

// Bounded text projection, not a general HTML sanitizer. No markup, attrs,
// scripts or embedded content are emitted. Ambiguous markup is never called full.
export function projectFullDescription(html: unknown, completeness: unknown): PilotDescription {
  if (completeness !== "full") return unavailable("not_full");
  if (typeof html !== "string") return unavailable("empty");
  if (html.length > MAX_HTML_BYTES) return unavailable("too_large");
  if (!html.trim()) return unavailable("empty");
  const encoder = new TextEncoder();
  if (encoder.encode(html).byteLength > MAX_HTML_BYTES) return unavailable("too_large");
  const blocks: DescriptionBlock[] = [];
  const hidden: string[] = [];
  const pieces: string[] = [];
  let kind: DescriptionBlock["kind"] = "paragraph";
  let outputBytes = 0;
  let pref = false;
  let issue: "unsupported_markup" | "too_large" | null = null;

  const flush = () => {
    if (!pieces.length || issue) return;
    const decoded = decode(pieces.join(""));
    pieces.length = 0;
    if (decoded === null) { issue = "unsupported_markup"; return; }
    const clean = decoded.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, "");
    const text = (pref ? clean : clean.replace(/\s+/gu, " ")).trim();
    if (!text) return;
    outputBytes += encoder.encode(text).byteLength;
    if (outputBytes > MAX_TEXT_BYTES || blocks.length >= MAX_BLOCKS) { issue = "too_large"; return; }
    blocks.push({ kind, text });
  };

  for (let cursor = 0; cursor < html.length && !issue;) {
    const next = html.indexOf("<", cursor);
    if (next < 0) {
      if (!hidden.length) pieces.push(html.slice(cursor));
      break;
    }
    if (!hidden.length && next > cursor) pieces.push(html.slice(cursor, next));
    if (html.startsWith("<!--", next)) {
      const close = html.indexOf("-->", next + 4);
      if (close < 0) return unavailable("unsupported_markup");
      cursor = close + 3;
      continue;
    }
    const possible = html.slice(next, next + 96);
    if (/^<!doctype(?:\s|>)/iu.test(possible)) {
      cursor = endOfTag(html, next + 2);
      if (cursor < 0) return unavailable("unsupported_markup");
      continue;
    }
    if (/^<[!?]/u.test(possible)) return unavailable("unsupported_markup");
    const match = /^<(\/?)([a-z][a-z\d:-]*)(?=[\s/>])/iu.exec(possible);
    if (!match) {
      // Numeric/comparison text may contain a literal '<'. A broken tag is ambiguous.
      if (/^<\/?[a-z]/iu.test(possible)) return unavailable("unsupported_markup");
      if (!hidden.length) pieces.push("<");
      cursor = next + 1;
      continue;
    }
    const end = endOfTag(html, next + match[0].length);
    if (end < 0) return unavailable("unsupported_markup");
    const name = match[2].toLowerCase();
    const closing = match[1] === "/";
    const selfClosing = /\/\s*>$/u.test(html.slice(next, end));
    cursor = end;

    if (!closing && RAW_HIDDEN.has(name)) {
      if (selfClosing) return unavailable("unsupported_markup");
      const ending = new RegExp(`</${name}\\s*>`, "giu");
      ending.lastIndex = end;
      if (!ending.test(html)) return unavailable("unsupported_markup");
      cursor = ending.lastIndex;
      continue;
    }
    if (HIDDEN.has(name)) {
      if (!closing && !selfClosing) hidden.push(name);
      else if (closing && hidden.at(-1) === name) hidden.pop();
      continue;
    }
    if (hidden.length) continue;

    if (/^h[1-6]$/u.test(name) || name === "li" || name === "pre") {
      flush();
      kind = closing || name === "pre" ? "paragraph" : name === "li" ? "list_item" : "heading";
      if (name === "pre") pref = !closing;
    } else if (BREAK.has(name)) {
      flush();
    } else if (VOID.has(name)) {
      continue;
    }
  }
  if (hidden.length) return unavailable("unsupported_markup");
  flush();
  if (issue) return unavailable(issue);
  return blocks.length ? { state: "complete", blocks, reason: null } : unavailable("empty");
}
