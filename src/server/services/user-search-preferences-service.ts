import { eq, sql } from "drizzle-orm";

import {
  normalizeSearchPreferences,
  resolveSyncPlanForProfiles,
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
  /** False until the account has explicitly saved its directions in Settings. */
  isConfigured: boolean;
}

export class SearchPreferencesStorageError extends Error {
  constructor(public readonly kind: "schema" | "busy" | "unavailable", cause: unknown) {
    super("Could not access search preferences storage", { cause });
    this.name = "SearchPreferencesStorageError";
  }
}

function preferenceStorageError(error: unknown) {
  const codes = getErrorChain(error).flatMap(item =>
    item && typeof item === "object" && "code" in item ? [item.code] : []);
  return new SearchPreferencesStorageError(
    codes.some(code => code === "42P01" || code === "42703" || code === "42P10") ? "schema"
      : codes.some(code => code === "55P03" || code === "57014" || code === "40P01") ? "busy"
        : "unavailable",
    error,
  );
}

export async function getUserSearchPreferences(ownerKey?: string): Promise<UserSearchPreferences> {
  const resolvedOwner = await resolveOwnerKey(ownerKey);
  if (resolvedOwner === "default") {
    return { ...normalizeSearchPreferences(), isConfigured: false };
  }

  try {
    const [row] = await getDb()
      .select({
        selectedDomains: userSearchPreferences.selectedDomains,
        selectedStacks: userSearchPreferences.selectedStacks,
        customKeywords: userSearchPreferences.customKeywords,
      })
      .from(userSearchPreferences)
      .where(eq(userSearchPreferences.ownerKey, resolvedOwner))
      .limit(1);

    return { ...normalizeSearchPreferences(row), isConfigured: Boolean(row?.selectedDomains?.length) };
  } catch (error) {
    throw preferenceStorageError(error);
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
  try {
    await getDb().transaction(async (tx) => {
      // This path only saves preferences. Never wait behind another writer
      // until the Settings route's much longer manual-refresh deadline.
      await tx.execute(sql`set local lock_timeout = '3s'`);
      await tx.execute(sql`set local statement_timeout = '5s'`);
      await tx.insert(userSearchPreferences)
        .values({ ownerKey: resolvedOwner, ...normalized, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: userSearchPreferences.ownerKey,
          set: { ...normalized, updatedAt: new Date() },
        });
    });
  } catch (error) {
    throw preferenceStorageError(error);
  }

  return { ...normalized, isConfigured: true };
}

export async function resolveCronSearchPlan() {
  // Stable ordering is required for a fair bounded window across runs.
  const rows = await getDb().select().from(userSearchPreferences).orderBy(userSearchPreferences.ownerKey);
  return resolveSyncPlanForProfiles(rows);
}
