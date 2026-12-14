import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const stages = [
  ["0025_external_source_refresh_primitives.sql", false],
  ["0026_jobicy_detail_receipts.sql", false],
  ["0027_jobicy_read_mediation.sql", true],
  ["0028_jobicy_writer_mediation.sql", true],
];
const included = "-- @JOBICY_DDL@";
const source = name => readFileSync(new URL(name, import.meta.url), "utf8");

export function buildJobicyPreviewBootstrap() {
  const template = source("../drizzle/operator/jobicy-preview-template.sql");
  if (template.split(included).length !== 2) throw new Error("Invalid Jobicy bootstrap marker");
  const migration = stages.map(([name, wrapped]) => {
    let sql = source("../drizzle/staged/" + name).replaceAll("--> statement-breakpoint\n", "");
    const transactions = sql.match(/^(?:BEGIN|COMMIT);[ \t]*$/gmu) ?? [];
    if (transactions.length !== (wrapped ? 2 : 0) || (wrapped &&
        (transactions[0].trim() !== "BEGIN;" || transactions[1].trim() !== "COMMIT;" || !sql.trimEnd().endsWith("COMMIT;")))) {
      throw new Error("Unexpected transaction boundary in " + name);
    }
    if (wrapped) sql = sql.replace(/^(?:BEGIN|COMMIT);[ \t]*\n?/gmu, "");
    if (sql.includes("$jobicy_stage_ddl$") || sql.includes("$jobicy_preview_setup$")) throw new Error("Unexpected quoting in " + name);
    return "-- Included from drizzle/staged/" + name + "\n" + sql.trimEnd();
  });
  return template.replace(included, () => migration.join("\n\n"));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 2) throw new Error("No options or secrets are accepted by this generator");
  process.stdout.write(buildJobicyPreviewBootstrap());
}
