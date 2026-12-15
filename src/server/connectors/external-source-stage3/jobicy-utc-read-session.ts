import "server-only";
import { sql, type SQLWrapper } from "drizzle-orm";
import type { getDb } from "@/lib/db";
import type { composeJobicyPilotRuntime } from "./jobicy-pilot-compose";
import type { createJobicyPostgresReadPorts } from "./jobicy-postgres-read";

type Hold = NonNullable<Parameters<typeof composeJobicyPilotRuntime>[0]["read"]>["withUtcReadSession"];
type TransactionRoot = Pick<ReturnType<typeof getDb>, "transaction">;
type ReadDatabase = ReturnType<Parameters<typeof createJobicyPostgresReadPorts>[0]["database"]>;
type Options = {
  mode: "synthetic" | "owned-jobicy" | "shared-jobicy";
  // Host and request-scoped catalog authority, not client-supplied data or another auth path.
  authorized?: () => boolean;
  readerRole: () => string | null;
  dedicatedConnection?: () => TransactionRoot;
};
const ROLE = /^[a-z][a-z0-9_]{0,62}$/u;
const SHARED = new Set(["postgres", "anon", "authenticated", "authenticator", "service_role",
  "supabase_admin", "supabase_auth_admin", "jobsearch_jobicy_read_definer"]);
const unavailable = () => new Error("jobicy_utc_read_session_unavailable");

const PROOF = sql`SELECT CURRENT_USER::text AS "currentRole", SESSION_USER::text AS "sessionRole",
  pg_catalog.current_setting('transaction_read_only') AS "readOnly",
  pg_catalog.current_setting('TimeZone') AS "timezone",
  pg_catalog.current_setting('DateStyle') AS "dateStyle",
  r.rolcanlogin AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication) AS "ordinaryLogin"
  FROM pg_catalog.pg_roles AS r WHERE r.rolname = CURRENT_USER`;

/** Unreferenced transaction holder, not a connection/pool factory or a provider/reader. */
export function createJobicyUtcReadSession(options: Options): Hold {
  const approvedRole = (): string | null => {
    try {
      if ((options.mode !== "synthetic" && options.mode !== "owned-jobicy" && options.mode !== "shared-jobicy") ||
          options.authorized?.() !== true) return null;
      const role = options.readerRole();
      if ((options.mode === "owned-jobicy" && role !== "jobsearch_jobicy_reader") ||
          (options.mode === "shared-jobicy" && role !== "jobsearch_jobicy_shared_reader")) return null;
      return typeof role === "string" && ROLE.test(role) && !role.startsWith("pg_") && !SHARED.has(role) ? role : null;
    } catch { return null; }
  };
  return async (run) => {
    const role = approvedRole();
    if (!role || typeof options.dedicatedConnection !== "function") return;
    try {
      await options.dedicatedConnection().transaction(async (tx) => {
        if (approvedRole() !== role) return;
        const rows = await tx.execute(PROOF);
        const proof = rows.length === 1 ? rows[0] : null;
        if (!proof || proof.currentRole !== role || proof.sessionRole !== role || proof.ordinaryLogin !== true ||
            proof.readOnly !== "on" || proof.timezone !== "UTC" || proof.dateStyle !== "ISO, YMD" || approvedRole() !== role) return;

        let open = true;
        const database: ReadDatabase = Object.freeze({
          execute<Row extends Record<string, unknown>>(query: SQLWrapper | string) {
            if (!open || approvedRole() !== role) throw unavailable();
            return tx.execute<Row>(query);
          },
        });
        try {
          await run(Object.freeze({ timezone: "UTC", database }));
          if (approvedRole() !== role) throw unavailable();
        } finally { open = false; }
      }, { accessMode: "read only", isolationLevel: "read committed" });
      if (approvedRole() !== role) throw unavailable();
    } catch {
      // The composer must discard a captured result if the holder failed or
      // lost authorization, including a transaction failure after the callback.
      throw unavailable();
    }
  };
}
