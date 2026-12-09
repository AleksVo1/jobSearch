"use client";

import Link from "next/link";
import { ArrowRightIcon, CalendarDaysIcon, MailIcon, Settings2Icon, ShieldCheckIcon } from "lucide-react";

import { signOutAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const copy = {
  uk: {
    eyebrow: "Профіль",
    title: "Особистий кабінет",
    description: "Керуйте обліковим записом і переходьте до персональних даних пошуку роботи.",
    signOut: "Вийти з профілю",
    profileData: "Дані профілю",
    verified: "Обліковий запис підтверджено через Supabase Auth.",
    registered: "Дата реєстрації",
    session: "Захищена серверна сесія активна",
    shortcuts: "Швидкі переходи",
    shortcutDescription: "Основні персональні розділи.",
    resume: "Моє резюме",
    applications: "Мої відгуки",
    settings: "Налаштування",
  },
  en: {
    eyebrow: "Profile",
    title: "Account",
    description: "Manage your account and open your personal job-search data.",
    signOut: "Sign out",
    profileData: "Profile details",
    verified: "This account is verified through Supabase Auth.",
    registered: "Registration date",
    session: "Secure server session is active",
    shortcuts: "Quick links",
    shortcutDescription: "Your main personal sections.",
    resume: "My resume",
    applications: "My applications",
    settings: "Settings",
  },
} as const;

export function AccountPageContent({ email, createdAt }: { email: string | null; createdAt: string | null }) {
  const { language } = useLanguage();
  const text = copy[language];
  const formattedCreatedAt = createdAt
    ? new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : "en-GB", { dateStyle: "long" }).format(new Date(createdAt))
    : null;

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5" data-native-i18n>
      <section className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">{text.eyebrow}</p>
          <h2 className="mt-1 text-3xl font-normal tracking-[-0.035em]">{text.title}</h2>
          <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">{text.description}</p>
        </div>
        <form action={signOutAction}><Button variant="outline" type="submit">{text.signOut}</Button></form>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_0.72fr]">
        <Card>
          <CardHeader><CardTitle>{text.profileData}</CardTitle><CardDescription>{text.verified}</CardDescription></CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex items-center gap-3 rounded-lg bg-muted/65 p-3"><MailIcon className="size-4 text-muted-foreground" /><div className="min-w-0"><p className="text-xs text-muted-foreground">Email</p><p className="truncate text-sm font-medium">{email}</p></div></div>
            {formattedCreatedAt ? <div className="flex items-center gap-3 rounded-lg bg-muted/65 p-3"><CalendarDaysIcon className="size-4 text-muted-foreground" /><div><p className="text-xs text-muted-foreground">{text.registered}</p><p className="text-sm font-medium">{formattedCreatedAt}</p></div></div> : null}
            <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-3 text-emerald-900"><ShieldCheckIcon className="size-4" /><p className="text-sm font-medium">{text.session}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{text.shortcuts}</CardTitle><CardDescription>{text.shortcutDescription}</CardDescription></CardHeader>
          <CardContent className="grid gap-2">
            <Link href="/resume" className={`${buttonVariants({ variant: "outline" })} justify-between`}><span>{text.resume}</span><ArrowRightIcon className="size-4 text-muted-foreground" /></Link>
            <Link href="/applications" className={`${buttonVariants({ variant: "outline" })} justify-between`}><span>{text.applications}</span><ArrowRightIcon className="size-4 text-muted-foreground" /></Link>
            <Link href="/settings" className={`${buttonVariants({ variant: "outline" })} justify-between`}><span className="inline-flex items-center gap-2"><Settings2Icon className="size-4" />{text.settings}</span><ArrowRightIcon className="size-4 text-muted-foreground" /></Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
