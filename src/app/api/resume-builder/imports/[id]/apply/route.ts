import { NextResponse } from "next/server";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import {
  applyParsedResumeBuilderImport,
  applyResumeBuilderImport,
} from "@/server/services/resume-builder-import-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = (await request.json().catch(() => null)) as
      | {
          documentId?: string;
          parsedJson?: unknown;
        }
      | null;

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
