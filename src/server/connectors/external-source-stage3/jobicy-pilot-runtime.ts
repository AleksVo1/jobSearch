import { headers } from "next/headers";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { createJobicyLocalMount } from "./jobicy-pilot-local-mount";

const mounted = createJobicyLocalMount({
  environment: () => process.env,
  identity: getCurrentIdentity,
});

async function runtime() {
  // The fixture grant and all existing local switches stay strictly local.
  if (process.env.NODE_ENV !== "production" || !process.env.JOBICY_MODE) return mounted;
  const { hostedJobicy } = await import("./jobicy-hosted");
  return hostedJobicy({ environment: () => process.env, identity: getCurrentIdentity }) ?? mounted;
}
export const jobicyPilotRoutes = {
  list: async (request: Request) => (await runtime()).routes.list(request),
  details: async (request: Request) => (await runtime()).routes.details(request),
  refresh: async (request: Request) => (await runtime()).routes.refresh(request),
};
export const getJobicyPilotVacancies = async () =>
  (await runtime()).vacancies(async () => (await headers()).get("host"));
