import { getEnglishPracticeScope } from "@/lib/auth/english-practice-scope";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import { reserveVoicePilotAttempt } from "@/server/services/live-speaking-budget";
import { isLiveSpeakingPilot, liveSpeakingConfig } from "@/server/services/live-speaking-config";
import { liveResponse, runLiveTurn } from "@/server/services/live-speaking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 40;

export async function POST(request: Request) {
  const config = liveSpeakingConfig();
  if (!config) return liveResponse({ code: "disabled" }, 503);
  const host = request.headers.get("host");
  if (host !== config.host || new URL(request.url).origin !== config.origin ||
      request.headers.get("origin") !== config.origin ||
      (request.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") {
    return liveResponse({ code: "forbidden" }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json" ||
      (request.headers.get("content-encoding") ?? "identity") !== "identity") {
    return liveResponse({ code: "invalid" }, 415);
  }
  try {
    const identity = await getCurrentIdentity();
    if (!identity.authenticated || !identity.user?.id) return liveResponse({ code: "auth" }, 401);
    if (!isLiveSpeakingPilot(config, host, identity) ||
        request.headers.get("x-practice-scope") !== getEnglishPracticeScope(identity.ownerKey)) {
      return liveResponse({ code: "auth" }, 403);
    }
    const rejected = await guardApiRoute(request, {
      bucket: "english:live-speaking", limit: 8, windowMs: 60_000, requireAuthIfConfigured: true,
    });
    if (rejected) return rejected.status === 401
      ? liveResponse({ code: "auth" }, 401) : liveResponse({ code: "busy" }, 429);

    return await runLiveTurn(request, {
      account: config.account, token: config.token, owner: identity.user.id, transport: fetch,
      reserve: actor => reserveVoicePilotAttempt(config, actor),
    });
  } catch {
    return liveResponse({ code: "unavailable" }, 503);
  }
}
