import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { answerHrMockInterviewTurn } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveRequestLanguage } from "@/server/services/hr-copilot-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const turnSchema = z.object({
  turnIndex: z.number().int().min(0).max(15),
  answer: z.string().trim().min(10).max(6000),
  inputMode: z.enum(["text", "voice"]).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-mock:turn", limit: 30, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  if (!z.string().uuid().safeParse(id).success) {
    return hrJson({ error: language === "uk" ? "Некоректний ID сесії." : "Invalid session ID." }, 400);
  }
  const parsed = turnSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Напишіть відповідь щонайменше з 10 символів." : "Write an answer of at least 10 characters." }, 400);
  }
  try {
    const result = await answerHrMockInterviewTurn({
      sessionId: id,
      turnIndex: parsed.data.turnIndex,
      answer: parsed.data.answer,
      inputMode: parsed.data.inputMode ?? "text",
    });
    return hrJson(result);
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
