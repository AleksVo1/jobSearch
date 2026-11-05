import { NextResponse } from "next/server";

import {
  getCurrentAtsCheckForResume,
  runAtsCheckForResume,
} from "@/server/services/ats-check-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const atsCheck = await getCurrentAtsCheckForResume(id);

    if (!atsCheck) {
      return NextResponse.json({ atsCheck: null }, { status: 404 });
    }

    return NextResponse.json({ atsCheck });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not load ATS check.",
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const force = new URL(request.url).searchParams.get("force") === "1";
    const atsCheck = await runAtsCheckForResume(id, undefined, force);
    return NextResponse.json({ atsCheck, checkedAt: new Date().toISOString() });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not run ATS check.",
      },
      { status: 500 }
    );
  }
}
