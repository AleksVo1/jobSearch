"use client";

import Image from "next/image";
import Link from "next/link";
import { BellIcon, LogInIcon, LogOutIcon, UserRoundIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";

export function AppHeader({ userEmail, authEnabled }: { userEmail: string | null; authEnabled: boolean }) {
  const { language, setLanguage, t } = useLanguage();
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
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 supports-[backdrop-filter]:bg-background/90 supports-[backdrop-filter]:backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1280px] items-center gap-2.5 px-4 sm:px-6 lg:px-8">
        <SidebarTrigger className="size-10 shrink-0 border border-border bg-card md:hidden" />

        <Link
          href="/"
          aria-label={language === "uk" ? "На головну" : "Back to home"}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card p-2 md:hidden"
        >
          <Image
            src="/jobsearch-mark.jpeg"
            alt="Job Search Workspace"
            width={96}
            height={96}
            className="h-full w-full object-contain"
            priority
          />
        </Link>

        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
        <p className="min-w-0 flex-1 truncate text-[0.95rem] font-medium tracking-[-0.015em] text-foreground sm:text-base">{t(titleKey)}</p>

        <Link href="/notifications" aria-label={t("nav.notifications")} title={t("nav.notifications")} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted sm:size-9"><BellIcon className="size-4" /></Link>
        <label className="relative flex h-10 shrink-0 items-center rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground sm:h-9" title={t("language.label")}>
          <span className="sr-only">{t("language.label")}</span>
          <select
            aria-label={t("language.label")}
            value={language}
            onChange={(event) => setLanguage(event.target.value as AppLanguage)}
            className="cursor-pointer appearance-none rounded-sm bg-transparent px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="en">EN</option>
            <option value="uk">UA</option>
          </select>
        </label>

        {authEnabled ? userEmail ? <div className="flex items-center gap-1.5">
          <Link href="/account" aria-label={t("nav.openProfile")} className="inline-flex h-10 max-w-44 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-9" title={userEmail}><UserRoundIcon className="size-4 text-muted-foreground" /><span className="hidden truncate lg:inline">{userEmail}</span></Link>
          <form action={signOutAction}><button type="submit" aria-label={t("nav.signOut")} className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-[transform,background-color,color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.97] hover:bg-muted hover:text-foreground sm:size-9"><LogOutIcon className="size-4" /></button></form>
        </div> : <Link href="/auth" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-[transform,background-color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.97] hover:bg-[#1925c8] sm:h-9"><LogInIcon className="size-4" /><span>{t("nav.signIn")}</span></Link> : <Link href="/auth" aria-label={t("nav.openProfile")} className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-muted sm:h-9 sm:w-auto sm:px-3"><LogInIcon className="size-4" /><span className="hidden sm:inline">{t("nav.profile")}</span></Link>}

      </div>
    </header>
  );
}
