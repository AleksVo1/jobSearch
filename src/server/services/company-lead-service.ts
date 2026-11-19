import { and, count, desc, eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { companies } from "@/lib/db/schema";
import { COMPANY_LEAD_PAGE_SIZE } from "@/features/qa-leads/lead-pagination";

export const companyLeadStatuses = ["new", "contacted", "replied", "not_interested"] as const;
export type CompanyLeadStatus = (typeof companyLeadStatuses)[number];
export type CompanyLeadStats = { total: number; new: number; contacted: number; replied: number; not_interested: number };

export async function listCompanyLeads(ownerKey: string, page = 1) {
  const [rows, totalRows, grouped] = await Promise.all([
    getDb().select().from(companies).where(eq(companies.ownerKey, ownerKey)).orderBy(sql`case when ${companies.status} = 'new' then 0 else 1 end`, desc(companies.updatedAt), desc(companies.id)).limit(COMPANY_LEAD_PAGE_SIZE).offset((page - 1) * COMPANY_LEAD_PAGE_SIZE),
    getDb().select({ value: count() }).from(companies).where(eq(companies.ownerKey, ownerKey)),
    getDb().select({ status: companies.status, value: count() }).from(companies).where(eq(companies.ownerKey, ownerKey)).groupBy(companies.status),
  ]);
  const stats: CompanyLeadStats = { total: totalRows[0]?.value ?? 0, new: 0, contacted: 0, replied: 0, not_interested: 0 };
  for (const row of grouped) stats[row.status] = row.value;
  return { companies: rows, total: stats.total, stats };
}

export async function updateCompanyLeadStatus(id: string, status: CompanyLeadStatus, ownerKey: string) {
  const [updated] = await getDb()
    .update(companies)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(companies.id, id), eq(companies.ownerKey, ownerKey)))
    .returning();
  return updated ?? null;
}

export async function deleteCompanyLead(id: string, ownerKey: string) {
  const [deleted] = await getDb().delete(companies).where(and(eq(companies.id, id), eq(companies.ownerKey, ownerKey))).returning({ id: companies.id });
  return Boolean(deleted);
}
