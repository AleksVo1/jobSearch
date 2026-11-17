import { PageIntro } from "@/components/common/page-intro";
import { QaLeadsClient } from "@/components/qa-leads/qa-leads-client";
import { listCompanyLeads } from "@/server/services/company-lead-service";

export const dynamic = "force-dynamic";

export default async function QaLeadsPage() {
  const companies = await listCompanyLeads();
  return <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6"><PageIntro title="QA ліди" description="Компанії, знайдені через пошук і перевірені за вмістом їхніх сайтів. Gemini не створює контактів: зберігаються лише значення, присутні на сторінці." /><QaLeadsClient initialCompanies={companies} /></main>;
}
