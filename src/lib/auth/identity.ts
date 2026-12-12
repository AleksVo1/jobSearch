import { cookies, headers } from "next/headers";
import { cache } from "react";

import { ANONYMOUS_OWNER_COOKIE } from "@/lib/auth/constants";
import {
  PROXY_USER_HEADER,
  verifyProxyUserHeader,
} from "@/lib/auth/proxy-identity-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const loadCurrentIdentity = async () => {
  const cookieStore = await cookies();
  const anonymousCookie = cookieStore.get(ANONYMOUS_OWNER_COOKIE)?.value;
  const anonymousOwnerKey = anonymousCookie && /^anonymous:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(anonymousCookie) ? anonymousCookie : null;
  if (!cookieStore.getAll().some(({ name }) => name.startsWith("sb-"))) {
    return { authenticated: false as const, ownerKey: anonymousOwnerKey ?? "default", anonymousOwnerKey, user: null };
  }

  try {
    const headerStore = await headers();
    const verifiedUser = verifyProxyUserHeader(headerStore.get(PROXY_USER_HEADER));
    if (verifiedUser) {
      return {
        authenticated: true as const,
        ownerKey: verifiedUser.id,
        anonymousOwnerKey,
        user: verifiedUser,
      };
    }
  } catch {
    // headers() may be unavailable outside request scope; fall back to Supabase auth lookup.
  }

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
