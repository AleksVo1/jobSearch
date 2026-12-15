"use client";

import Link from "next/link";
import { GetFilterSelect } from "@/components/common/get-filter-select";
import { useLanguage } from "@/components/providers/language-provider";
import { PageIntro } from "@/components/common/page-intro";
import { notificationFocusClass } from "@/components/notifications/styles";
import { buttonVariants } from "@/components/ui/button";

const filterActionClass = `min-h-10 px-2 pointer-coarse:min-h-11 ${notificationFocusClass}`;

export function NotificationIntro({ unread, total }: { unread: number; total: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return <PageIntro title={uk ? "Сповіщення про вакансії" : "Vacancy notifications"} description={uk ? "Нові відповідні вакансії зі збережених джерел." : "New matching vacancies from connected sources."} meta={<span className="text-sm text-muted-foreground">{uk ? `Непрочитані: ${unread} · Усього: ${total}` : `${unread} unread · ${total} total`}</span>} />;
}

export function NotificationFilters({ search, status, sort, type, maxLength }: { search: string; status: string; sort: string; type?: string; maxLength: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const title = uk ? "Фільтри" : "Filters";
  const statusOptions = [
    { value: "all", label: uk ? "Усі" : "All" },
    { value: "unread", label: uk ? "Непрочитані" : "Unread" },
    { value: "read", label: uk ? "Прочитані" : "Read" },
  ];
  const sortOptions = [
    { value: "newest", label: uk ? "Найновіші" : "Newest" },
    { value: "oldest", label: uk ? "Найстаріші" : "Oldest" },
  ];

  return (
    <form key={JSON.stringify([search, status, sort, type])} action="/notifications" method="get"
      aria-label={title} data-native-i18n
      className="grid min-w-0 content-start gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm">
      <h2 className="font-semibold">{title}</h2>
      {type && <input type="hidden" name="type" value={type} />}
      <label className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">{uk ? "Пошук" : "Search"}</span>
        <input name="search" maxLength={maxLength} defaultValue={search}
          placeholder={uk ? "Заголовок або текст" : "Title or message"}
          className="min-h-10 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground sm:text-sm pointer-coarse:min-h-11" />
      </label>
      <GetFilterSelect name="status" label={uk ? "Стан" : "Status"} options={statusOptions} defaultValue={status} />
      <GetFilterSelect name="sort" label={uk ? "Сортування" : "Sort"} options={sortOptions} defaultValue={sort} />
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" className={buttonVariants({ size: "sm", className: filterActionClass })}>
          {uk ? "Застосувати" : "Apply"}
        </button>
        <Link href="/notifications" className={buttonVariants({ variant: "outline", size: "sm", className: filterActionClass })}>
          {uk ? "Скинути" : "Clear"}
        </Link>
      </div>
    </form>
  );
}

export function NotificationEmpty({ filtered, invalidLimit }: { filtered: boolean; invalidLimit?: number }) {
  const { language } = useLanguage();
  if (invalidLimit) return <p role="alert" className="rounded-xl border border-destructive/50 bg-card p-4 text-sm text-card-foreground">{language === "uk"
    ? `Некоректний запит. Введіть один пошуковий запит до ${invalidLimit} символів.`
    : `Invalid search. Enter a single search term of up to ${invalidLimit} characters.`}</p>;
  return <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">{language === "uk" ? (filtered ? "За цими фільтрами сповіщень не знайдено." : "Сповіщень поки немає.") : (filtered ? "No notifications match these filters." : "No notifications yet.")}</div>;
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
      {previous && <Link href={previous} aria-label={uk ? "Попередня сторінка" : "Previous page"} className={buttonVariants({ variant: "outline", className: notificationFocusClass })}>←</Link>}
      <span className="px-2 text-sm">{uk ? "Сторінка" : "Page"} {page} / {total}</span>
      {next && <Link href={next} aria-label={uk ? "Наступна сторінка" : "Next page"} className={buttonVariants({ variant: "outline", className: notificationFocusClass })}>→</Link>}
    </nav>
  );
}
