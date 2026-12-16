"use client";

import { format } from "date-fns";
import { uk as ukrainian } from "date-fns/locale/uk";
import { useLanguage } from "@/components/providers/language-provider";

export function JobText({ uk, en }: { uk: string; en: string }) {
  const { language } = useLanguage();
  return <span data-native-i18n>{language === "uk" ? uk : en}</span>;
}

export function JobDate({ date, pattern = "dd MMM yyyy" }: { date: Date | string | null | undefined; pattern?: "dd MMM yyyy" | "dd MMM" | "EEE" }) {
  const { language } = useLanguage();
  const parsed = date instanceof Date ? date : date ? new Date(date) : null;
  if (!parsed || !Number.isFinite(parsed.getTime())) {
    return <span data-native-i18n>—</span>;
  }
  return <time data-native-i18n dateTime={parsed.toISOString()}>{format(parsed, pattern, { locale: language === "uk" ? ukrainian : undefined })}</time>;
}
