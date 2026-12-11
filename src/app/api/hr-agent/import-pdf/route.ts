import { getHrAgentLanguage, hrAgentTranslator } from "@/features/hr-agent/i18n";
import { NextResponse } from "next/server";
import { validateResumeFile } from "@/features/resume/schemas";
import { extractTextFromResumeFile } from "@/server/services/resume-text-extractor-service";

export const runtime = "nodejs";

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "hr-agent/import-pdf", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const t = hrAgentTranslator(getHrAgentLanguage(new URL(request.url).searchParams.get("language")));
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: t("Оберіть PDF профілю LinkedIn.") }, { status: 400 });
  }
  try {
    if (validateResumeFile(file) !== "pdf") {
      return NextResponse.json({ error: t("Підтримується лише PDF до 2,5 МБ.") }, { status: 400 });
    }
    const text = await extractTextFromResumeFile(file, "pdf");
    if (text.length > 30_000) {
      return NextResponse.json({ error: t("Текст PDF перевищує 30 000 символів. Вставте потрібні розділи вручну.") }, { status: 400 });
    }
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: t("Не вдалося прочитати PDF. Вставте текст профілю вручну.") }, { status: 400 });
  }
}
