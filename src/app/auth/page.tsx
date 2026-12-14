import { randomUUID } from "node:crypto";
import { AuthPageContent } from "@/components/auth/auth-page-content";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

type AuthQuery = { mode?: string; error?: string; message?: string };

export default async function AuthPage({ searchParams }: { searchParams: Promise<AuthQuery> }) {
  const { mode, error, message } = await searchParams;
  // Clear sensitive inputs and visibility state on every failure, including a retry.
  return (
    <AuthPageContent
      key={error ? randomUUID() : undefined}
      configured={Boolean(getSupabasePublicConfig())}
      signup={mode === "signup"}
      error={typeof error === "string" ? error : undefined}
      checkEmail={message === "confirm-email" || message === "Перевірте email і підтвердьте реєстрацію."}
    />
  );
}
