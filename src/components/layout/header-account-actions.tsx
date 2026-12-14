"use client";

import Link from "next/link";
import { LogInIcon, LogOutIcon, UserRoundIcon } from "lucide-react";

import { signOutAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";

export function HeaderAccountActions({ userEmail, authEnabled }: { userEmail: string | null; authEnabled: boolean }) {
  const { t } = useLanguage();

  if (authEnabled && userEmail) {
    return (
      <div className="flex items-center gap-1.5">
        <Link href="/account" aria-label={t("nav.openProfile")} className="inline-flex h-10 max-w-44 items-center gap-2 rounded-lg border border-border bg-card px-2 sm:px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:h-9" title={userEmail}>
          <UserRoundIcon className="size-4 text-foreground" />
          <span className="hidden truncate lg:inline">{userEmail}</span>
        </Link>
        <form action={signOutAction}>
          <button type="submit" aria-label={t("nav.signOut")} className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-[transform,background-color,color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.97] hover:bg-muted hover:text-foreground sm:size-9">
            <LogOutIcon className="size-4" />
          </button>
        </form>
      </div>
    );
  }

  if (authEnabled) {
    return <Link href="/auth" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-2 sm:px-3 text-xs font-medium text-primary-foreground transition-[transform,background-color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.97] hover:bg-[color-mix(in_oklch,var(--primary),var(--foreground)_8%)] sm:h-9"><LogInIcon aria-hidden="true" className="size-4" /><span className="sr-only sm:not-sr-only">{t("nav.signIn")}</span></Link>;
  }

  return <Link href="/auth" aria-label={t("nav.openProfile")} className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-muted sm:h-9 sm:w-auto sm:px-3"><LogInIcon className="size-4" /><span className="hidden sm:inline">{t("nav.profile")}</span></Link>;
}
