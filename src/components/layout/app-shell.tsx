import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { LanguageProvider } from "@/components/providers/language-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getCurrentIdentity } from "@/lib/auth/identity";

export async function AppShell({ children }: { children: ReactNode }) {
  const identity = await getCurrentIdentity();
  return (
    <LanguageProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-h-svh bg-transparent">
          <AppHeader userEmail={identity.user?.email ?? null} authEnabled={Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)} />
          <main className="min-w-0 flex-1 px-4 pb-8 pt-6 md:px-6 lg:px-8">
            <div className="mx-auto flex min-w-0 w-full max-w-[1440px] flex-col gap-6">
              {children}
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </LanguageProvider>
  );
}
