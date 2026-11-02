import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { applicationMilestoneInputSchema } from "@/features/applications/pipeline";
import { readBoundedHrRequestBody } from "@/features/hr-agent/recruiting";
import { ensureApplicationsSchema } from "@/server/services/application-service";
import { recordApplicationMilestone } from "@/server/services/application-history-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  let en = new URL(request.url).searchParams.get("language") === "en";
  const reply = (code: string, status: number, uk: string, english: string) => NextResponse.json({ code, error: en ? english : uk }, { status, headers: { "Cache-Control": "no-store" } });
  const id = z.string().uuid().safeParse((await context.params).id);
  if (!id.success) return reply("invalid_input",400,"Некоректний ID відгуку.","Invalid application ID.");
  let raw;
  try { raw = await readBoundedHrRequestBody(request,16 * 1024); } catch { return reply("invalid_input",400,"Не вдалося прочитати запит.","Could not read the request."); }
  if (raw === null) return reply("too_large",413,"Запит завеликий.","The request is too large.");
  let body;
  try { body=JSON.parse(raw); } catch { return reply("invalid_input",400,"Некоректний JSON запиту.","Invalid JSON request."); }
  if (body && typeof body === "object" && "language" in body) en = body.language === "en";
  const parsed = applicationMilestoneInputSchema.safeParse(body && typeof body === "object" ? { ...body, ...("language" in body ? {} : { language:en ? "en" : "uk" }) } : body);
  if (!parsed.success) return reply("invalid_input",400,"Оберіть етап, дату та підтвердьте, що подія вже відбулася.","Choose a stage and date, and confirm that the event has already happened.");
  try {
    await ensureApplicationsSchema();
    const result = await recordApplicationMilestone(id.data,parsed.data);
    revalidatePath("/applications");
    return NextResponse.json(result,{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    const code=error instanceof Error ? error.message : "";
    if (code==="APPLICATION_HISTORY_NOT_FOUND") return reply("not_found",404,"Відгук не знайдено.","Application not found.");
    if (code==="APPLICATION_HISTORY_CONFLICT") return reply("conflict",409,"Цей запит уже використано для іншої події. Оновіть дані.","This request was already used for another event. Reload the data.");
    if (code==="APPLICATION_HISTORY_INVALID_DATE") return reply("invalid_date",400,"Дата має бути не раніше подачі та не пізніше поточного моменту.","The event date must be on or after the application and cannot be in the future.");
    return reply("source_unavailable",503,"Не вдалося зберегти етап. Успіх не підтверджено; повторіть запит.","Could not save this stage. A successful save has not been confirmed; please retry.");
  }
}
