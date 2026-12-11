import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { ANONYMOUS_OWNER_COOKIE } from "@/lib/auth/constants";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = getSupabasePublicConfig();

  let anonymousOwner: string | undefined;
  if (!/^anonymous:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(request.cookies.get(ANONYMOUS_OWNER_COOKIE)?.value ?? "")) {
    anonymousOwner = `anonymous:${crypto.randomUUID()}`;
    request.cookies.set(ANONYMOUS_OWNER_COOKIE, anonymousOwner);
    response = NextResponse.next({ request });
    response.cookies.set(ANONYMOUS_OWNER_COOKIE, anonymousOwner, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }

  if (!config) return response;

  if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return response;

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        if (anonymousOwner) {
          response.cookies.set(ANONYMOUS_OWNER_COOKIE, anonymousOwner, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 60 * 60 * 24 * 365,
            path: "/",
          });
        }
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|site-logo.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
