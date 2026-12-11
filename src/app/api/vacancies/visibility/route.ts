import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hideVacancy, unhideVacancy } from "@/server/services/vacancy-library-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

const schema = z.object({ vacancyId: z.string().uuid() });

async function updateVisibility(request: NextRequest, hidden: boolean) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid vacancy ID." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  if (!await getVacancyById(parsed.data.vacancyId)) return NextResponse.json({ error: "Vacancy not found." }, { status: 404 });

  if (hidden) await hideVacancy(parsed.data.vacancyId);
  else await unhideVacancy(parsed.data.vacancyId);

  revalidatePath("/vacancies");
  revalidatePath("/hidden");
  revalidatePath(`/vacancies/${parsed.data.vacancyId}`);
  return NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  return updateVisibility(request, true);
}

export async function DELETE(request: NextRequest) {
  return updateVisibility(request, false);
}
