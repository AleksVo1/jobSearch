"use client";

import Image from "next/image";
import Link from "next/link";
import { Globe2Icon, LogInIcon, LogOutIcon } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";

export function AppHeader({ userEmail, authEnabled }: { userEmail: string | null; authEnabled: boolean }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <header className="sticky top-0 z-20 border-b border-white/60 bg-background/72 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-4 md:px-6 lg:px-8">
        <SidebarTrigger className="shrink-0 rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm md:hidden" />

        <Link
          href="/dashboard"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/70 bg-white/88 p-2 shadow-sm transition-transform hover:-translate-y-0.5 sm:h-16 sm:w-16"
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

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold tracking-tight text-slate-950 sm:text-lg">
            {t("header.title")}
          </h1>
          <p className="hidden text-sm text-slate-600 sm:block">
            {t("header.subtitle")}
          </p>
        </div>

        <label className="relative flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-sm" title={t("language.label")}>
          <Globe2Icon className="size-4 text-slate-500" aria-hidden="true" />
          <span className="sr-only">{t("language.label")}</span>
          <select
            aria-label={t("language.label")}
            value={language}
            onChange={(event) => setLanguage(event.target.value as AppLanguage)}
            className="cursor-pointer appearance-none bg-transparent pr-3 outline-none"
          >
            <option value="en">EN</option>
            <option value="uk">UA</option>
          </select>
        </label>

        {authEnabled ? userEmail ? <form action={signOutAction}>
          <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700" title={userEmail}><LogOutIcon className="size-4" /><span className="hidden lg:inline">Вийти</span></button>
        </form> : <Link href="/auth" className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white"><LogInIcon className="size-4" /><span className="hidden sm:inline">Увійти</span></Link> : null}

      </div>
    </header>
  );
}
