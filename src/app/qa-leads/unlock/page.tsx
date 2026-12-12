import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { QaLeadsUnlockForm } from "./qa-leads-unlock-form";

export const dynamic = "force-dynamic";

export default async function QaLeadsUnlockPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");
  if (hasQaLeadsAccess((await cookies()).get(QA_LEADS_ACCESS_COOKIE)?.value)) redirect("/qa-leads");
  return <QaLeadsUnlockForm />;
}
