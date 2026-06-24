import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { OWNER_KEY_COOKIE_NAME } from "@/server/services/owner-key-service";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const existingOwnerKey = request.cookies.get(OWNER_KEY_COOKIE_NAME)?.value?.trim();

  if (!existingOwnerKey) {
    response.cookies.set({
      name: OWNER_KEY_COOKIE_NAME,
      value: randomUUID(),
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
