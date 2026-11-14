import { cookies } from "next/headers";
import { cache } from "react";

import { ANONYMOUS_OWNER_COOKIE } from "@/lib/auth/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const loadCurrentIdentity = async () => {
  const cookieStore = await cookies();
  const anonymousOwnerKey = cookieStore.get(ANONYMOUS_OWNER_COOKIE)?.value ?? null;
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      return {
        authenticated: true as const,
        ownerKey: data.user.id,
        anonymousOwnerKey,
        user: data.user,
      };
    }
  }

  return {
    authenticated: false as const,
    ownerKey: anonymousOwnerKey ?? "default",
    anonymousOwnerKey,
    user: null,
  };
};

export const getCurrentIdentity = cache(loadCurrentIdentity);

export async function resolveOwnerKey(ownerKey?: string) {
  return ownerKey ?? (await getCurrentIdentity()).ownerKey;
}
