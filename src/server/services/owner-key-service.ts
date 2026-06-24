import { cookies } from "next/headers";

export const OWNER_KEY_COOKIE_NAME = "job_search_owner_key";
const FALLBACK_OWNER_KEY = "system";

export async function resolveOwnerKey(ownerKey?: string) {
  if (ownerKey?.trim()) {
    return ownerKey.trim();
  }

  try {
    const cookieStore = await cookies();
    const cookieValue = cookieStore.get(OWNER_KEY_COOKIE_NAME)?.value?.trim();

    if (cookieValue) {
      return cookieValue;
    }
  } catch {
    // Non-request contexts can fall back to a neutral system key.
  }

  return FALLBACK_OWNER_KEY;
}

export const getOwnerKey = resolveOwnerKey;
