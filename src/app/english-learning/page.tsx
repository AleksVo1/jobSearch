import { headers } from "next/headers";
import { isLiveSpeakingPilot, liveSpeakingConfig } from "@/server/services/live-speaking-config";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { getEnglishPracticeScope } from "@/lib/auth/english-practice-scope";
import { EnglishHubClient } from "@/components/english-learning/english-hub-client";
import { getGrammarCatalog } from "@/features/english-learning/grammar";

const availableTabs = ["dashboard", "words", "grammar", "speaking", "mistakes", "placement", "coach"] as const;

export default async function EnglishLearningPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; practice?: string; level?: string }>;
}) {
  const params = await searchParams;
  const identity = await getCurrentIdentity();
  const tab = availableTabs.find((id) => id === params.tab);
  const initialTab = !tab || (tab === "coach" && !identity.user) ? "dashboard" : tab;
  const scope = getEnglishPracticeScope(identity.ownerKey);
  const pilot = initialTab === "dashboard" || (initialTab === "speaking" && params.practice !== "review")
    ? liveSpeakingConfig() : null;
  const liveSpeaking = Boolean(pilot && isLiveSpeakingPilot(pilot, (await headers()).get("host"), identity));
  const catalog = initialTab === "grammar" || initialTab === "dashboard" ? getGrammarCatalog() : [];

  return (
    <EnglishHubClient
      key={scope}
      initialTab={initialTab}
      userId={identity.user?.id}
      guestId={identity.user ? undefined : scope}
      practiceScope={scope}
      liveSpeaking={liveSpeaking}
      initialSpeakingMode={params.practice === "review" ? "studio" : "live"}
      catalog={catalog}
      phraseDay={new Date().getUTCDay()}
      initialLevel={catalog.find((item) => item.level === params.level)?.level}
      autoStart={initialTab === "words" && params.practice === "1"}
    />
  );
}
