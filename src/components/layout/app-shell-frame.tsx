"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { LandingSession } from "@/components/public-landing/session";
import { isPublicPage } from "@/lib/workspace-theme";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { LanguageProvider } from "@/components/providers/language-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function AppShellFrame({ children, userEmail, authEnabled }: { children: ReactNode; userEmail: string | null; authEnabled: boolean }) {
  const pathname = usePathname();

  if (pathname.startsWith("/auth")) {
    return <LanguageProvider><main id="main-content" className="grid min-h-svh place-items-center bg-background p-4 sm:p-8">{children}</main></LanguageProvider>;
  }

  if (isPublicPage(pathname)) {
    return (
      <LanguageProvider>
        <LandingSession value={{ authEnabled, signedIn: authEnabled && Boolean(userEmail) }}>
          {children}
        </LandingSession>
      </LanguageProvider>
    );
  }

  return <LanguageProvider>
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-h-svh bg-background">
        <AppHeader userEmail={userEmail} authEnabled={authEnabled} />
        <main id="main-content" className="min-w-0 flex-1 overflow-x-clip px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-6">
          <div className="mx-auto flex min-w-0 w-full max-w-[1280px] flex-col gap-6">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  </LanguageProvider>;
}
