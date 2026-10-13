import { NextResponse } from "next/server";
import { z } from "zod";

import { runSqlTrainerQuery } from "@/server/services/sql-trainer-service";

const requestSchema = z.object({
  exerciseId: z.string().min(1),
  query: z.string().max(5_000),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Некоректний запит." }, { status: 400 });
  }

  try {
    return NextResponse.json(runSqlTrainerQuery(parsed.data.exerciseId, parsed.data.query));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не вдалося виконати SQL-запит." },
      { status: 400 }
    );
  }
}
