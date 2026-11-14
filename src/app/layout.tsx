import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { AppShell } from "@/components/layout/app-shell";
import { SiteAccessGate } from "@/components/layout/site-access-gate";
import { QueryProvider } from "@/components/providers/query-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({
  subsets: ["latin"],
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("font-sans", geist.variable, geistMono.variable)}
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
