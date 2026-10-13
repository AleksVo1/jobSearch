import { NextRequest, NextResponse } from "next/server";

import { getCronEnv } from "@/env";
import { JoobleApiError } from "@/server/connectors/jooble/client";
import { runJoobleSync } from "@/server/cron/run-jooble-sync";

function isAuthorized(request: NextRequest) {
  const secret = getCronEnv().CRON_SECRET;
  const bearer = request.headers.get("authorization");
  const cronHeader = request.headers.get("x-cron-secret");

  return bearer === `Bearer ${secret}` || cronHeader === secret;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    keywords?: string;
    location?: string;
    pages?: number;
    resultOnPage?: number;
  };

  try {
    const result = await runJoobleSync({
      keywords: body.keywords,
      location: body.location,
      pages: body.pages,
      resultOnPage: body.resultOnPage,
      triggerType: "cron",
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof JoobleApiError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status: error.status ?? 500 }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Jooble sync failed",
      },
      { status: 500 }
    );
  }
}

export const maxDuration = 300;
