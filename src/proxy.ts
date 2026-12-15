import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { ANONYMOUS_OWNER_COOKIE } from "@/lib/auth/constants";
import {
  createProxyUserHeader,
  PROXY_USER_HEADER,
} from "@/lib/auth/proxy-identity-header";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(PROXY_USER_HEADER);

  let anonymousOwner: string | undefined;
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Parameters<NextResponse["cookies"]["set"]>[2];
  }> = [];

  if (
    !/^anonymous:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(
      request.cookies.get(ANONYMOUS_OWNER_COOKIE)?.value ?? ""
    )
  ) {
    anonymousOwner = `anonymous:${crypto.randomUUID()}`;
    request.cookies.set(ANONYMOUS_OWNER_COOKIE, anonymousOwner);
    pendingCookies.push({
      name: ANONYMOUS_OWNER_COOKIE,
      value: anonymousOwner,
      options: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 365,
        path: "/",
      },
    });
  }

  const buildResponse = () => {
    const cookieHeader = request.cookies
      .getAll()
      .map(({ name, value }) => `${name}=${value}`)
      .join("; ");
    if (cookieHeader) {
      requestHeaders.set("cookie", cookieHeader);
    }
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    for (const cookie of pendingCookies) {
      response.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return response;
  };

  const config = getSupabasePublicConfig();
  if (!config) return buildResponse();

  if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) {
    return buildResponse();
  }

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items) {
          request.cookies.set(name, value);
          pendingCookies.push({ name, value, options });
        }
      },
    },
  });

  const { data, error } = await supabase.auth.getUser();
  if (!error && data.user) {
    const signedHeader = createProxyUserHeader({
      id: data.user.id,
      email: data.user.email,
      created_at: data.user.created_at,
      email_confirmed_at: data.user.email_confirmed_at,
      is_anonymous: data.user.is_anonymous,
    });
    if (signedHeader) {
      requestHeaders.set(PROXY_USER_HEADER, signedHeader);
    }
  }

  return buildResponse();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|site-logo.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
