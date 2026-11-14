"use client";

import Image from "next/image";
import Link from "next/link";
import { LogInIcon, LogOutIcon, UserRoundIcon } from "lucide-react";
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
    : pathname.startsWith("/hr-agent") ? "nav.hrAgent"
    : pathname.startsWith("/resume-builder") ? "nav.resumeBuilder"
    : pathname.startsWith("/resume") ? "nav.myResume"
    : pathname.startsWith("/qa-knowledge-base") ? "nav.qaKnowledgeBase"
    : pathname.startsWith("/sql-trainer") ? "nav.sqlTrainer"
    : pathname.startsWith("/english-learning") ? "nav.englishLearning"
    : pathname.startsWith("/sources") ? "nav.jobSources"
    : pathname.startsWith("/settings") ? "nav.settings"
    : pathname.startsWith("/account") ? "nav.account"
    : "nav.home";

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-border bg-background">
      <div className="mx-auto flex h-full max-w-[1320px] items-center gap-3 px-4 md:px-6 lg:px-8">
        <SidebarTrigger className="size-11 shrink-0 border border-border bg-white md:hidden" />

        <Link
          href="/dashboard"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-white p-2 md:hidden"
        >
          <Image
            src="/site-logo.png"
            alt="Job Search Workspace"
            width={96}
            height={96}
            className="h-full w-full object-contain"
            priority
          />
        </Link>

        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
        <h1 className="min-w-0 flex-1 truncate text-base font-medium tracking-[-0.01em] text-foreground sm:text-lg">{t(titleKey)}</h1>

        <label className="relative flex h-11 shrink-0 items-center rounded-lg border border-border bg-white px-2.5 text-xs font-medium text-muted-foreground sm:h-9" title={t("language.label")}>
          <span className="sr-only">{t("language.label")}</span>
          <select
            aria-label={t("language.label")}
            value={language}
            onChange={(event) => setLanguage(event.target.value as AppLanguage)}
            className="cursor-pointer appearance-none bg-transparent px-1 outline-none"
          >
            <option value="en">EN</option>
            <option value="uk">UA</option>
          </select>
        </label>

        {authEnabled ? userEmail ? <div className="flex items-center gap-1.5">
          <Link href="/account" aria-label="Відкрити профіль" className="inline-flex h-11 max-w-44 items-center gap-2 rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-9" title={userEmail}><UserRoundIcon className="size-4 text-muted-foreground" /><span className="hidden truncate lg:inline">{userEmail}</span></Link>
          <form action={signOutAction}><button type="submit" aria-label="Вийти" className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground transition-[transform,background-color,color] duration-150 active:scale-[0.97] hover:bg-muted hover:text-foreground sm:size-9"><LogOutIcon className="size-4" /></button></form>
        </div> : <Link href="/auth" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-[transform,background-color] duration-150 active:scale-[0.97] hover:bg-[#1824c7] sm:h-9"><LogInIcon className="size-4" /><span>Увійти</span></Link> : <Link href="/auth" aria-label="Відкрити профіль" className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-white text-xs font-medium text-foreground hover:bg-muted sm:h-9 sm:w-auto sm:px-3"><LogInIcon className="size-4" /><span className="hidden sm:inline">Профіль</span></Link>}

      </div>
    </header>
  );
}
