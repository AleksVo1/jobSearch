import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AppShell } from "@/components/layout/app-shell";
import { SiteAccessGate } from "@/components/layout/site-access-gate";
import { WorkspaceThemeEffect } from "@/components/providers/workspace-theme";
import { workspaceThemeBootstrap } from "@/lib/workspace-theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  hasSiteAccess,
  isSiteAccessPasswordConfigured,
  SITE_ACCESS_COOKIE,
} from "@/lib/auth/site-access";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Search Workspace",
  description:
    "Find opportunities, compare them with your resume, and manage your job search in one place.",
  icons: {
    icon: "/jobsearch-mark.jpeg",
    shortcut: "/jobsearch-mark.jpeg",
    apple: "/jobsearch-mark.jpeg",
  },
  other: {
    "page-type": "software",
    "site-kind": "software",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const authEnabled = Boolean(getSupabasePublicConfig());
  const gateEnabled = !authEnabled && isSiteAccessPasswordConfigured();
  const initialUnlocked = gateEnabled
    ? hasSiteAccess((await cookies()).get(SITE_ACCESS_COOKIE)?.value)
    : true;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-type="software"
      data-radius="soft"
      data-buttons="solid"
      className="font-sans"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: workspaceThemeBootstrap }} />
      </head>
      <body className="antialiased">
        <WorkspaceThemeEffect />
        <TooltipProvider>
          <SiteAccessGate gateEnabled={gateEnabled} initialUnlocked={initialUnlocked}>
            <AppShell>{children}</AppShell>
          </SiteAccessGate>
        </TooltipProvider>
      </body>
    </html>
  );
}
