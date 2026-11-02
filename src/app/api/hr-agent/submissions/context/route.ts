import { submissionContextSchema } from "@/features/hr-agent/submissions";
import { handleSubmissionRequest } from "@/server/services/hr-agent-submission-http";
import { loadHrSubmissionContext } from "@/server/services/hr-agent-submission-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  return handleSubmissionRequest(request, submissionContextSchema, async input => ({ context: (await loadHrSubmissionContext(input)).context }));
}
