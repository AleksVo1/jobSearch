"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { PageIntro } from "@/components/common/page-intro";
import { buttonVariants } from "@/components/ui/button";

export function NotificationIntro({ unread, total }: { unread: number; total: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return <PageIntro title={uk ? "Сповіщення про вакансії" : "Vacancy notifications"} description={uk ? "Нові відповідні вакансії зі збережених джерел." : "New matching vacancies from connected sources."} meta={<span className="text-sm text-muted-foreground">{uk ? `Непрочитані: ${unread} · Усього: ${total}` : `${unread} unread · ${total} total`}</span>} />;
}

export function NotificationFilters({ search, status, sort, type, maxLength }: { search: string; status: string; sort: string; type?: string; maxLength: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const control = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm";
  return <form action="/notifications" className="grid content-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-semibold">{uk ? "Фільтри" : "Filters"}</h2>
    {type && <input type="hidden" name="type" value={type} />}
    <input className={control} name="search" maxLength={maxLength} defaultValue={search} placeholder={uk ? "Пошук" : "Search"} aria-label={uk ? "Пошук" : "Search"} />
    <select className={control} name="status" defaultValue={status} aria-label={uk ? "Стан" : "Status"}><option value="all">{uk ? "Усі" : "All"}</option><option value="unread">{uk ? "Непрочитані" : "Unread"}</option><option value="read">{uk ? "Прочитані" : "Read"}</option></select>
    <select className={control} name="sort" defaultValue={sort} aria-label={uk ? "Сортування" : "Sort"}><option value="newest">{uk ? "Найновіші" : "Newest"}</option><option value="oldest">{uk ? "Найстаріші" : "Oldest"}</option></select>
    <div className="grid grid-cols-2 gap-2"><button className={buttonVariants({ size: "sm" })}>{uk ? "Застосувати" : "Apply"}</button><Link href="/notifications" className={buttonVariants({ variant: "outline", size: "sm" })}>{uk ? "Скинути" : "Clear"}</Link></div>
  </form>;
}

export function NotificationEmpty({ filtered, invalidLimit }: { filtered: boolean; invalidLimit?: number }) {
  const { language } = useLanguage();
  if (invalidLimit) return <p role="alert" className="text-sm text-destructive">{language === "uk"
    ? `Некоректний запит. Введіть один пошуковий запит до ${invalidLimit} символів.`
    : `Invalid search. Enter a single search term of up to ${invalidLimit} characters.`}</p>;
  return <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{language === "uk" ? (filtered ? "За цими фільтрами сповіщень не знайдено." : "Сповіщень поки немає.") : (filtered ? "No notifications match these filters." : "No notifications yet.")}</div>;
}

export function NotificationPagination({ page, total, previous, next }: {
  page: number;
  total: number;
  previous?: string;
  next?: string;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return (
    <nav aria-label={uk ? "Сторінки сповіщень" : "Notification pages"} className="flex items-center justify-center gap-2 pt-2">
      {previous && <Link href={previous} aria-label={uk ? "Попередня сторінка" : "Previous page"} className={buttonVariants({ variant: "outline" })}>←</Link>}
      <span className="px-2 text-sm">{uk ? "Сторінка" : "Page"} {page} / {total}</span>
      {next && <Link href={next} aria-label={uk ? "Наступна сторінка" : "Next page"} className={buttonVariants({ variant: "outline" })}>→</Link>}
    </nav>
  );
}
