import { NextResponse } from "next/server";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

type RateLimitEntry = {
  timestamps: number[];
};

const MAX_TRACKED_KEYS = 2_000;
const rateLimitStore = new Map<string, RateLimitEntry>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function pruneStore(now: number, windowMs: number) {
  if (rateLimitStore.size < MAX_TRACKED_KEYS) return;
  for (const [key, entry] of rateLimitStore) {
    const active = entry.timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      rateLimitStore.delete(key);
    } else {
      entry.timestamps = active;
    }
  }
}

export function checkSlidingWindowRateLimit(input: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  pruneStore(now, input.windowMs);

  const existing = rateLimitStore.get(input.key);
  const recent = existing
    ? existing.timestamps.filter((ts) => now - ts < input.windowMs)
    : [];

  if (recent.length >= input.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((input.windowMs - (now - oldest)) / 1000));
    rateLimitStore.set(input.key, { timestamps: recent });
    return { allowed: false as const, retryAfterSeconds, remaining: 0 };
  }

  recent.push(now);
  rateLimitStore.set(input.key, { timestamps: recent });
  return {
    allowed: true as const,
    retryAfterSeconds: 0,
    remaining: Math.max(0, input.limit - recent.length),
  };
}

export function resetApiRateLimitStore() {
  rateLimitStore.clear();
}

export async function guardApiRoute(
  request: Request,
  options: {
    bucket: string;
    limit: number;
    windowMs: number;
    requireAuthIfConfigured?: boolean;
    rateLimitByIpOnly?: boolean;
  }
): Promise<NextResponse | null> {
  const authConfigured = getSupabasePublicConfig() !== null;
  let ownerKey = "anonymous";

  if (options.requireAuthIfConfigured && authConfigured) {
    const identity = await getCurrentIdentity();
    if (!identity.authenticated) {
      return NextResponse.json(
        {
          code: "auth_required",
          error: "Authentication is required to use this endpoint.",
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }
    ownerKey = identity.ownerKey;
  } else if (!options.rateLimitByIpOnly) {
    try {
      ownerKey = (await getCurrentIdentity()).ownerKey;
    } catch {
      ownerKey = "anonymous";
    }
  }

  const clientIp = getClientIp(request);
  const rateKey = `${options.bucket}:${options.rateLimitByIpOnly ? "ip" : ownerKey}:${clientIp}`;
  const rate = checkSlidingWindowRateLimit({
    key: rateKey,
    limit: options.limit,
    windowMs: options.windowMs,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        code: "rate_limited",
        error: "Too many requests. Please wait a moment and try again.",
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  return null;
}
