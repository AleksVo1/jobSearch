import type { ReactNode } from "react";

import { AppShellFrame } from "@/components/layout/app-shell-frame";
import { getCurrentIdentity } from "@/lib/auth/identity";

export async function AppShell({ children }: { children: ReactNode }) {
  const identity = await getCurrentIdentity();
  return <AppShellFrame userEmail={identity.user?.email ?? null} authEnabled={Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)}>{children}</AppShellFrame>;
}
