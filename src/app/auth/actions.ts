"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { guardApiRoute } from "@/lib/security/api-guard";

import { claimOwnerData } from "@/server/services/owner-data-claim-service";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

// Keep provider internals and submitted data out of the URL. Only fixed
// feedback codes cross the redirect; the UI localizes them in both languages.
function authError(code: string, signup = false): never {
  redirect(`/auth?error=${encodeURIComponent(code)}${signup ? "&mode=signup" : ""}`);
}

function authProviderError(error: { code?: string; status?: number }) {
  if (error.code === "over_email_send_rate_limit") return "email-limit";
  if (error.status === 429) return "rate-limit";
  if (error.code === "email_not_confirmed") return "unverified";
  return "auth-failed";
}

function matchesSecret(value: string, expected: string) {
  const digest = (input: string) => createHash("sha256").update(input).digest();
  return timingSafeEqual(digest(value), digest(expected));
}

async function guardAuthAction(bucket: string) {
  const response = await guardApiRoute(new Request("http://localhost/auth", { headers: await headers() }), {
    bucket: `auth:${bucket}`,
    limit: 5,
    windowMs: 60_000,
    rateLimitByIpOnly: true,
    requireAuthIfConfigured: false,
  });
  if (response) authError("rate-limit", bucket === "sign-up");
}

export async function signInAction(formData: FormData) {
  await guardAuthAction("sign-in");
  const supabase = await createSupabaseServerClient();
  if (!supabase) authError("unavailable");

  const email = field(formData, "email");
  const password = field(formData, "password");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) authError(authProviderError(error));
  redirect("/dashboard");
}

export async function signUpAction(formData: FormData) {
  await guardAuthAction("sign-up");
  const supabase = await createSupabaseServerClient();
  if (!supabase) authError("unavailable", true);

  const email = field(formData, "email");
  const password = field(formData, "password");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/u, "") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: appUrl ? { emailRedirectTo: `${appUrl}/auth/callback` } : undefined,
  });
  if (error) authError(authProviderError(error), true);
  if (data.session) redirect("/auth/claim");
  redirect("/auth?message=confirm-email");
}

export async function signOutAction() {
  await guardAuthAction("sign-out");
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/auth");
}

export async function claimAnonymousDataAction(formData: FormData) {
  await guardAuthAction("claim");
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) authError("sign-in-required");
  if (field(formData, "confirm") !== "yes") {
    redirect("/auth/claim?error=consent");
  }

  const legacyCode = field(formData, "legacyCode");
  const configuredLegacyCode = process.env.LEGACY_DATA_CLAIM_CODE?.trim();
  if (legacyCode && (!configuredLegacyCode || !matchesSecret(legacyCode, configuredLegacyCode))) {
    redirect("/auth/claim?error=code");
  }
  const sourceOwnerKey = legacyCode ? "default" : identity.anonymousOwnerKey;

  if (!sourceOwnerKey || sourceOwnerKey === identity.ownerKey) {
    redirect("/dashboard");
  }

  try {
    await claimOwnerData(sourceOwnerKey, identity.ownerKey);
  } catch (error) {
    const conflict = error instanceof Error && error.message === "Ці гостьові дані вже перенесено до іншого профілю.";
    redirect(conflict ? "/auth/claim?error=claimed" : "/auth/claim?error=failed");
  }
  redirect("/dashboard?dataClaimed=1");
}
