import { NextResponse } from "next/server";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
import {
  applyParsedResumeBuilderImport,
  applyResumeBuilderImport,
} from "@/server/services/resume-builder-import-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/imports/[id]/apply",
    limit: 20,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await params;

  try {
    const body = (await request.json().catch(() => null)) as
      | {
          documentId?: string;
          parsedJson?: unknown;
        }
      | null;

    if (body?.documentId && body.parsedJson) {
      if (!isValidUuid(body.documentId)) {
        return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
      }
    } else if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid import id." }, { status: 400 });
    }

    const result =
      body?.documentId && body.parsedJson
        ? {
            importRecord: null,
            document: await applyParsedResumeBuilderImport({
              documentId: body.documentId,
              parsedJson: resumeBuilderDataSchema.parse(body.parsedJson),
            }),
          }
        : await applyResumeBuilderImport(id);

    return NextResponse.json({
      importRecord: result.importRecord,
      document: result.document,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to apply import.",
      },
      { status: 400 }
    );
  }
}
