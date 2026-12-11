import type { Metadata } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { SiteAccessGate } from "@/components/layout/site-access-gate";
import { QueryProvider } from "@/components/providers/query-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="soft"
      data-buttons="solid"
      className="font-sans"
    >
      <body className="antialiased">
        <QueryProvider>
          <TooltipProvider>
            <SiteAccessGate authEnabled={Boolean(getSupabasePublicConfig())}><AppShell>{children}</AppShell></SiteAccessGate>
          </TooltipProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
