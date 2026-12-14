import type { PilotJob, PilotScope, PilotSource } from "./types";
import { himalayasDetailsId, jobicyId, projectPilotResult } from "./project";
import { projectFullDescription, type PilotDescription } from "./description";

type Selector =
  | { provider: "jobicy"; kind: "numeric"; id: string }
  | { provider: "himalayas"; kind: "guid"; id: string }
  | { provider: "himalayas"; kind: "slugs"; company: string; job: string };
export interface PilotDetailKey {
  readonly source: PilotSource;
  readonly detailsId: string;
  readonly selector: Readonly<Selector>;
}
export type PilotDetailReader = (input: PilotDetailKey, signal: AbortSignal) => Promise<unknown>;
export interface PilotJobDetail {
  version: 1;
  source: PilotSource;
  detailsId: string;
  job: PilotJob;
  description: PilotDescription;
}
export type PilotDetailResult =
  | { status: 200; body: PilotJobDetail }
  | { status: 404 | 429 | 503; body: { code: string }; retryAt?: string };

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function parsePilotDetailKey(url: URL): PilotDetailKey | null {
  if (url.search.length > 512 || url.searchParams.getAll("source").length !== 1 ||
      url.searchParams.getAll("id").length !== 1 || [...url.searchParams.keys()].some((key) => key !== "id" && key !== "source")) return null;
  const source = url.searchParams.get("source");
  const id = url.searchParams.get("id");
  if (source === "jobicy" && jobicyId(id)) {
    return Object.freeze({ source, detailsId: id, selector: Object.freeze({ provider: source, kind: "numeric", id }) });
  }
  if (source !== "himalayas" || !id) return null;
  const guid = /^id~([a-z0-9_-][a-z0-9_.:-]{0,127})$/iu.exec(id);
  if (guid) return Object.freeze({
    source, detailsId: id, selector: Object.freeze({ provider: source, kind: "guid", id: guid[1] }),
  });
  const slugs = /^slug~([a-z0-9-]{1,90})~([a-z0-9-]{1,140})$/iu.exec(id);
  return slugs ? Object.freeze({
    source, detailsId: id, selector: Object.freeze({ provider: source, kind: "slugs", company: slugs[1], job: slugs[2] }),
  }) : null;
}

function projectDetailMetadata(key: PilotDetailKey, value: Record<string, unknown>, now: number) {
  const scope: PilotScope = { source: key.source, country: "UA", filter: "qa" };
  const fetchedAt = new Date(now).toISOString();
  const result = key.source === "jobicy"
    ? { fetchedAt, feed: { outcome: "complete", failure: null, records: [value.job] }, statuses: value.statuses }
    : { fetchedAt, status: "fresh", freshness: "network", reason: null, httpStatus: null, coverage: "empty_page",
      discarded: { invalid: 0 }, jobs: [value.job] };
  return projectPilotResult(scope, { scope, result }, now);
}

export function projectPilotDetail(key: PilotDetailKey, value: unknown, now: number): PilotDetailResult {
  if (!object(value) || value.source !== key.source || value.detailsId !== key.detailsId) {
    return { status: 503, body: { code: "details_unavailable" } };
  }
  if (value.state === "missing") return { status: 404, body: { code: "details_not_found" } };
  if (value.state === "closed" && value.evidence === "provider_confirmed_closed") {
    return { status: 404, body: { code: "closed" } };
  }
  if (value.state === "backoff") {
    const retry = typeof value.retryAt === "string" ? Date.parse(value.retryAt) : NaN;
    return { status: 429, body: { code: "backoff" },
      ...(Number.isFinite(retry) && retry > now ? { retryAt: new Date(retry).toISOString() } : {}) };
  }
  if (value.state !== "ready") return { status: 503, body: { code: "details_unavailable" } };
  if (!object(value.job)) return { status: 503, body: { code: "details_unavailable" } };
  const providerId = key.source === "jobicy" ? value.job.externalId :
    typeof value.job.providerId === "string" ? himalayasDetailsId(value.job.providerId) : null;
  if (providerId !== key.detailsId) return { status: 503, body: { code: "details_unavailable" } };
  const metadata = projectDetailMetadata(key, value, now);
  // Complete status evidence or the provider's known expiry suppressed this exact row.
  if (metadata.state === "empty") {
    return { status: 404, body: { code: key.source === "jobicy" ? "closed" : "expired" } };
  }
  const job = metadata.jobs[0];
  if (!job || job.detailsId !== key.detailsId) return { status: 503, body: { code: "details_unavailable" } };
  return {
    status: 200,
    body: {
      version: 1, source: key.source, detailsId: key.detailsId, job,
      description: projectFullDescription(value.descriptionHtml, value.descriptionCompleteness),
    },
  };
}
