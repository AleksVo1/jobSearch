"use client";

import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
import { useLanguage } from "@/components/providers/language-provider";
import { buttonVariants } from "@/components/ui/button";
import type { vacancyFeedEmptyMode } from "@/features/vacancies/feed-empty";

export function VacancyFeedEmpty({
  mode,
  firstPageHref,
}: {
  mode: ReturnType<typeof vacancyFeedEmptyMode>;
  firstPageHref: string;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const copy = mode === "first-page" ? {
    title: uk ? "На цій сторінці немає вакансій" : "No vacancies on this page",
    description: uk ? "Поверніться на першу сторінку зі збереженими фільтрами." : "Return to page one without losing your filters.",
    label: uk ? "На першу сторінку" : "Go to page one",
    href: firstPageHref,
  } : mode === "clear-filters" ? {
    title: uk ? "За цими фільтрами вакансій немає" : "No vacancies match these filters",
    description: uk ? "Змініть або скиньте фільтри, щоб переглянути більше вакансій." : "Change or clear your filters to see more vacancies.",
    label: uk ? "Скинути фільтри" : "Clear filters",
    href: "/vacancies#vacancy-list",
  } : {
    title: uk ? "У стрічці ще немає вакансій" : "No vacancies in your feed yet",
    description: uk ? "Перевірте підключені джерела та результати останньої синхронізації." : "Check connected sources and the results of the last sync.",
    label: uk ? "Налаштування джерел" : "Open source settings",
    href: "/settings",
  };
  return (
    <div data-native-i18n>
      <EmptyState
        title={copy.title}
        description={copy.description}
        action={<Link href={copy.href} className={buttonVariants({ size: "sm" })}>{copy.label}</Link>}
      />
    </div>
  );
}
