import { NextResponse } from "next/server";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { listSpeakingSessions } from "@/server/services/speaking-session-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) {
    return NextResponse.json(
      { code: "auth_required", error: "Увійдіть у профіль, щоб переглянути історію Speaking." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    return NextResponse.json(
      { sessions: await listSpeakingSessions(identity.ownerKey) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Speaking sessions could not be loaded", error);
    return NextResponse.json(
      { code: "sessions_unavailable", error: "Історія Speaking тимчасово недоступна." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
