"use client";

import Link from "next/link";
import { ArrowRightIcon, BriefcaseBusinessIcon, FileTextIcon, LogOutIcon, Settings2Icon, ShieldCheckIcon, WandSparklesIcon } from "lucide-react";
import { signOutAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AccountPageContent({ email, createdAt, emailConfirmed, atsScore, hasResume, resumeAvailable, applicationCount, replyCount, hasDraft }: {
  email: string | null; createdAt: string | null; emailConfirmed: boolean; atsScore: number | null; hasResume: boolean; resumeAvailable: boolean; applicationCount: number | null; replyCount: number | null; hasDraft: boolean | null;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const t = (ua: string, en: string) => uk ? ua : en;
  const date = createdAt && !Number.isNaN(Date.parse(createdAt)) ? new Intl.DateTimeFormat(uk ? "uk-UA" : "en-GB", { dateStyle: "long" }).format(new Date(createdAt)) : null;
  const initials = (email?.split("@")[0] ?? "?").slice(0, 2).toUpperCase();
  const unknown = t("Дані недоступні", "Data unavailable");
  const shortcuts = [
    { href: "/resume", icon: FileTextIcon, title: t("Моє резюме", "My resume"), summary: !resumeAvailable ? unknown : atsScore !== null ? `ATS ${atsScore}/100` : hasResume ? t("Резюме активне · ATS не перевірено", "Resume active · ATS not checked") : t("Резюме ще не завантажено", "No resume uploaded") },
    { href: "/applications", icon: BriefcaseBusinessIcon, title: t("Мої відгуки", "My applications"), summary: applicationCount === null ? unknown : `${applicationCount} ${t("надіслано", "sent")} · ${replyCount} ${t("відповідей", "replies")}` },
    { href: "/resume-builder", icon: WandSparklesIcon, title: t("Конструктор резюме", "Resume builder"), summary: hasDraft === null ? unknown : hasDraft ? t("Збережене резюме доступне", "Saved resume available") : t("Створіть перше резюме", "Create your first resume") },
  ];
  const rows = [
    ["Email", email ?? t("Не вказано", "Not provided")],
    [t("Дата реєстрації", "Registration date"), date ?? t("Невідомо", "Unknown")],
    [t("Підтвердження email", "Email verification"), emailConfirmed ? t("Підтверджено", "Confirmed") : t("Не підтверджено", "Not confirmed")],
    [t("Мова інтерфейсу", "Interface language"), uk ? "Українська (UA)" : "English (EN)"],
  ];
  return <div className="mx-auto w-full max-w-4xl space-y-5" data-native-i18n>
    <section className="border-b border-border pb-5"><p className="text-sm font-medium text-primary">{t("Профіль", "Profile")}</p><h2 className="mt-1 text-3xl tracking-tight">{t("Особистий кабінет", "Account")}</h2><p className="mt-2 text-sm text-muted-foreground">{t("Керуйте обліковим записом і даними пошуку роботи.", "Manage your account and job-search data.")}</p></section>
    <Card><CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div className="flex min-w-0 items-center gap-3"><div aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-800">{initials}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p title={email ?? undefined} className="max-w-full truncate font-semibold">{email ?? t("Обліковий запис", "Account")}</p><span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">{t("Захищена сесія", "Secure session")}</span></div>{date ? <p className="mt-1 text-xs text-muted-foreground">{t("У системі з", "Member since")} {date}</p> : null}</div></div><div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0"><Link href="/settings" className={buttonVariants({ variant: "outline" })}><Settings2Icon data-icon="inline-start" />{t("Налаштування", "Settings")}</Link><form action={signOutAction}><Button variant="outline" type="submit" className="w-full"><LogOutIcon data-icon="inline-start" />{t("Вийти", "Sign out")}</Button></form></div></CardContent></Card>
    <div className="grid gap-3 sm:grid-cols-3">{shortcuts.map((item) => <Link key={item.href} href={item.href} className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-300"><div className="flex items-center justify-between"><span className="rounded-lg bg-blue-50 p-2 text-blue-700"><item.icon className="size-5" /></span><ArrowRightIcon className="size-4 text-slate-400 group-hover:text-blue-700" /></div><h3 className="mt-4 font-semibold">{item.title}</h3><p className="mt-1 text-xs leading-5 text-slate-600">{item.summary}</p></Link>)}</div>
    <div className="grid gap-4 md:grid-cols-2"><Card><CardHeader><CardTitle>{t("Дані облікового запису", "Account details")}</CardTitle><CardDescription>{t("Інформація про ваш акаунт", "Your account information")}</CardDescription></CardHeader><CardContent><dl className="divide-y divide-slate-100">{rows.map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="max-w-full break-all text-right font-medium">{value}</dd></div>)}</dl></CardContent></Card><Card><CardHeader><CardTitle>{t("Безпека та сесія", "Security and session")}</CardTitle><CardDescription>{t("Керування доступом", "Access management")}</CardDescription></CardHeader><CardContent className="space-y-3"><div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900"><ShieldCheckIcon className="size-4 shrink-0" />{t("Серверна сесія активна", "Server session is active")}</div><p className="text-sm leading-6 text-muted-foreground">{t("Для входу використовується Supabase Auth. Вийти з поточної сесії можна кнопкою вгорі.", "Sign-in is managed by Supabase Auth. Use the button above to end this session.")}</p></CardContent></Card></div>
  </div>;
}
