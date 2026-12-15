import "server-only";

import { headers } from "next/headers";
import type { NextRequest } from "next/server";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { isAutomaticSyncConfigured, isAutomaticSyncWindow } from "../cron/automatic-sync-schedule";
import { isCronAuthorized } from "../cron/auth";
import { failedJobicySync, pausedJobicySync } from "../connectors/external-source-stage3/jobicy-source-result";

export type { JobicySourceStatus, JobicySyncResult } from "../connectors/external-source-stage3/jobicy-source-result";

async function readRuntime(scheduled = false) {
  if (process.env.NODE_ENV !== "production" || !process.env.JOBICY_MODE ||
      process.env.JOBICY_READ_AUDIENCE !== "signed-in") return null;
  const { hostedJobicy } = await import("../connectors/external-source-stage3/jobicy-hosted");
  return hostedJobicy({ environment: () => process.env, identity: getCurrentIdentity }, undefined, scheduled ? {
    authorize: request => isAutomaticSyncConfigured() && isAutomaticSyncWindow() && isCronAuthorized(request),
  } : undefined);
}

export async function readJobicySourceStatus() {
  try { return await (await readRuntime())?.sourceStatus(await headers()) ?? null; }
  catch { return null; }
}

/** Only called from the Settings Server Action; no user-selected IDs or scopes cross this boundary. */
export async function requestJobicySourceSync() {
  try { return await (await readRuntime())?.requestSourceSync(await headers()) ?? pausedJobicySync; }
  catch { return failedJobicySync; }
}

/** Participates in the existing schedule only, with the same protected authorization and catalog limit. */
export async function requestScheduledJobicySourceSync(request: NextRequest) {
  if (process.env.JOBICY_SYNC_AUDIENCE !== "signed-in") return null;
  try {
    if (!isAutomaticSyncConfigured() || !isAutomaticSyncWindow() || !isCronAuthorized(request)) return null;
    return await (await readRuntime(true))?.scheduledSourceSync(request) ?? null;
  } catch { return failedJobicySync; }
}
