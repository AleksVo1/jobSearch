import { AuthPageContent } from "@/components/auth/auth-page-content";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const params = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());

  return <AuthPageContent configured={configured} error={params.error} message={params.message} />;
}
