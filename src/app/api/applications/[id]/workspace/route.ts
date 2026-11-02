import { NextResponse } from "next/server";
import { z } from "zod";
import { getHrAgentLanguage } from "@/features/hr-agent/i18n";
import { getApplicationWorkspace } from "@/server/services/application-workspace-service";
import { HrSubmissionError } from "@/server/services/hr-agent-submission-service";
import { submissionError } from "@/server/services/hr-agent-submission-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const language = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  const parsed = z.string().uuid().safeParse((await context.params).id);
  if (!parsed.success) return submissionError(new HrSubmissionError("invalid_input"), language);
  try { return NextResponse.json({ workspace: await getApplicationWorkspace(parsed.data, language) }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return submissionError(error, language); }
}
