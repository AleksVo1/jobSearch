import { NextResponse } from "next/server";
import { analyzeHrAgent, getHrAgentContext, hrAgentInputSchema } from "@/server/services/hr-agent-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getHrAgentContext());
  } catch {
    return NextResponse.json({ error: "Не вдалося завантажити джерела HR Агента." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const parsed = hrAgentInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Некоректні дані." }, { status: 400 });
  }
  try {
    return NextResponse.json(await analyzeHrAgent(parsed.data));
  } catch (error) {
    if (error instanceof Error && error.message === "HR_VACANCY_NOT_FOUND") {
      return NextResponse.json({ error: "Обрану вакансію не знайдено." }, { status: 404 });
    }
    return NextResponse.json({ error: "Не вдалося виконати аналіз. Спробуйте ще раз." }, { status: 500 });
  }
}
