import { createPrivateSourcePilotHandler, pilotJson, type PilotAccessDependencies } from "./handler";
import { parsePilotDetailKey, projectPilotDetail, type PilotDetailReader } from "./details";
import type { PilotSource } from "./types";

export function createSourcePilotDetailHandler(deps: PilotAccessDependencies & {
  readers?: Readonly<Partial<Record<PilotSource, PilotDetailReader>>>;
}) {
  return createPrivateSourcePilotHandler(deps, async ({ url, signal, now, onFailure }) => {
    const key = parsePilotDetailKey(url);
    if (!key) return pilotJson({ code: "invalid_detail_id" }, 400);
    onFailure((issue) => pilotJson({ code: issue === "timeout" ? "timeout" : "details_unavailable" }, 503));
    const reader = deps.readers?.[key.source];
    if (!reader) return pilotJson({ code: "details_unavailable", reason: "reader_not_configured" }, 503);
    const input = await reader(key, signal);
    if (signal.aborted) return pilotJson({ code: "request_aborted" }, 408);
    const receivedAt = now();
    const result = projectPilotDetail(key, input, receivedAt);
    const delay = "retryAt" in result && result.retryAt ? Math.ceil((Date.parse(result.retryAt) - receivedAt) / 1000) : 0;
    return pilotJson(result.body, result.status, delay > 0 ? { "Retry-After": String(delay) } : {});
  });
}
