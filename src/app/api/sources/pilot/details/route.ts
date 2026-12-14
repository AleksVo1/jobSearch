import { jobicyPilotRoutes } from "@/server/connectors/external-source-stage3/jobicy-pilot-runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 5;

const handle = jobicyPilotRoutes.details;

export const GET = handle;
export const HEAD = handle;
export const OPTIONS = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
