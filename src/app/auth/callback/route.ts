import { NextRequest, NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guardApiRoute } from "@/lib/security/api-guard";

export async function GET(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "auth:callback", limit: 20, windowMs: 60000, rateLimitByIpOnly: true });
  if (guardResponse) return guardResponse;
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createSupabaseServerClient();
  if (!code || !supabase) return NextResponse.redirect(new URL("/auth?error=Не вдалося підтвердити email.", request.url));

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error ? `/auth?error=${encodeURIComponent(error.message)}` : "/auth/claim", request.url));
}
