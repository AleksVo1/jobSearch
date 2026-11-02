import { notFound } from "next/navigation";
import { z } from "zod";
import { ApplicationWorkspace } from "@/components/applications/application-workspace";
export const dynamic = "force-dynamic";
export default async function ApplicationWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const parsed = z.string().uuid().safeParse((await params).id);
  if (!parsed.success) notFound();
  return <ApplicationWorkspace key={parsed.data} applicationId={parsed.data} />;
}
