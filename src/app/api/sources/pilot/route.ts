import { jobicyPilotRoutes } from "@/server/connectors/external-source-stage3/jobicy-pilot-runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 5;

const handle = jobicyPilotRoutes.list;

export const GET = handle;
// Explicitly deny other methods through the same privacy/auth gate, including
// Next's otherwise automatic public OPTIONS and GET-backed HEAD.
export const HEAD = handle;
export const OPTIONS = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
