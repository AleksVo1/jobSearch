import alasql from "alasql";

import { sqlTrainerExercises, sqlTrainerTables } from "@/features/sql-trainer/exercises";

const MAX_QUERY_LENGTH = 5_000;
const MAX_RESULT_ROWS = 100;

type SqlRow = Record<string, unknown>;

function normalizeRows(rows: SqlRow[]) {
  return rows
    .map((row) =>
      Object.fromEntries(
        Object.entries(row)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, value]) => [key.toLowerCase(), value instanceof Date ? value.toISOString() : value])
      )
    )
    .map((row) => JSON.stringify(row))
    .sort();
}

function isSameResult(actual: SqlRow[], expected: SqlRow[]) {
  const left = normalizeRows(actual);
  const right = normalizeRows(expected);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

const FORBIDDEN_SQL_KEYWORDS =
  /\b(?:into|outfile|dumpfile|load|source|require|attach|detach|create|drop|alter|insert|update|delete|merge|truncate|exec|execute|call|begin|commit|rollback|pragma|use|set|search|graph|grant|revoke|function|eval|constructor|prototype|__proto__|process|global|globalthis)\b/iu;

const FORBIDDEN_ALASQL_FUNCTIONS =
  /\b(?:json|txt|csv|tsv|xlsx|xls|html|tab|xml|indexeddb|localstorage|file|fetch|http|https)\s*\(/iu;

function stripSqlStringLiterals(query: string) {
  return query.replace(/'(?:''|[^'])*'/g, "''").replace(/"(?:""|[^"])*"/g, '""');
}

export function validateReadOnlyQuery(query: string) {
  const trimmed = query.trim();
  if (!trimmed) throw new Error("Enter a SQL query.");
  if (trimmed.length > MAX_QUERY_LENGTH) throw new Error("The query is too long.");

  const withoutTrailingSemicolon = trimmed.replace(/;\s*$/u, "");
  const stripped = stripSqlStringLiterals(withoutTrailingSemicolon);

  if (!/^select\b/iu.test(stripped)) {
    throw new Error("Only SELECT queries are allowed in the trainer.");
  }
  if (/;|--|\/\*/u.test(stripped)) {
    throw new Error("Run one SELECT query without SQL comments.");
  }
  // Block alasql JS expression backticks, object property dereferencing (->), and casts/eval vectors
  if (/[`\\]|->|::/u.test(stripped)) {
    throw new Error("Unsupported SQL syntax. Use standard read-only SELECT queries only.");
  }
  if (FORBIDDEN_SQL_KEYWORDS.test(stripped) || FORBIDDEN_ALASQL_FUNCTIONS.test(stripped)) {
    throw new Error("Only read-only SELECT queries on the training tables are allowed.");
  }
  if (/https?:\/\//iu.test(withoutTrailingSemicolon)) {
    throw new Error("External URLs are not allowed in SQL Trainer queries.");
  }
  return withoutTrailingSemicolon;
}

function createTrainingDatabase() {
  const db = new alasql.Database();
  const tables = db.tables as unknown as Record<string, { data: SqlRow[] }>;

  for (const table of sqlTrainerTables) {
    const columns = table.columns
      .map((column) => `${column.name} ${column.type}`)
      .join(", ");
    db.exec(`CREATE TABLE ${table.name} (${columns})`);
    tables[table.name].data = table.rows.map((row) => ({ ...row }));
  }

  return db;
}

function executeQuery(db: alasql.Database, query: string) {
  const result = db.exec(query) as unknown;
  if (!Array.isArray(result)) throw new Error("The SELECT query did not return a result table.");
  return result as SqlRow[];
}

export function runSqlTrainerQuery(exerciseId: string, query: string) {
  const exercise = sqlTrainerExercises.find((item) => item.id === exerciseId);
  if (!exercise) throw new Error("Exercise not found.");

  const safeQuery = validateReadOnlyQuery(query);
  const db = createTrainingDatabase();

  try {
    const rows = executeQuery(db, safeQuery);
    const expectedRows = executeQuery(db, validateReadOnlyQuery(exercise.expectedQuery));
    const limitedRows = rows.slice(0, MAX_RESULT_ROWS);

    return {
      isCorrect: isSameResult(rows, expectedRows),
      columns: limitedRows.length ? Object.keys(limitedRows[0]) : [],
      rows: limitedRows,
      rowCount: rows.length,
      truncated: rows.length > MAX_RESULT_ROWS,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown SQL error.";
    throw new Error(message.replace(/^Parse error[^:]*:/u, "Syntax error:").slice(0, 500));
  }
}
