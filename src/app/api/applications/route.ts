import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { applicationResponseStatuses } from "@/features/applications/constants";
import { itDomains, manualVacancySources, workFormats } from "@/features/vacancies/types";
import { guardApiRoute } from "@/lib/security/api-guard";
import {
  removeApplication,
  upsertApplication,
} from "@/server/services/application-service";
import { createManualVacancy, getVacancyById } from "@/server/services/vacancy-query-service";

const manualVacancySchema = z.object({
  title: z.string().trim().min(1).max(200),
  companyName: z.string().trim().min(1).max(200),
  vacancyUrl: z
    .string()
    .trim()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), "Only http(s) URLs are allowed.")
    .optional()
    .or(z.literal(""))
    .nullable(),
  source: z.enum(manualVacancySources).optional(),
  workFormat: z.enum(workFormats).optional(),
  itDomain: z.enum(itDomains).optional(),
  description: z.string().trim().max(4000).optional().or(z.literal("")).nullable(),
});

const applicationSchema = z.object({
  vacancyId: z.string().uuid().optional(),
  applicationDate: z.string().datetime(),
  responseStatus: z.enum(applicationResponseStatuses).optional(),
  responseDate: z.string().datetime().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  channel: z.enum(["job_board", "direct_outreach", "referral", "inbound"]).optional(),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
  manualVacancy: manualVacancySchema.optional(),
}).superRefine((value, context) => {
  if (!value.vacancyId && !value.manualVacancy) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "vacancyId or manualVacancy is required.",
      path: ["vacancyId"],
    });
  }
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

async function saveApplicationRequest(request: NextRequest) {
  const uk = new URL(request.url).searchParams.get("language") === "uk";
  const guardResponse = await guardApiRoute(request, {
    bucket: "applications:write",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: false,
  });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = applicationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: uk ? "Перевірте заповнені поля форми." : "Invalid request body." },
      { status: 400 },
    );
  }

  if (parsed.data.vacancyId && !await getVacancyById(parsed.data.vacancyId)) {
    return NextResponse.json(
      { error: uk ? "Вакансію не знайдено." : "Vacancy not found." },
      { status: 404 },
    );
  }

  const vacancyId = parsed.data.vacancyId
    ?? (await createManualVacancy({
      title: parsed.data.manualVacancy!.title,
      companyName: parsed.data.manualVacancy!.companyName,
      vacancyUrl: parsed.data.manualVacancy?.vacancyUrl || null,
      source: parsed.data.manualVacancy?.source,
      workFormat: parsed.data.manualVacancy?.workFormat,
      itDomain: parsed.data.manualVacancy?.itDomain,
      description: parsed.data.manualVacancy?.description || null,
    }))?.id;

  if (!vacancyId) {
    return NextResponse.json(
      {
        error: uk
          ? "Не вдалося створити вакансію для цього відгуку."
          : "Could not create the vacancy for this application.",
      },
      { status: 503 }
    );
  }

  const result = await upsertApplication({
    vacancyId,
    applicationDate: new Date(parsed.data.applicationDate),
    responseStatus: parsed.data.responseStatus ?? "no_response",
    responseDate: parsed.data.responseDate ? new Date(parsed.data.responseDate) : null,
    notes: parsed.data.notes ?? null,
    channel: parsed.data.channel,
    nextFollowUpAt: parsed.data.nextFollowUpAt === undefined ? undefined : parsed.data.nextFollowUpAt ? new Date(parsed.data.nextFollowUpAt) : null,
  });

  if (!result) {
    return NextResponse.json(
      {
        error: uk
          ? "Не вдалося зберегти відгук. Перевірте стан бази даних і повторіть спробу."
          : "Could not save the application yet. Check that the database migration is applied and try again.",
      },
      { status: 503 }
    );
  }

  revalidateApplicationPaths(vacancyId);
  return NextResponse.json({ application: result, match: null });
}

async function removeApplicationRequest(request: NextRequest) {
  const uk = new URL(request.url).searchParams.get("language") === "uk";
  const guardResponse = await guardApiRoute(request, {
    bucket: "applications:delete",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: false,
  });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: uk ? "Некоректний запит на видалення." : "Invalid request body." },
      { status: 400 },
    );
  }

  await removeApplication(parsed.data.vacancyId);
  revalidateApplicationPaths(parsed.data.vacancyId);
  return NextResponse.json({ success: true });
}

function failedApplicationWrite(request: NextRequest, error: unknown) {
  const uk = new URL(request.url).searchParams.get("language") === "uk";
  if (error instanceof Error && error.message === "APPLICATION_HISTORY_INVALID_DATE") return NextResponse.json({ code: "invalid_date", error: uk ? "Дата подачі не може бути пізнішою за вже зафіксований етап." : "The application date cannot be later than a recorded milestone." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ code: "source_unavailable", error: uk ? "Не вдалося зберегти зміни відгуку. Успіх не підтверджено; повторіть запит." : "Could not save the application changes. A successful write has not been confirmed; please retry." }, { status: 503, headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: NextRequest) {
  try { return await saveApplicationRequest(request); } catch (error) { return failedApplicationWrite(request, error); }
}
export async function DELETE(request: NextRequest) {
  try { return await removeApplicationRequest(request); } catch (error) { return failedApplicationWrite(request, error); }
}
