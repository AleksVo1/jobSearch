"use client";

import Link from "next/link";

import { useLanguage } from "@/components/providers/language-provider";
import { buttonVariants } from "@/components/ui/button";

export function VacancyFeedPagination({
  page,
  previousHref,
  nextHref,
}: {
  page: number;
  previousHref?: string;
  nextHref?: string;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const outline = buttonVariants({ variant: "outline", size: "sm" });

  return (
    <nav data-native-i18n aria-label={uk ? "Сторінки вакансій" : "Vacancy pages"} className="flex flex-wrap items-center justify-center gap-2">
      {previousHref && <>
        <Link href={previousHref} className={outline}>{uk ? "← Попередня" : "← Previous"}</Link>
        <Link href={previousHref} className={outline}>{page - 1}</Link>
      </>}
      <span aria-current="page" className={buttonVariants({ variant: "secondary", size: "sm" })}>{page}</span>
      {nextHref && <>
        <Link href={nextHref} className={outline}>{page + 1}</Link>
        <Link href={nextHref} className={outline}>{uk ? "Наступна →" : "Next →"}</Link>
      </>}
    </nav>
  );
}
