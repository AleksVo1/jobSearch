import { NextRequest, NextResponse } from "next/server";

import { isQaLeadsPassword, QA_LEADS_ACCESS_COOKIE, qaLeadsAccessToken } from "@/lib/auth/qa-leads-access";

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "qa-leads/access", limit: 5, windowMs: 60000, requireAuthIfConfigured: true, rateLimitByIpOnly: true });
  if (guardResponse) return guardResponse;
  const body = await request.json().catch(() => null) as { password?: unknown } | null;
  if (!isQaLeadsPassword(body?.password)) return NextResponse.json({ error: "Невірний пароль." }, { status: 401 });
  const response = NextResponse.json({ success: true });
  response.cookies.set(QA_LEADS_ACCESS_COOKIE, qaLeadsAccessToken(), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}
