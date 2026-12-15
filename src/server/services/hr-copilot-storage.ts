import { and, desc, eq, sql } from "drizzle-orm";

import {
  hrCareerProfileInputSchema,
  hrJobOfferInputSchema,
  type HrCareerProfile,
  type HrCareerProfileInput,
  type HrJobOffer,
  type HrJobOfferInput,
  type HrMockInterviewSession,
  type HrMockInterviewType,
  type HrMockSummary,
  type HrMockTurn,
  type HrSkillsGapReport,
} from "@/features/hr-agent/copilot-schemas";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { getDb } from "@/lib/db";
import { hrCareerProfiles, hrJobOffers, hrMockInterviews, vacancies } from "@/lib/db/schema";

let copilotSchemaReady: Promise<void> | undefined;

export async function ensureHrCopilotSchema() {
  if (!copilotSchemaReady) {
    copilotSchemaReady = (async () => {
      const db = getDb();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "hr_career_profiles" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "owner_key" text DEFAULT 'default' NOT NULL,
          "target_role" text DEFAULT '' NOT NULL,
          "role_family" text DEFAULT 'fullstack' NOT NULL,
          "target_seniority" text DEFAULT 'middle' NOT NULL,
          "target_salary_min" integer,
          "target_salary_max" integer,
          "salary_currency" text DEFAULT 'USD' NOT NULL,
          "english_level" text DEFAULT 'B2' NOT NULL,
          "work_format" text DEFAULT 'remote' NOT NULL,
          "value_proposition" text DEFAULT '' NOT NULL,
          "skills_gap_snapshot" jsonb,
          "linkedin_checklist_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "hr_career_profiles_owner_uq" ON "hr_career_profiles" ("owner_key")`);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "hr_mock_interviews" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "owner_key" text DEFAULT 'default' NOT NULL,
          "vacancy_id" uuid REFERENCES "vacancies"("id") ON DELETE set null,
          "role_title" text NOT NULL,
          "vacancy_snapshot" text NOT NULL,
          "interview_type" text DEFAULT 'behavioral_star' NOT NULL,
          "language" text DEFAULT 'uk' NOT NULL,
          "status" text DEFAULT 'in_progress' NOT NULL,
          "turns" jsonb DEFAULT '[]'::jsonb NOT NULL,
          "overall_score" integer,
          "summary_feedback" jsonb,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS "hr_mock_interviews_owner_updated_idx" ON "hr_mock_interviews" ("owner_key", "updated_at")`);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "hr_job_offers" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "owner_key" text DEFAULT 'default' NOT NULL,
          "application_id" uuid REFERENCES "applications"("id") ON DELETE set null,
          "company_name" text NOT NULL,
          "role_title" text NOT NULL,
          "base_salary" integer NOT NULL,
          "currency" text DEFAULT 'USD' NOT NULL,
          "period" text DEFAULT 'monthly' NOT NULL,
          "employment_model" text DEFAULT 'fop_3' NOT NULL,
          "bonus_annual" integer DEFAULT 0 NOT NULL,
          "equity_annual" integer DEFAULT 0 NOT NULL,
          "pto_days" integer DEFAULT 20 NOT NULL,
          "work_format" text DEFAULT 'remote' NOT NULL,
          "benefits_notes" text DEFAULT '' NOT NULL,
          "priority_scores" jsonb DEFAULT '{}'::jsonb NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS "hr_job_offers_owner_updated_idx" ON "hr_job_offers" ("owner_key", "updated_at")`);
    })().catch((err) => {
      copilotSchemaReady = undefined;
      throw err;
    });
  }
  await copilotSchemaReady;
}

