import { NextResponse } from "next/server";
import { getErrorChain } from "@/lib/db/errors";

function isDatabaseSchemaUnavailable(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) return false;

    const itemWithCode = item as Error & { code?: unknown };
    const message = item.message.toLowerCase();

    return (
      itemWithCode.code === "42P01" ||
      itemWithCode.code === "42703" ||
      itemWithCode.code === "42704" ||
      message.includes("does not exist") ||
      message.includes("database_url is not configured")
    );
  });
}

export function createQaRouteErrorResponse(
  error: unknown,
  fallbackMessage: string,
  status = 500
) {
  if (isDatabaseSchemaUnavailable(error)) {
    return NextResponse.json(
      {
        error: "База знань QA тимчасово недоступна: схема бази даних ще не застосована.",
        code: "database_schema_unavailable",
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      error: fallbackMessage,
    },
    { status }
  );
}
