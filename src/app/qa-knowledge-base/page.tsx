import { QaKnowledgeBaseClient } from "@/components/qa/qa-knowledge-base-client";
import { qaKnowledgeBaseCategories } from "@/features/qa-knowledge-base/types";

export const dynamic = "force-dynamic";

export default async function QaKnowledgeBasePage({ searchParams }: { searchParams: Promise<{ search?: string; category?: string }> }) {
  const params = await searchParams;
  const category = qaKnowledgeBaseCategories.find((item) => item === params.category) ?? "all";
  return <QaKnowledgeBaseClient initialSearch={typeof params.search === "string" ? params.search.slice(0, 200) : ""} initialCategory={category} />;
}
