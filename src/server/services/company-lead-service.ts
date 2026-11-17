import { desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { companies } from "@/lib/db/schema";

export const companyLeadStatuses = ["new", "contacted", "replied", "not_interested"] as const;
export type CompanyLeadStatus = (typeof companyLeadStatuses)[number];

export async function listCompanyLeads() {
  return getDb().select().from(companies).orderBy(desc(companies.updatedAt)).limit(500);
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
