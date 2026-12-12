import { NextResponse } from "next/server";

import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
import { setActiveResumeBuilderDocument } from "@/server/services/resume-builder-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/[id]/set-active",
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
    const document = await setActiveResumeBuilderDocument(id);
    return NextResponse.json({ document });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to set active resume builder document.",
      },
      { status: 400 }
    );
  }
}
