import { EnglishHubClient } from "@/components/english-learning/english-hub-client";

const availableTabs = ["dashboard", "grammar", "speaking"] as const;
type EnglishHubTab = (typeof availableTabs)[number];

export default async function EnglishLearningPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const initialTab: EnglishHubTab = availableTabs.includes(params.tab as EnglishHubTab)
    ? (params.tab as EnglishHubTab)
    : "dashboard";

  return <EnglishHubClient initialTab={initialTab} />;
}
