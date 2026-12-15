import { hrCareerProfileInputSchema } from "@/features/hr-agent/copilot-schemas";
import { computeSalaryBenchmark } from "@/features/hr-agent/salary-benchmarks";
import { guardApiRoute } from "@/lib/security/api-guard";
import { handleHrCopilotError, hrJson, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import {
  getHrCareerProfile,
  getLiveVacancySalaryStats,
  upsertHrCareerProfile,
} from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:profile:get", limit: 60, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const language = resolveRequestLanguage(request);
  try {
    const profile = await getHrCareerProfile();
    const roleFamily = profile?.roleFamily ?? "fullstack";
    const seniority = profile?.targetSeniority ?? "middle";
    const englishLevel = profile?.englishLevel ?? "B2";
    const liveStats = await getLiveVacancySalaryStats(profile?.targetRole ?? "");
    const salaryBenchmark = computeSalaryBenchmark({ roleFamily, seniority, englishLevel, liveStats });
    return hrJson({ profile, salaryBenchmark });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}

export async function PUT(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:profile:put", limit: 30, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = hrCareerProfileInputSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Перевірте поля кар’єрного профілю." : "Check your career profile fields." }, 400);
  }
  try {
    const profile = await upsertHrCareerProfile(parsed.data);
    const liveStats = await getLiveVacancySalaryStats(profile.targetRole);
    const salaryBenchmark = computeSalaryBenchmark({
      roleFamily: profile.roleFamily,
      seniority: profile.targetSeniority,
      englishLevel: profile.englishLevel,
      liveStats,
    });
    return hrJson({ profile, salaryBenchmark });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
