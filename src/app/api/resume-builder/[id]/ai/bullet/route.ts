import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { z } from "zod";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { generateResumeBuilderBulletRewrite } from "@/server/services/openai-service";

const requestSchema = z.object({ data: resumeBuilderDataSchema, experienceId: z.string().min(1), bulletIndex: z.number().int().nonnegative(), evidence: z.string().trim().max(1000).optional() });

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:rb-bullet", limit: 25, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  try {
    const input = requestSchema.parse(await request.json());
    const experience = input.data.workExperience.find((item) => item.id === input.experienceId);
    const bullet = experience?.bullets[input.bulletIndex];
    if (!experience || !bullet) return NextResponse.json({ error: "Experience bullet not found." }, { status: 404 });
    const result = await generateResumeBuilderBulletRewrite({ bullet, position: experience.position, company: experience.company, technologies: experience.technologies, evidence: input.evidence ?? "" });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not improve bullet." }, { status: 400 });
  }
}
