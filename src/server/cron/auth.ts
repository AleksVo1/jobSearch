import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

import { getCronEnv } from "@/env";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function safeSecretEqual(candidate: string | null | undefined, expected: string): boolean {
  if (!candidate || !expected) return false;
  return timingSafeEqual(sha256(candidate), sha256(expected));
}

export function isCronAuthorized(request: NextRequest): boolean {
  const secret = getCronEnv().CRON_SECRET;
  const bearer = request.headers.get("authorization");
  const cronHeader = request.headers.get("x-cron-secret");

  return (
    safeSecretEqual(bearer, `Bearer ${secret}`) ||
    safeSecretEqual(cronHeader, secret)
  );
}
