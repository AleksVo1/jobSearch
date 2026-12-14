"use client";

import Image from "next/image";
import Link from "next/link";
import { BellIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useLanguage } from "@/components/providers/language-provider";
import { HeaderAccountActions } from "@/components/layout/header-account-actions";
import { MobileWorkspaceAccount } from "@/components/layout/workspace-preferences";
import { LanguageSwitcher } from "@/components/layout/language-switcher";

export function AppHeader({ userEmail, authEnabled }: { userEmail: string | null; authEnabled: boolean }) {
  const { language, t } = useLanguage();
  const pathname = usePathname();
  const titleKey = pathname.startsWith("/vacancies") ? "nav.jobFeed"
    : pathname.startsWith("/notifications") ? "nav.notifications"
    : pathname.startsWith("/applications") ? "nav.applications"
    : pathname.startsWith("/hidden") ? "nav.hiddenJobs"
    : pathname.startsWith("/qa-leads") ? "nav.qaLeads"
    : pathname.startsWith("/hr-agent") ? "nav.hrAgent"
    : pathname.startsWith("/resume-builder") ? "nav.resumeBuilder"
    : pathname.startsWith("/resume") ? "nav.myResume"
    : pathname.startsWith("/qa-knowledge-base") ? "nav.qaKnowledgeBase"
    : pathname.startsWith("/sql-trainer") ? "nav.sqlTrainer"
    : pathname.startsWith("/english-learning") ? "nav.englishLearning"
    : pathname.startsWith("/istqb") ? "nav.istqbCtfl"
    : pathname.startsWith("/sources") ? "nav.jobSources"
    : pathname.startsWith("/settings") ? "nav.settings"
    : pathname.startsWith("/account") ? "nav.account"
    : "nav.home";

  return (
    <>
      <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 supports-[backdrop-filter]:bg-background/90 supports-[backdrop-filter]:backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center gap-1 px-2 sm:gap-2.5 sm:px-6 lg:px-8">
          <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-popover focus:text-popover-foreground focus:px-3 focus:py-2">{language === "uk" ? "До основного вмісту" : "Skip to content"}</a>
          <SidebarTrigger aria-label={t("nav.menu")} aria-haspopup="dialog" className="size-11 shrink-0 border border-border bg-card text-foreground md:hidden" />

          <Link
            href="/"
            aria-label={language === "uk" ? "На головну" : "Back to home"}
            className="flex min-h-11 min-w-11 flex-1 items-center gap-2 rounded-lg px-1 font-semibold text-foreground md:hidden"
          >
            <Image
              src="/jobsearch-mark.jpeg"
              alt=""
              width={96}
              height={96}
              className="size-7 shrink-0 rounded-md object-contain"
              priority
            />
            <span className="min-w-0 wrap-anywhere">JobSearch</span>
          </Link>
          <p className="hidden min-w-0 flex-1 truncate md:block text-[0.95rem] font-medium tracking-[-0.015em] text-foreground sm:text-base">{t(titleKey)}</p>

          <Link href="/notifications" aria-label={t("nav.notifications")} title={t("nav.notifications")} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted md:size-9"><BellIcon aria-hidden="true" className="size-4" /></Link>
          <MobileWorkspaceAccount userEmail={userEmail} authEnabled={authEnabled} />
          <div className="hidden md:contents">
            <LanguageSwitcher workspace />
            <HeaderAccountActions userEmail={userEmail} authEnabled={authEnabled} />
          </div>

        </div>
      </header>
    <p className="border-b border-border bg-background px-4 py-2 text-sm font-medium text-foreground wrap-anywhere md:hidden">{t(titleKey)}</p>
    </>
  );
}
