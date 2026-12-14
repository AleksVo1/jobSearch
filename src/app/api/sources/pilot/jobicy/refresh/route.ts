import { jobicyPilotRoutes } from "@/server/connectors/external-source-stage3/jobicy-pilot-runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 25;

const handle = jobicyPilotRoutes.refresh;
export const POST = handle;
// The owner-only gate decides whether this operation exists; no automatic OPTIONS/HEAD.
export const GET = handle;
export const HEAD = handle;
export const OPTIONS = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
