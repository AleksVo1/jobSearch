import en from "./en.json";
import uk from "./uk.json";

export const base = "/preview/landing";
export const media = base + "/media";
export const copy = { uk, en };
export type Locale = keyof typeof copy;
export type DocumentName = keyof typeof uk.docs;
export type Page = keyof typeof uk.meta;
export type Review = { locale: Locale; page: Page };

export function route(locale: Locale, page: Page = "home") {
  return page === "home" ? `${base}/${locale}` : `${base}/${locale}/${page}`;
}

export function reviewPath(segments: string[]): Review | null {
  const [locale, page] = segments;
  if (locale !== "uk" && locale !== "en") return null;
  if (segments.length === 1) return { locale, page: "home" };
  if (segments.length !== 2 || (page !== "faq" && !Object.hasOwn(uk.docs, page))) return null;
  return { locale, page: page as Page };
}
