import { NextResponse } from "next/server";

import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
import { duplicateResumeBuilderDocument } from "@/server/services/resume-builder-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/[id]/duplicate",
    limit: 30,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

  try {
    const document = await duplicateResumeBuilderDocument(id);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to duplicate resume builder document.",
      },
      { status: 400 }
    );
  }
}
