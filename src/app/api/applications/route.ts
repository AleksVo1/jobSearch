import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { applicationResponseStatuses } from "@/features/applications/constants";
import {
  removeApplication,
  upsertApplication,
} from "@/server/services/application-service";

const applicationSchema = z.object({
  vacancyId: z.string().uuid(),
  applicationDate: z.string().datetime(),
  responseStatus: z.enum(applicationResponseStatuses).optional(),
  responseDate: z.string().datetime().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
});

const deleteSchema = z.object({
  vacancyId: z.string().uuid(),
});

function revalidateApplicationPaths(vacancyId: string) {
  revalidatePath("/vacancies");
  revalidatePath("/applications");
  revalidatePath("/hidden");
  revalidatePath(`/vacancies/${vacancyId}`);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = applicationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const result = await upsertApplication({
    vacancyId: parsed.data.vacancyId,
    applicationDate: new Date(parsed.data.applicationDate),
    responseStatus: parsed.data.responseStatus ?? "no_response",
    responseDate: parsed.data.responseDate ? new Date(parsed.data.responseDate) : null,
    notes: parsed.data.notes ?? null,
  });

  if (!result) {
    return NextResponse.json(
      {
        error:
          "Could not save the application yet. Check that the database migration is applied and try again.",
      },
      { status: 503 }
    );
  }

  revalidateApplicationPaths(parsed.data.vacancyId);
  return NextResponse.json({ application: result });
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  await removeApplication(parsed.data.vacancyId);
  revalidateApplicationPaths(parsed.data.vacancyId);
  return NextResponse.json({ success: true });
}
