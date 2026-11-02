import { NextResponse } from "next/server";
import { ensureApplicationsSchema } from "@/server/services/application-service";
import { getApplicationPipelineDiagnostics } from "@/server/services/application-history-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const en = new URL(request.url).searchParams.get("language") === "en";
  try {
    await ensureApplicationsSchema();
    return NextResponse.json({ diagnostics: await getApplicationPipelineDiagnostics() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ code: "source_unavailable", error: en ? "Application history could not be loaded. Conversion metrics are unavailable." : "Не вдалося завантажити історію відгуків. Конверсії недоступні." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
