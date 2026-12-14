export type ByteRange = { start: number; end: number };

// MP4 playback and seeking need single byte ranges, including Safari's 0-1
// probe. Only called for non-empty, allowlisted clips after the access check.
export function parseRange(header: string, size: number): ByteRange | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || !Number.isSafeInteger(size) || size < 1) return null;
  const [, from, to] = match;
  if (!from) {
    const length = Number(to);
    if (!Number.isSafeInteger(length) || length < 1) return null;
    return { start: Math.max(0, size - length), end: size - 1 };
  }

  const start = Number(from);
  const end = to ? Number(to) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) {
    return null;
  }
  return { start, end: Math.min(end, size - 1) };
}
