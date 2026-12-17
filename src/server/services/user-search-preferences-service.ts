import { eq } from "drizzle-orm";

import {
  normalizeSearchPreferences,
  resolveSyncPlanForProfiles,
  type ItDomain,
  type SearchPreferencesInput,
} from "@/features/vacancies/domains";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { getDb } from "@/lib/db";
import { userSearchPreferences } from "@/lib/db/schema";

export interface UserSearchPreferences {
  selectedDomains: ItDomain[];
  selectedStacks: string[];
  customKeywords: string[];
}

export async function getUserSearchPreferences(ownerKey?: string): Promise<UserSearchPreferences> {
  const resolvedOwner = await resolveOwnerKey(ownerKey);
  if (resolvedOwner === "default") {
    return normalizeSearchPreferences();
  }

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
  // Stable ordering is required for a fair bounded window across runs.
  const rows = await getDb().select().from(userSearchPreferences).orderBy(userSearchPreferences.ownerKey);
  return resolveSyncPlanForProfiles(rows);
}
