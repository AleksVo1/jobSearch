import { inArray } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";

function normalized(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("uk").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

function key(company: string, title: string) {
  const c = normalized(company);
  const t = normalized(title);
  if (!c || !t || ["unknown", "confidential", "not specified", "невідомо"].includes(c)) return null;
  return JSON.stringify([c, t]);
}

export async function findRelatedVacancyStatuses(visible: Array<{ id: string; companyName: string; title: string }>, appliedIds: string[], hiddenIds: string[]) {
  const ids = Array.from(new Set([...appliedIds, ...hiddenIds]));
  const results = new Map<string, { applied: boolean; hidden: boolean }>();
  if (!ids.length || !visible.length) return results;
  const applied = new Set(appliedIds);
  const hidden = new Set(hiddenIds);
  const rows = await getDb().select({ id: vacancies.id, companyName: vacancies.companyName, title: vacancies.title }).from(vacancies).where(inArray(vacancies.id, ids));
  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const k = key(row.companyName, row.title);
    if (k) grouped.set(k, [...(grouped.get(k) ?? []), row]);
  }
  for (const vacancy of visible) {
    const k = key(vacancy.companyName, vacancy.title);
    const related = k ? (grouped.get(k) ?? []).filter((row) => row.id !== vacancy.id) : [];
    if (related.length) results.set(vacancy.id, { applied: related.some((row) => applied.has(row.id)), hidden: related.some((row) => hidden.has(row.id)) });
  }
  return results;
}
