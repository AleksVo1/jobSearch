import { NextRequest, NextResponse } from "next/server";

import {
  isSiteAccessPassword,
  isSiteAccessPasswordConfigured,
  SITE_ACCESS_COOKIE,
  siteAccessToken,
} from "@/lib/auth/site-access";
import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "site-access-gate",
    limit: 10,
    windowMs: 60_000,
    rateLimitByIpOnly: true,
  });
  if (guardResponse) return guardResponse;

  if (!isSiteAccessPasswordConfigured()) {
    return NextResponse.json({ success: true });
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  if (!isSiteAccessPassword(body?.password)) {
    return NextResponse.json({ error: "Невірний пароль." }, { status: 401 });
  }

  const token = siteAccessToken();
  if (!token) {
    return NextResponse.json({ error: "Доступ не налаштовано." }, { status: 503 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SITE_ACCESS_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