function mapProfile(row: typeof hrCareerProfiles.$inferSelect): HrCareerProfile {
  const parsed = hrCareerProfileInputSchema.parse({
    targetRole: row.targetRole,
    roleFamily: row.roleFamily,
    targetSeniority: row.targetSeniority,
    targetSalaryMin: row.targetSalaryMin,
    targetSalaryMax: row.targetSalaryMax,
    salaryCurrency: row.salaryCurrency,
    englishLevel: row.englishLevel,
    workFormat: row.workFormat,
    valueProposition: row.valueProposition,
    linkedinChecklistState: (row.linkedinChecklistState && typeof row.linkedinChecklistState === "object")
      ? (row.linkedinChecklistState as Record<string, boolean>)
      : {},
  });
  return {
    ...parsed,
    id: row.id,
    skillsGapSnapshot: (row.skillsGapSnapshot as HrSkillsGapReport | null) ?? null,
    linkedinChecklistState: parsed.linkedinChecklistState ?? {},
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getHrCareerProfile(): Promise<HrCareerProfile | null> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const [row] = await getDb()
    .select()
    .from(hrCareerProfiles)
    .where(eq(hrCareerProfiles.ownerKey, ownerKey))
    .limit(1);
  return row ? mapProfile(row) : null;
}

export async function upsertHrCareerProfile(
  input: HrCareerProfileInput,
  skillsGapSnapshot?: HrSkillsGapReport | null,
): Promise<HrCareerProfile> {
  const ownerKey = await resolveOwnerKey();
  const valid = hrCareerProfileInputSchema.parse(input);
  await ensureHrCopilotSchema();
  const now = new Date();
  const [existing] = await getDb()
    .select()
    .from(hrCareerProfiles)
    .where(eq(hrCareerProfiles.ownerKey, ownerKey))
    .limit(1);

  if (!existing) {
    const [created] = await getDb()
      .insert(hrCareerProfiles)
      .values({
        ownerKey,
        targetRole: valid.targetRole,
        roleFamily: valid.roleFamily,
        targetSeniority: valid.targetSeniority,
        targetSalaryMin: valid.targetSalaryMin ?? null,
        targetSalaryMax: valid.targetSalaryMax ?? null,
        salaryCurrency: valid.salaryCurrency,
        englishLevel: valid.englishLevel,
        workFormat: valid.workFormat,
        valueProposition: valid.valueProposition,
        skillsGapSnapshot: skillsGapSnapshot ?? null,
        linkedinChecklistState: valid.linkedinChecklistState ?? {},
        updatedAt: now,
      })
      .returning();
    return mapProfile(created);
  }

  const [updated] = await getDb()
    .update(hrCareerProfiles)
    .set({
      targetRole: valid.targetRole,
      roleFamily: valid.roleFamily,
      targetSeniority: valid.targetSeniority,
      targetSalaryMin: valid.targetSalaryMin ?? null,
      targetSalaryMax: valid.targetSalaryMax ?? null,
      salaryCurrency: valid.salaryCurrency,
      englishLevel: valid.englishLevel,
      workFormat: valid.workFormat,
      valueProposition: valid.valueProposition || existing.valueProposition,
      ...(skillsGapSnapshot !== undefined ? { skillsGapSnapshot } : {}),
      ...(valid.linkedinChecklistState !== undefined
        ? { linkedinChecklistState: valid.linkedinChecklistState }
        : {}),
      updatedAt: now,
    })
    .where(eq(hrCareerProfiles.ownerKey, ownerKey))
    .returning();
  return mapProfile(updated);
}

export async function getLiveVacancySalaryStats(targetRole: string): Promise<{
  count: number;
  median: number | null;
  min: number | null;
  max: number | null;
}> {
  try {
    const keyword = targetRole.trim().split(/\s+/).find(token => token.length >= 2) ?? "";
    const rows = await getDb()
      .select({
        salaryMin: vacancies.salaryMin,
        salaryMax: vacancies.salaryMax,
        salaryCurrency: vacancies.salaryCurrency,
        title: vacancies.title,
      })
      .from(vacancies)
      .where(sql`${vacancies.salaryMin} IS NOT NULL OR ${vacancies.salaryMax} IS NOT NULL`)
      .limit(400);

    const matching = rows.filter((row) => {
      if (row.salaryCurrency && row.salaryCurrency.toUpperCase() !== "USD") return false;
      if (!keyword) return true;
      return row.title.toLowerCase().includes(keyword.toLowerCase());
    });

    const source = matching.length >= 3 ? matching : rows.filter(r => !r.salaryCurrency || r.salaryCurrency.toUpperCase() === "USD");
    const midpoints = source
      .map((row) => {
        const minNum = row.salaryMin != null ? Number(row.salaryMin) : null;
        const maxNum = row.salaryMax != null ? Number(row.salaryMax) : null;
        const min = minNum != null && Number.isFinite(minNum) ? minNum : (maxNum ?? 0);
        const max = maxNum != null && Number.isFinite(maxNum) ? maxNum : (minNum ?? 0);
        let mid = Math.round((min + max) / 2);
        // Normalize annual USD salaries (> 20k) to monthly.
        if (mid > 20_000) mid = Math.round(mid / 12);
        return mid;
      })
      .filter(value => value >= 300 && value <= 18_000)
      .sort((a, b) => a - b);

    if (!midpoints.length) return { count: 0, median: null, min: null, max: null };
    const midIndex = Math.floor(midpoints.length / 2);
    const median = midpoints.length % 2 === 1
      ? midpoints[midIndex]
      : Math.round((midpoints[midIndex - 1] + midpoints[midIndex]) / 2);

    return {
      count: midpoints.length,
      median,
      min: midpoints[0],
      max: midpoints[midpoints.length - 1],
    };
  } catch {
    return { count: 0, median: null, min: null, max: null };
  }
}

function mapMockSession(row: typeof hrMockInterviews.$inferSelect): HrMockInterviewSession {
  return {
    id: row.id,
    vacancyId: row.vacancyId ?? null,
    roleTitle: row.roleTitle,
    interviewType: row.interviewType as HrMockInterviewType,
    language: row.language === "en" ? "en" : "uk",
    status: row.status === "completed" ? "completed" : "in_progress",
    turns: Array.isArray(row.turns) ? (row.turns as HrMockTurn[]) : [],
    overallScore: row.overallScore ?? null,
    summaryFeedback: (row.summaryFeedback as HrMockSummary | null) ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listHrMockInterviews(): Promise<HrMockInterviewSession[]> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const rows = await getDb()
    .select()
    .from(hrMockInterviews)
    .where(eq(hrMockInterviews.ownerKey, ownerKey))
    .orderBy(desc(hrMockInterviews.updatedAt))
    .limit(20);
  return rows.map(mapMockSession);
}

export async function getHrMockInterview(id: string): Promise<{ session: HrMockInterviewSession; vacancySnapshot: string } | null> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const [row] = await getDb()
    .select()
    .from(hrMockInterviews)
    .where(and(eq(hrMockInterviews.ownerKey, ownerKey), eq(hrMockInterviews.id, id)))
    .limit(1);
  return row ? { session: mapMockSession(row), vacancySnapshot: row.vacancySnapshot } : null;
}

export async function createHrMockInterview(input: {
  vacancyId: string | null;
  roleTitle: string;
  vacancySnapshot: string;
  interviewType: HrMockInterviewType;
  language: "uk" | "en";
  turns: HrMockTurn[];
}): Promise<HrMockInterviewSession> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const [row] = await getDb()
    .insert(hrMockInterviews)
    .values({
      ownerKey,
      vacancyId: input.vacancyId,
      roleTitle: input.roleTitle,
      vacancySnapshot: input.vacancySnapshot,
      interviewType: input.interviewType,
      language: input.language,
      status: "in_progress",
      turns: input.turns,
    })
    .returning();
  return mapMockSession(row);
}

