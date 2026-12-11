import { DashboardLanding } from "@/components/dashboard/dashboard-landing";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export default async function Home() {
  const identity = await getCurrentIdentity();
  return <DashboardLanding userEmail={identity.user?.email ?? null} authEnabled={Boolean(getSupabasePublicConfig())} />;
}
