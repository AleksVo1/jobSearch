import "server-only";

import postgres from "postgres";

type BudgetTarget = { budgetUrl: string; ca: string | undefined };

let active: (BudgetTarget & { client: ReturnType<typeof postgres> }) | undefined;

export async function reserveVoicePilotAttempt({ budgetUrl, ca }: BudgetTarget, actor: string): Promise<unknown> {
  if (!active) {
    // Do not inherit the application's ssl:"require" (unverified) or its
    // broad data login for the reservation. Connect with the scoped role and
    // verify Supabase's hostname and certificate chain.
    const endpoint = new URL(budgetUrl);
    // postgres-js would forward this UI/driver hint as a server startup
    // parameter. We disable prepared statements with the actual client option.
    endpoint.searchParams.delete("pgbouncer");
    active = { budgetUrl, ca, client: postgres(endpoint.toString(), {
      max: 1, prepare: false, connect_timeout: 2, idle_timeout: 10,
      ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
      connection: { application_name: "jobsearch_live_voice" },
    }) };
  }
  if (active.budgetUrl !== budgetUrl || active.ca !== ca) return "disabled";
  return active.client.begin(async sql => {
    await sql`SELECT set_config('statement_timeout', '1500ms', true), set_config('lock_timeout', '500ms', true)`;
    const [row] = await sql`SELECT jobsearch_voice_private.reserve(${actor}) AS reservation`;
    return row?.reservation;
  });
}
