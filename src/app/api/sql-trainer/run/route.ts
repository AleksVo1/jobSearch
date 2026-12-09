import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { z } from "zod";

import { runSqlTrainerQuery } from "@/server/services/sql-trainer-service";

const requestSchema = z.object({
  exerciseId: z.string().min(1),
  query: z.string().max(5_000),
});

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "sql-trainer:run", limit: 60, windowMs: 60000, requireAuthIfConfigured: false });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    return NextResponse.json(runSqlTrainerQuery(parsed.data.exerciseId, parsed.data.query));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The SQL query could not be executed." },
      { status: 400 }
    );
  }
}
