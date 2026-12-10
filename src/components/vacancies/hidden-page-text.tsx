"use client";

import { PageIntro } from "@/components/common/page-intro";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/providers/language-provider";

export function HiddenPageIntro({ count }: { count: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return <div data-native-i18n><PageIntro title={uk ? "Приховані вакансії" : "Hidden vacancies"} description={uk ? "Приховані вакансії не відображаються в основній стрічці, доки ви їх не відновите." : "Hidden vacancies stay outside the main feed until you restore them."} meta={<span className="text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{count}</strong> {uk ? "приховано" : "hidden"}</span>} /></div>;
}

export function HiddenPageEmpty({ hasItems }: { hasItems: boolean }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return <Card data-native-i18n><CardHeader><CardTitle>{hasItems ? (uk ? "Вакансій не знайдено" : "No vacancies found") : (uk ? "Немає прихованих вакансій" : "No hidden vacancies")}</CardTitle><CardDescription>{hasItems ? (uk ? "Змініть або скиньте фільтри, щоб побачити вакансії." : "Change or clear your filters to see more vacancies.") : (uk ? "Приховані вакансії з’являться тут; їх можна буде відновити." : "Hidden vacancies will appear here and can be restored.")}</CardDescription></CardHeader></Card>;
}

export function HiddenPaginationText({ kind, page, total }: { kind: "previous" | "next" | "page"; page?: number; total?: number }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return <span data-native-i18n>{kind === "previous" ? (uk ? "Попередня" : "Previous") : kind === "next" ? (uk ? "Наступна" : "Next") : `${uk ? "Сторінка" : "Page"} ${page} / ${total}`}</span>;
}
