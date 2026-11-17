import type { Metadata } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { SiteAccessGate } from "@/components/layout/site-access-gate";
import { QueryProvider } from "@/components/providers/query-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "QA Job Search Workspace",
  description:
    "Track QA vacancies, compare them with your resume, and manage the most relevant opportunities in one place.",
  icons: {
    icon: "/site-logo.png",
    shortcut: "/site-logo.png",
    apple: "/site-logo.png",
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
