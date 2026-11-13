import { notFound } from "next/navigation";

import { GrammarLab } from "@/components/english-learning/grammar-lab";
import { grammarCatalogTopics } from "@/features/english-learning/grammar";

export default async function GrammarPracticePage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  const { topicId } = await params;
  const topic = grammarCatalogTopics.find(
    (item) => item.id === topicId && item.status === "available"
  );

  if (!topic) notFound();

  return <GrammarLab initialTopicId={topic.id} practiceOnly />;
}
