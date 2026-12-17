import { vacancySources } from "@/features/vacancies/types";
import { runSettingsSourceSync } from "@/app/settings/source-sync-service";
import { parseSourceSyncForm } from "@/app/settings/sync-summary";

export const runtime = "nodejs";
export const maxDuration = 300;

function response(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") !== "same-origin") {
    return response({ code: "same_origin_required" }, 403);
  }
  const source = parseSourceSyncForm(url.searchParams, vacancySources);
  if (!source) return response({ code: "invalid_source" }, 400);
  try {
    return response({ href: await runSettingsSourceSync(source) });
  } catch {
    return response({ code: "unconfirmed" }, 503);
  }
}
