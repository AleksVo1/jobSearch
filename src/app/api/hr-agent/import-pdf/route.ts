import { NextResponse } from "next/server";
import { validateResumeFile } from "@/features/resume/schemas";
import { extractTextFromResumeFile } from "@/server/services/resume-text-extractor-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Оберіть PDF профілю LinkedIn." }, { status: 400 });
  }
  try {
    if (validateResumeFile(file) !== "pdf") {
      return NextResponse.json({ error: "Підтримується лише PDF до 2,5 МБ." }, { status: 400 });
    }
    const text = await extractTextFromResumeFile(file, "pdf");
    if (text.length > 30_000) {
      return NextResponse.json({ error: "Текст PDF перевищує 30 000 символів. Вставте потрібні розділи вручну." }, { status: 400 });
    }
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Не вдалося прочитати PDF. Вставте текст профілю вручну." }, { status: 400 });
  }
}
