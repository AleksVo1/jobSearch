import { QaLeadsClient } from "@/components/qa-leads/qa-leads-client";
import { QA_LEADS_ACCESS_COOKIE, hasQaLeadsAccess } from "@/lib/auth/qa-leads-access";
import { listCompanyLeads } from "@/server/services/company-lead-service";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function QaLeadsPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");
  if (!hasQaLeadsAccess((await cookies()).get(QA_LEADS_ACCESS_COOKIE)?.value)) redirect("/qa-leads/unlock");
  const { companies, total, stats } = await listCompanyLeads(identity.ownerKey);
  return <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6"><QaLeadsClient initialCompanies={companies} initialTotal={total} initialStats={stats} /></main>;
}
