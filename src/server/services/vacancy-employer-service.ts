import { and, asc, desc, gt, inArray, isNull, or, sql } from "drizzle-orm";

import { vacancySources } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";
import { vacancyOwnedBy } from "@/server/services/vacancy-access";

const batchSize = 6;

export async function listVacancyEmployers(cursor: string, ownerKey: string) {
  const companyKey = sql<string>`lower(regexp_replace(btrim(${vacancies.companyName}), '[[:space:]]+', ' ', 'g')) collate "C"`;
  const rows = await getDb()
    .selectDistinctOn([companyKey], {
      key: companyKey.as("company_key"),
      name: vacancies.companyName,
      vacancyUrl: vacancies.vacancyUrl,
      source: vacancies.source,
    })
    .from(vacancies)
    .where(and(
      vacancyOwnedBy(ownerKey),
      inArray(vacancies.source, [...vacancySources]),
      gt(companyKey, cursor),
      sql`char_length(${companyKey}) between 2 and 240`,
      sql`${companyKey} not in ('unknown company', 'confidential', 'компанія прихована', 'невідома компанія')`,
      or(isNull(vacancies.sourcePayload), sql`${vacancies.sourcePayload}->>'kind' is distinct from 'manual_application'`),
    ))
    .orderBy(asc(companyKey), desc(sql`${vacancies.source} = 'dou'`), desc(vacancies.discoveredAt), asc(vacancies.id))
    .limit(batchSize + 1);
  const employers = rows.slice(0, batchSize);
  return { employers, nextCursor: rows.length > batchSize ? employers.at(-1)!.key : null };
}
