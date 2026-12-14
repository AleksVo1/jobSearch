import { headers } from "next/headers";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { createJobicyLocalMount } from "./jobicy-pilot-local-mount";

const mounted = createJobicyLocalMount({
  environment: () => process.env,
  identity: getCurrentIdentity,
});

export const jobicyPilotRoutes = mounted.routes;
export const getJobicyPilotVacancies = () => mounted.vacancies(async () => (await headers()).get("host"));
