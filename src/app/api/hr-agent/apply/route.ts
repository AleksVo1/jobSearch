import { getHrAgentLanguage, hrAgentTranslator } from "@/features/hr-agent/i18n";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateLatestResumeBuilderDraft, getResumeBuilderDocumentById, saveResumeBuilderDraft } from "@/server/services/resume-builder-service";

const schema = z.object({
  documentId: z.string().uuid().optional(),
  linkedinUrl: z.string().trim().max(500).refine(value => !value || /^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9_%\-]+\/?$/.test(value), "Вкажіть URL профілю LinkedIn.").optional(),
  summary: z.string().trim().min(1).max(6000).optional(),
}).refine(value => value.linkedinUrl !== undefined || value.summary !== undefined);

export async function POST(request: Request) {
  const t = hrAgentTranslator(getHrAgentLanguage(new URL(request.url).searchParams.get("language")));
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("Перевірте посилання LinkedIn або короткий профіль.") }, { status: 400 });
  try {
    if (parsed.data.summary && !parsed.data.documentId) return NextResponse.json({ error: t("Оберіть резюме для оновлення.") }, { status: 400 });
    const draft = parsed.data.documentId ? await getResumeBuilderDocumentById(parsed.data.documentId) : await getOrCreateLatestResumeBuilderDraft();
    if (!draft?.activeVersion) return NextResponse.json({ error: t("Спочатку створіть резюме у конструкторі.") }, { status: 409 });
    const data = structuredClone(draft.activeVersion.data);
    if (parsed.data.linkedinUrl !== undefined) data.personalInfo.linkedin = parsed.data.linkedinUrl;
    if (parsed.data.summary !== undefined) data.summary = parsed.data.summary;
    const saved = await saveResumeBuilderDraft({ documentId: draft.document.id, data, versionName: "HR Agent: reviewed update" });
    if (!saved) throw new Error("Save failed");
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: t("Не вдалося зберегти зміни в конструкторі.") }, { status: 503 });
  }
}
