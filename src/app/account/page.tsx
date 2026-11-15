import { redirect } from "next/navigation";

import { AccountPageContent } from "@/components/auth/account-page-content";
import { getCurrentIdentity } from "@/lib/auth/identity";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");

  return <AccountPageContent email={identity.user.email ?? null} createdAt={identity.user.created_at ?? null} />;
}
