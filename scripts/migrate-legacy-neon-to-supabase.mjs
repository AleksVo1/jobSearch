import dotenv from "dotenv";
import postgres from "postgres";

dotenv.config({ path: ".env.local", quiet: true });

const sourceUrl = process.env.DATABASE_URL;
const targetUrl = process.env.TARGET_DATABASE_URL;
const apply = process.argv.includes("--apply");

if (!sourceUrl || !targetUrl) {
  throw new Error("DATABASE_URL and TARGET_DATABASE_URL must be configured.");
}

const source = postgres(sourceUrl, { max: 1, prepare: false, ssl: "require" });
const target = postgres(targetUrl, { max: 1, prepare: false, ssl: "require" });

const tablesInDependencyOrder = [
  "vacancies",
  "resumes",
  "parser_runs",
  "source_connectors",
  "greenhouse_companies",
  "vacancy_source_links",
  "ai_outputs",
  "ats_checks",
  "cover_letters",
  "hidden_vacancies",
  "saved_vacancies",
  "notifications",
  "applications",
  "qa_questions",
  "qa_answers",
  "qa_ai_runs",
  "resume_builder_documents",
  "resume_builder_versions",
  "resume_builder_imports",
  "resume_builder_exports",
  "hr_user_cases",
  "application_pipeline_events",
  "parser_errors",
];

const batchSize = 100;
const tablesAllowedToHaveTargetData = new Set([
  "resume_builder_documents",
  "resume_builder_versions",
]);

function quoteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

async function getSchemas(sql) {
  const rows = await sql`
    select table_name, string_agg(column_name, ',' order by ordinal_position) as columns
    from information_schema.columns
    where table_schema = 'public' and table_name = any(${tablesInDependencyOrder})
    group by table_name
  `;
  return new Map(rows.map((row) => [row.table_name, row.columns]));
}

async function getCounts(sql) {
  const query = tablesInDependencyOrder
    .map((table) => `select '${table}' as table_name, count(*)::int as count from ${quoteIdentifier(table)}`)
    .join(" union all ");
  const rows = await sql.unsafe(query);
  return Object.fromEntries(rows.map((row) => [row.table_name, row.count]));
}

function assertSameSchemas(sourceSchemas, targetSchemas) {
  for (const table of tablesInDependencyOrder) {
    if (sourceSchemas.get(table) !== targetSchemas.get(table)) {
      throw new Error(`Schema differs for ${table}. Migration stopped before writing data.`);
    }
  }
}

async function copyTable(tx, table) {
  const sourceRows = await source.unsafe(`select * from ${quoteIdentifier(table)}`);
  if (!sourceRows.length) return 0;

  for (let index = 0; index < sourceRows.length; index += batchSize) {
    const batch = sourceRows.slice(index, index + batchSize);
    await tx`insert into ${tx(table)} ${tx(batch)}`;
  }

  return sourceRows.length;
}

async function main() {
  try {
    const [sourceSchemas, targetSchemas, sourceCounts, targetCounts] = await Promise.all([
      getSchemas(source),
      getSchemas(target),
      getCounts(source),
      getCounts(target),
    ]);
    assertSameSchemas(sourceSchemas, targetSchemas);

    const populatedTargetTables = Object.entries(targetCounts)
      .filter(([table, count]) => count > 0 && !tablesAllowedToHaveTargetData.has(table))
      .map(([table]) => table);
    if (populatedTargetTables.length) {
      throw new Error(`Target is not empty: ${populatedTargetTables.join(", ")}. Migration stopped.`);
    }

    if (!apply) {
      console.log(JSON.stringify({ mode: "dry-run", sourceCounts, targetCounts }, null, 2));
      return;
    }

    const copied = await target.begin(async (tx) => {
      const result = {};
      for (const table of tablesInDependencyOrder) {
        result[table] = await copyTable(tx, table);
      }
      return result;
    });

    const verifiedCounts = await getCounts(target);

    for (const table of tablesInDependencyOrder) {
      const expected = sourceCounts[table] + targetCounts[table];
      if (verifiedCounts[table] !== expected) {
        throw new Error(`Verification failed for ${table}: expected ${expected}, got ${verifiedCounts[table]}.`);
      }
    }

    console.log(JSON.stringify({ mode: "applied", copied, verifiedCounts }, null, 2));
  } finally {
    await Promise.all([source.end({ timeout: 5 }), target.end({ timeout: 5 })]);
  }
}

await main();
