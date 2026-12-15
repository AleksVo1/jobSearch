import type { Metadata } from "next";
import { z } from "zod";

import { HrAgentWorkspace } from "@/components/hr-agent/hr-agent-workspace";

export const metadata: Metadata = {
  title: "HR Agent | JobSearch",
  robots: { index: false, follow: false },
};

export default async function HrAgentPage({ searchParams }: {
  searchParams: Promise<{ vacancyId?: string | string[] }>;
}) {
  const { vacancyId } = await searchParams;
  const parsed = z.string().uuid().safeParse(vacancyId);
  const initialVacancyId = parsed.success ? parsed.data.toLowerCase() : "";
  return <HrAgentWorkspace key={initialVacancyId} initialVacancyId={initialVacancyId}
    invalidLink={vacancyId !== undefined && !parsed.success} />;
}
