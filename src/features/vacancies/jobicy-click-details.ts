import { exactProviderHref, type PilotDescription, type PilotDescriptionBlock, type PilotSource, type PilotVisibleRow } from "./external-pilot-feed";
import { cachedJobicyModal } from "./jobicy-snapshot-view";

const detailsPath = "/api/sources/pilot/details";
const maxFence = BigInt("9223372036854775807");
const invalidText = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;

function record(input: unknown): Record<string, unknown> | null {
  return input !== null && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
}

export function jobicyClickDetailsKey(row: PilotVisibleRow, fence: string | null) {
  const job = row.job;
  if (row.freshness !== "current" || job.source !== "jobicy" || job.externalId !== job.detailsId ||
      !/^[1-9]\d{0,15}$/u.test(job.externalId) || !Number.isSafeInteger(Number(job.externalId)) ||
      !fence || !/^[1-9]\d{0,18}$/u.test(fence) || BigInt(fence) > maxFence ||
      job.attribution.url !== job.applicationLink || !exactProviderHref("jobicy", job.applicationLink, "action")) return null;
  return JSON.stringify([job.externalId, fence, job.applicationLink]);
}

function parseBlocks(input: unknown): PilotDescriptionBlock[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 240) return null;
  const output: PilotDescriptionBlock[] = [];
  const encoder = new TextEncoder();
  let bytes = 0;
  for (const value of input) {
    const entry = record(value);
    const kind = entry?.kind;
    const text = entry?.text;
    if ((kind !== "heading" && kind !== "paragraph" && kind !== "list_item") ||
        typeof text !== "string" || !text.trim() || text.length > 32_768 || invalidText.test(text)) return null;
    bytes += encoder.encode(text).byteLength;
    if (bytes > 96 * 1024) return null;
    output.push({ kind, text });
  }
  return output;
}

function readDescription(payload: unknown, row: PilotVisibleRow): PilotDescription | null {
  const result = record(payload);
  // The frozen success DTO has exactly these top-level keys. In particular,
  // a contradictory scope/fence claim is not an accepted alternate envelope.
  if (!result || Object.keys(result).some(key => !["kind", "row", "detail"].includes(key))) return null;
  const selected = record(result?.row);
  const selectedJob = record(selected?.job);
  const detail = record(result?.detail);
  const consistent = (job: Record<string, unknown> | null) => job?.source === "jobicy" &&
    job.externalId === row.job.externalId && job.sourceUrl === row.job.attribution.url &&
    job.applicationUrl === row.job.applicationLink;
  if (result?.kind !== "detail" || detail?.state !== "complete" ||
      (selected?.state !== "active" && selected?.state !== "unknown") ||
      !consistent(detail) || !consistent(selectedJob)) return null;
  const blocks = parseBlocks(detail.blocks);
  return blocks ? { state: "complete", blocks, reason: null } : null;
}

/** Passive on creation; only the existing Details-open handler invokes it. */
export function createJobicyClickDetails(
  row: PilotVisibleRow,
  fence: string | null,
  request: typeof fetch = (input, init) => fetch(input, init),
) {
  const valid = jobicyClickDetailsKey(row, fence);
  let complete: PilotDescription | null = null;
  return async (source: PilotSource, detailsId: string, signal: AbortSignal) => {
    const fallback = () => cachedJobicyModal(row, null, source, detailsId);
    if (!valid || !fence || signal.aborted || source !== "jobicy" || detailsId !== row.job.detailsId) return fallback();
    if (complete) return cachedJobicyModal(row, complete, source, detailsId);
    try {
      // The owner route binds this exact scope/fence to its current cached row,
      // rejects a changed fence, and doesn't echo it in a successful response.
      const query = new URLSearchParams({ source, id: detailsId, fence });
      const response = await request(`${detailsPath}?${query.toString()}`, {
        method: "GET", credentials: "same-origin", mode: "same-origin", cache: "no-store", redirect: "error", signal,
      });
      if (signal.aborted || response.status !== 200 || response.redirected) return fallback();
      const description = readDescription(await response.json(), row);
      if (!description || signal.aborted) return fallback();
      complete = description;
      return cachedJobicyModal(row, description, source, detailsId);
    } catch {
      return fallback();
    }
  };
}
