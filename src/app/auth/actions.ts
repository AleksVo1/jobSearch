"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";

import { claimOwnerData } from "@/server/services/owner-data-claim-service";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function authError(message: string): never {
  redirect(`/auth?error=${encodeURIComponent(message)}`);
}

function authProviderError(error: { code?: string; message: string; status?: number }) {
  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "Ліміт листів Supabase вичерпано. Зачекайте приблизно годину або налаштуйте власний SMTP.";
  }

  return error.message;
}

function matchesSecret(value: string, expected: string) {
  const digest = (input: string) => createHash("sha256").update(input).digest();
  return timingSafeEqual(digest(value), digest(expected));
}

export async function signInAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) authError("Авторизація ще не налаштована.");

  const email = field(formData, "email");
  const password = field(formData, "password");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) authError(authProviderError(error));
  redirect("/dashboard");
}

export async function signUpAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) authError("Авторизація ще не налаштована.");

  const email = field(formData, "email");
  const password = field(formData, "password");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/u, "") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: appUrl ? { emailRedirectTo: `${appUrl}/auth/callback` } : undefined,
  });
  if (error) authError(authProviderError(error));
  if (data.session) redirect("/auth/claim");
  redirect(`/auth?message=${encodeURIComponent("Перевірте email і підтвердьте реєстрацію.")}`);
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/auth");
}

export async function claimAnonymousDataAction(formData: FormData) {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) authError("Спочатку увійдіть у профіль.");
  if (field(formData, "confirm") !== "yes") {
    redirect(`/auth/claim?error=${encodeURIComponent("Потрібне підтвердження перенесення.")}`);
  }

  const legacyCode = field(formData, "legacyCode");
  const configuredLegacyCode = process.env.LEGACY_DATA_CLAIM_CODE?.trim();
  if (legacyCode && (!configuredLegacyCode || !matchesSecret(legacyCode, configuredLegacyCode))) {
    redirect(`/auth/claim?error=${encodeURIComponent("Невірний код перенесення історичних даних.")}`);
  }
  const sourceOwnerKey = legacyCode ? "default" : identity.anonymousOwnerKey;

  if (!sourceOwnerKey || sourceOwnerKey === identity.ownerKey) {
    redirect("/dashboard");
  }

  try {
    await claimOwnerData(sourceOwnerKey, identity.ownerKey);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Не вдалося перенести дані.";
    redirect(`/auth/claim?error=${encodeURIComponent(message)}`);
  }
  redirect("/dashboard?dataClaimed=1");
}
