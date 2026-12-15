import { redirect } from "next/navigation";

import { sourceSettingsHref, type SyncSearchParams } from "@/app/settings/sync-summary";

export const dynamic = "force-dynamic";

// Retain old bookmarks; only Settings reads source data or starts a sync.
export default async function SourcesPage({ searchParams }: { searchParams?: Promise<SyncSearchParams> }) {
  redirect(sourceSettingsHref(await searchParams));
}