export async function updateHrMockInterview(
  id: string,
  patch: {
    turns: HrMockTurn[];
    status: "in_progress" | "completed";
    overallScore?: number | null;
    summaryFeedback?: HrMockSummary | null;
  },
): Promise<HrMockInterviewSession | null> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const [row] = await getDb()
    .update(hrMockInterviews)
    .set({
      turns: patch.turns,
      status: patch.status,
      overallScore: patch.overallScore ?? null,
      summaryFeedback: patch.summaryFeedback ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(hrMockInterviews.ownerKey, ownerKey), eq(hrMockInterviews.id, id)))
    .returning();
  return row ? mapMockSession(row) : null;
}

function mapOffer(row: typeof hrJobOffers.$inferSelect): HrJobOffer {
  const parsed = hrJobOfferInputSchema.parse({
    applicationId: row.applicationId,
    companyName: row.companyName,
    roleTitle: row.roleTitle,
    baseSalary: row.baseSalary,
    currency: row.currency,
    period: row.period,
    employmentModel: row.employmentModel,
    bonusAnnual: row.bonusAnnual,
    equityAnnual: row.equityAnnual,
    ptoDays: row.ptoDays,
    workFormat: row.workFormat,
    benefitsNotes: row.benefitsNotes,
    priorityScores: row.priorityScores && typeof row.priorityScores === "object" && Object.keys(row.priorityScores as object).length > 0
      ? row.priorityScores
      : undefined,
  });
  return {
    ...parsed,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listHrJobOffers(): Promise<HrJobOffer[]> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const rows = await getDb()
    .select()
    .from(hrJobOffers)
    .where(eq(hrJobOffers.ownerKey, ownerKey))
    .orderBy(desc(hrJobOffers.updatedAt))
    .limit(20);
  return rows.map(mapOffer);
}

export async function createHrJobOffer(input: HrJobOfferInput): Promise<HrJobOffer> {
  const ownerKey = await resolveOwnerKey();
  const valid = hrJobOfferInputSchema.parse(input);
  await ensureHrCopilotSchema();
  const [row] = await getDb()
    .insert(hrJobOffers)
    .values({
      ownerKey,
      applicationId: valid.applicationId ?? null,
      companyName: valid.companyName,
      roleTitle: valid.roleTitle,
      baseSalary: valid.baseSalary,
      currency: valid.currency,
      period: valid.period,
      employmentModel: valid.employmentModel,
      bonusAnnual: valid.bonusAnnual,
      equityAnnual: valid.equityAnnual,
      ptoDays: valid.ptoDays,
      workFormat: valid.workFormat,
      benefitsNotes: valid.benefitsNotes,
      priorityScores: valid.priorityScores ?? {},
    })
    .returning();
  return mapOffer(row);
}

export async function deleteHrJobOffer(id: string): Promise<boolean> {
  const ownerKey = await resolveOwnerKey();
  await ensureHrCopilotSchema();
  const rows = await getDb()
    .delete(hrJobOffers)
    .where(and(eq(hrJobOffers.ownerKey, ownerKey), eq(hrJobOffers.id, id)))
    .returning({ id: hrJobOffers.id });
  return rows.length > 0;
}
