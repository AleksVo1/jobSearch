import { NextResponse } from "next/server";
import { z } from "zod";

import { CASE_REQUEST_MAX_BYTES, caseInputSchema } from "@/features/hr-agent/cases";
import { deleteHrUserCase, updateHrUserCase } from "@/server/services/hr-agent-case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const requestSchema = caseInputSchema.partial().extend({ language: z.enum(["uk", "en"]).optional() }).refine(value => Object.keys(value).some(key => key !== "language"));
const deleteSchema = z.object({ language: z.enum(["uk", "en"]).optional() }).strict();
type RouteContext = { params: Promise<{ id: string }> };

function isEnglish(request: Request, body?: unknown) {
  const language = new URL(request.url).searchParams.get("language");
  return language === "en" || (language !== "uk" && !!body && typeof body === "object" && "language" in body && body.language === "en");
}
function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
async function readBody(request: Request, allowEmpty = false) {
  if (Number(request.headers.get("content-length")) > CASE_REQUEST_MAX_BYTES) throw new Error("BODY_TOO_LARGE");
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > CASE_REQUEST_MAX_BYTES) { await reader.cancel(); throw new Error("BODY_TOO_LARGE"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const text = new TextDecoder().decode(bytes);
  if (allowEmpty && text.trim() === "") return {};
  return JSON.parse(text);
}
function badBody(request: Request, error: unknown) {
  const oversized = error instanceof Error && error.message === "BODY_TOO_LARGE";
  return json({ error: isEnglish(request) ? oversized ? "The case is too large." : "Invalid JSON request." : oversized ? "Кейс перевищує допустимий розмір." : "Некоректний JSON запиту." }, oversized ? 413 : 400);
}

export async function PATCH(request: Request, context: RouteContext) {
  const id = z.string().uuid().safeParse((await context.params).id);
  if (!id.success) return json({ error: isEnglish(request) ? "Invalid case ID." : "Некоректний ID кейсу." }, 400);
  let body: unknown;
  try { body = await readBody(request); } catch (error) { return badBody(request, error); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return json({ error: isEnglish(request, body) ? "Check the case fields and provide at least one change." : "Перевірте поля кейсу та вкажіть хоча б одну зміну." }, 400);
  const { language: _language, ...input } = parsed.data;
  void _language;
  try {
    const item = await updateHrUserCase(id.data, input);
    if (!item) return json({ error: isEnglish(request, body) ? "Case not found." : "Кейс не знайдено." }, 404);
    return json({ case: item });
  } catch { return json({ error: isEnglish(request, body) ? "Could not update your case. Try again." : "Не вдалося оновити кейс. Спробуйте ще раз." }, 500); }
}

export async function DELETE(request: Request, context: RouteContext) {
  const id = z.string().uuid().safeParse((await context.params).id);
  if (!id.success) return json({ error: isEnglish(request) ? "Invalid case ID." : "Некоректний ID кейсу." }, 400);
  let body: unknown = {};
  if (request.body) {
    try { body = await readBody(request, true); } catch (error) { return badBody(request, error); }
    if (!deleteSchema.safeParse(body).success) return json({ error: isEnglish(request, body) ? "Invalid request." : "Некоректний запит." }, 400);
  }
  try {
    if (!await deleteHrUserCase(id.data)) return json({ error: isEnglish(request, body) ? "Case not found." : "Кейс не знайдено." }, 404);
    return json({ deleted: true });
  } catch { return json({ error: isEnglish(request, body) ? "Could not delete your case. Try again." : "Не вдалося видалити кейс. Спробуйте ще раз." }, 500); }
}
