import type { ReactNode } from "react";

import { AppShellFrame } from "@/components/layout/app-shell-frame";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export async function AppShell({ children }: { children: ReactNode }) {
  const identity = await getCurrentIdentity();
  return <AppShellFrame userEmail={identity.user?.email ?? null} authEnabled={Boolean(getSupabasePublicConfig())}>{children}</AppShellFrame>;
}
