import type { Metadata } from "next";
import { IBM_Plex_Mono, Onest } from "next/font/google";

import { AppShell } from "@/components/layout/app-shell";
import { SiteAccessGate } from "@/components/layout/site-access-gate";
import { QueryProvider } from "@/components/providers/query-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import "./globals.css";

const onest = Onest({ subsets: ["latin", "cyrillic"], variable: "--font-sans" });
const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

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
      data-motion="quiet"
      className={cn("font-sans", onest.variable, ibmPlexMono.variable)}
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
