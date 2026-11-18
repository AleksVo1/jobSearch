import { count, desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { companies } from "@/lib/db/schema";
import { COMPANY_LEAD_PAGE_SIZE } from "@/features/qa-leads/lead-pagination";

export const companyLeadStatuses = ["new", "contacted", "replied", "not_interested"] as const;
export type CompanyLeadStatus = (typeof companyLeadStatuses)[number];

export async function listCompanyLeads(page = 1) {
  const [rows, totalRows] = await Promise.all([
    getDb().select().from(companies).orderBy(desc(companies.updatedAt), desc(companies.id)).limit(COMPANY_LEAD_PAGE_SIZE).offset((page - 1) * COMPANY_LEAD_PAGE_SIZE),
    getDb().select({ value: count() }).from(companies),
  ]);
  return { companies: rows, total: totalRows[0]?.value ?? 0 };
}

export async function updateCompanyLeadStatus(id: string, status: CompanyLeadStatus) {
  const [updated] = await getDb()
    .update(companies)
    .set({ status, updatedAt: new Date() })
    .where(eq(companies.id, id))
    .returning();
  return updated ?? null;
}

export async function deleteCompanyLead(id: string) {
  const [deleted] = await getDb().delete(companies).where(eq(companies.id, id)).returning({ id: companies.id });
  return Boolean(deleted);
}
