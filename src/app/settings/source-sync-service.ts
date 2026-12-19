import { revalidatePath } from "next/cache";
import { resolveSyncPlanForPreferences } from "@/features/vacancies/domains";
import { formatVacancySource, vacancySources, type VacancySource } from "@/features/vacancies/types";
import { getCurrentIdentity, resolveOwnerKey } from "@/lib/auth/identity";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runRobotaSync } from "@/server/cron/run-robota-sync";
import { readJobicySourceStatus, requestJobicySourceSync, type JobicySyncResult } from "@/server/services/jobicy-source-sync";
import { getUserSearchPreferences } from "@/server/services/user-search-preferences-service";
import { addSourceToPersonalFeed } from "@/server/services/vacancy-access";
import { sourceSettingsHref, summarizeSync } from "./sync-summary";

async function syncPersonalSource(source: VacancySource, ownerKey: string, plan: ReturnType<typeof resolveSyncPlanForPreferences>) {
  const result = await (
    source === "dou"
      ? runDouSync({ triggerType: "manual", categories: plan.douCategories })
      : source === "djinni"
        ? runDjinniSync({ triggerType: "manual", keywords: plan.djinniKeywords })
        : runRobotaSync({ triggerType: "manual", keywords: plan.robotaKeywords })
  );
  if (result.status === "success" || result.status === "partial") await addSourceToPersonalFeed(ownerKey, source, { domains: plan.selectedDomains, stacks: plan.selectedStacks });
  return result;
}

export function revalidateSyncPaths() {
  revalidatePath("/settings");
  revalidatePath("/hidden");
  revalidatePath("/sources");
  revalidatePath("/parser-runs");
  revalidatePath("/dashboard");
  revalidatePath("/vacancies");
}

// Jobicy updates the shared feed, never a viewer's personal vacancy rows.
// Check eligibility again on POST: the session or source mode may have changed.
async function syncJobicy(batch: boolean): Promise<JobicySyncResult | null> {
  try {
    if (!(await getCurrentIdentity()).authenticated) return null;
    if (batch && !(await readJobicySourceStatus())?.canSync) return null;
    return await requestJobicySourceSync();
  } catch {
    return { outcome: "failed", retryAt: null };
  }
}

export async function runSettingsSourceSync(source: VacancySource | "jobicy" | "all") {
  const sources = source === "all" ? vacancySources : source === "jobicy" ? [] : [source];
  const includeJobicy = source === "all" || source === "jobicy";
  const ownerKey = await resolveOwnerKey().catch(() => null);
  if (!ownerKey || ownerKey === "default") {
    return sourceSettingsHref({ status: "error", message: "A personal workspace is required" });
  }

  // One immutable saved plan for the full batch; another tab saving choices
  // during dispatch must not launch different directions per provider.
  const plan = sources.length ? getUserSearchPreferences(ownerKey).then(resolveSyncPlanForPreferences) : null;
  const [outcomes, jobicy] = await Promise.all([
    Promise.allSettled(plan ? sources.map((source) => plan.then((value) => syncPersonalSource(source, ownerKey, value))) : []),
    includeJobicy ? syncJobicy(sources.length > 0) : null,
  ]);
  if (!sources.length && !jobicy) {
    return sourceSettingsHref({ status: "error", message: "A personal workspace is required" });
  }
  revalidateSyncPaths();
  const summary = sources.length ? summarizeSync(sources.map(formatVacancySource), outcomes) : {};
  return sourceSettingsHref({ ...summary, jobicy: jobicy?.outcome, retryAt: jobicy?.retryAt ?? undefined });
}
