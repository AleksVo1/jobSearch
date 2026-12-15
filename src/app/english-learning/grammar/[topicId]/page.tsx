import { notFound } from "next/navigation";

import { GrammarLab } from "@/components/english-learning/grammar-lab";
import { getGrammarLesson } from "@/features/english-learning/grammar";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { getEnglishPracticeScope } from "@/lib/auth/english-practice-scope";

export default async function GrammarPracticePage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  const { topicId } = await params;
  const lesson = getGrammarLesson(topicId);
  if (!lesson) notFound();

  const { ownerKey } = await getCurrentIdentity();
  const scope = getEnglishPracticeScope(ownerKey);
  return <GrammarLab key={`${scope}:${topicId}`} {...lesson} practiceScope={scope} />;
}
