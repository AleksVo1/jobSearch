import { NextResponse } from "next/server";

import { parseResumeBuilderImport } from "@/server/services/resume-builder-import-service";

import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(_request, { bucket: "resume-builder/imports/[id]/parse", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid import id." }, { status: 400 });
  }

  try {
    const importRecord = await parseResumeBuilderImport(id);
    return NextResponse.json({ importRecord });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to parse import record.",
      },
      { status: 400 }
    );
  }
}
