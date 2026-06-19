import { NextResponse } from "next/server";

import { getResumeBuilderImportById } from "@/server/services/resume-builder-import-service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const importRecord = await getResumeBuilderImportById(id);

    if (!importRecord) {
      return NextResponse.json({ error: "Import record not found." }, { status: 404 });
    }

    return NextResponse.json({ importRecord });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load import record.",
      },
      { status: 400 }
    );
  }
}
