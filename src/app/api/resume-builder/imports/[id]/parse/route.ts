import { NextResponse } from "next/server";

import { parseResumeBuilderImport } from "@/server/services/resume-builder-import-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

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
