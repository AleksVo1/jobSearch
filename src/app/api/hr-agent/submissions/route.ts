import { revalidatePath } from "next/cache";
import { captureSubmissionSchema } from "@/features/hr-agent/submissions";
import { handleSubmissionRequest } from "@/server/services/hr-agent-submission-http";
import { captureHrSubmission } from "@/server/services/hr-agent-submission-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  return handleSubmissionRequest(request, captureSubmissionSchema, async input => { const result = await captureHrSubmission(input); revalidatePath("/applications"); return { ...result, href: `/applications/${result.snapshot.applicationId}` }; });
}
