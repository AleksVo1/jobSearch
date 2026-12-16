import { eq } from "drizzle-orm";

import {
  normalizeSearchPreferences,
  resolveSyncPlanForPreferences,
  type ItDomain,
  type SearchPreferencesInput,
} from "@/features/vacancies/domains";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { getDb } from "@/lib/db";
import { getErrorChain } from "@/lib/db/errors";
import { userSearchPreferences } from "@/lib/db/schema";

export interface UserSearchPreferences {
  selectedDomains: ItDomain[];
  selectedStacks: string[];
  customKeywords: string[];
}

function isMissingPreferencesTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) return false;
    const pgCode = typeof (item as Error & { code?: unknown }).code === "string"
      ? (item as Error & { code?: string }).code
      : null;
    return (
      item.message.includes('relation "user_search_preferences" does not exist') ||
      item.message.includes("DATABASE_URL is not configured") ||
      pgCode === "42P01"
    );
  });
}

export async function getUserSearchPreferences(ownerKey?: string): Promise<UserSearchPreferences> {
  const resolvedOwner = await resolveOwnerKey(ownerKey);
  if (resolvedOwner === "default") {
    return normalizeSearchPreferences();
  }

  try {
    const [row] = await getDb()
      .select()
      .from(userSearchPreferences)
      .where(eq(userSearchPreferences.ownerKey, resolvedOwner))
      .limit(1);

    if (!row) return normalizeSearchPreferences();

    return normalizeSearchPreferences({
      selectedDomains: row.selectedDomains,
      selectedStacks: row.selectedStacks,
      customKeywords: row.customKeywords,
    });
  } catch (error) {
    if (isMissingPreferencesTableError(error)) {
      return normalizeSearchPreferences();
    }
    throw error;
  }
}

export async function saveUserSearchPreferences(
  input: SearchPreferencesInput,
  ownerKey?: string,
): Promise<UserSearchPreferences> {
  const resolvedOwner = await resolveOwnerKey(ownerKey);
  if (resolvedOwner === "default") {
    throw new Error("A personal workspace is required.");
  }

  const normalized = normalizeSearchPreferences(input);
  await getDb()
    .insert(userSearchPreferences)
    .values({
      ownerKey: resolvedOwner,
      selectedDomains: normalized.selectedDomains,
      selectedStacks: normalized.selectedStacks,
      customKeywords: normalized.customKeywords,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userSearchPreferences.ownerKey,
      set: {
        selectedDomains: normalized.selectedDomains,
        selectedStacks: normalized.selectedStacks,
        customKeywords: normalized.customKeywords,
        updatedAt: new Date(),
      },
    });

  return normalized;
}

export async function resolveCronSearchPlan() {
  try {
    const rows = await getDb().select().from(userSearchPreferences);
    if (!rows.length) {
      return resolveSyncPlanForPreferences({ selectedDomains: ["qa"] });
    }
    const domains = new Set<string>();
    const stacks = new Set<string>();
    const customKeywords = new Set<string>();
    for (const row of rows) {
      row.selectedDomains.forEach((d) => domains.add(d));
      row.selectedStacks.forEach((s) => stacks.add(s));
      row.customKeywords.forEach((k) => customKeywords.add(k));
    }
    return resolveSyncPlanForPreferences({
      selectedDomains: Array.from(domains),
      selectedStacks: Array.from(stacks),
      customKeywords: Array.from(customKeywords),
    });
  } catch (error) {
    if (isMissingPreferencesTableError(error)) {
      return resolveSyncPlanForPreferences({ selectedDomains: ["qa"] });
    }
    throw error;
  }
}
