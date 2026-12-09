import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { z } from "zod";

import { speakingRoles } from "@/features/english-learning/speaking";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { generatePersonalizedSpeakingQuestions } from "@/server/services/openai-service";
import { getSpeakingResumeContext } from "@/server/services/speaking-personalization-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const requestSchema = z.object({ roleId: z.string().trim().min(1).max(40) });

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:speaking-questions", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  if (!identity.authenticated) {
    return NextResponse.json(
      { code: "auth_required", error: "Увійдіть у профіль, щоб персоналізувати запитання." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  const role = parsed.success ? speakingRoles.find((item) => item.id === parsed.data.roleId) : null;
  if (!role) {
    return NextResponse.json(
      { code: "invalid_role", error: "Невідома роль для Speaking Studio." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const resumeContext = await getSpeakingResumeContext(identity.ownerKey);
    if (!resumeContext) {
      return NextResponse.json(
        { code: "resume_required", error: "Додайте або активуйте резюме, щоб створити персональні запитання." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
    const generated = await generatePersonalizedSpeakingQuestions({ role: role.title, resumeContext });
    return NextResponse.json(
      { ...generated.result },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Personalized speaking questions could not be generated", error);
    return NextResponse.json(
      { code: "generation_failed", error: "Не вдалося створити персональні запитання. Спробуйте пізніше." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
