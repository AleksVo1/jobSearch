import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import { ClaimPageContent } from "@/components/auth/claim-page-content";
import { getCurrentIdentity } from "@/lib/auth/identity";

export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");
  const { error } = await searchParams;
  // Repeated failures must not retain consent or hide a second wrong-code message.
  return (
    <ClaimPageContent
      key={error ? randomUUID() : undefined}
      email={identity.user.email ?? null}
      error={typeof error === "string" ? error : undefined}
    />
  );
}
