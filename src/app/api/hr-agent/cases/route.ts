import { NextResponse } from "next/server";
import { z } from "zod";

import { CASE_REQUEST_MAX_BYTES, caseInputSchema } from "@/features/hr-agent/cases";
import { createHrUserCase, listHrUserCases } from "@/server/services/hr-agent-case-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const requestSchema = caseInputSchema.extend({ language: z.enum(["uk", "en"]).optional() });

function isEnglish(request: Request, body?: unknown) {
  const language = new URL(request.url).searchParams.get("language");
  return language === "en" || (language !== "uk" && !!body && typeof body === "object" && "language" in body && body.language === "en");
}
function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
async function readBody(request: Request) {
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
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function GET(request: Request) {
  try { return json({ cases: await listHrUserCases() }); }
  catch { return json({ error: isEnglish(request) ? "Could not load your case bank. Try again." : "Не вдалося завантажити Банк кейсів. Спробуйте ще раз." }, 500); }
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await readBody(request); }
  catch (error) {
    const oversized = error instanceof Error && error.message === "BODY_TOO_LARGE";
    return json({ error: isEnglish(request) ? oversized ? "The case is too large." : "Invalid JSON request." : oversized ? "Кейс перевищує допустимий розмір." : "Некоректний JSON запиту." }, oversized ? 413 : 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return json({ error: isEnglish(request, body) ? "Check the case fields: title, category, situation, personal action, actual result and up to 20 tags." : "Перевірте поля кейсу: назва, категорія, ситуація, особисті дії, реальний результат і до 20 тегів." }, 400);
  const { language: _language, ...input } = parsed.data;
  void _language;
  try { return json({ case: await createHrUserCase(input) }, 201); }
  catch { return json({ error: isEnglish(request, body) ? "Could not save your case. Your input has not been discarded; try again." : "Не вдалося зберегти кейс. Введені дані можна надіслати повторно." }, 500); }
}
