import alasql from "alasql";

import { sqlTrainerExercises, sqlTrainerTables } from "@/features/sql-trainer/exercises";

const MAX_QUERY_LENGTH = 5_000;
const MAX_RESULT_ROWS = 100;
const MAX_JOIN_CLAUSES = 4;

type SqlRow = Record<string, unknown>;

const expectedRowsCache = new Map<string, SqlRow[]>();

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

function countCommaTablesInFrom(stripped: string) {
  let maxCommaTables = 0;
  const fromClauses = stripped.matchAll(
    /\bfrom\s+([\s\S]*?)(?=\b(?:where|group|having|order|limit|join|left|right|inner|outer|cross|union|except|intersect)\b|\)|$)/giu
  );
  for (const match of fromClauses) {
    const segment = match[1]?.trim() ?? "";
    if (!segment) continue;
    // Count top-level commas outside parentheses (subqueries)
    let depth = 0;
    let commas = 0;
    for (const char of segment) {
      if (char === "(") depth += 1;
      else if (char === ")") depth = Math.max(0, depth - 1);
      else if (char === "," && depth === 0) commas += 1;
    }
    maxCommaTables = Math.max(maxCommaTables, commas + 1);
  }
  return maxCommaTables;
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
  if (/\bcross\s+join\b/iu.test(stripped)) {
    throw new Error("CROSS JOIN queries are not allowed in the SQL trainer.");
  }
  const joinCount = (stripped.match(/\bjoin\b/giu) ?? []).length;
  if (joinCount > MAX_JOIN_CLAUSES || countCommaTablesInFrom(stripped) > 2) {
    throw new Error("Query joins too many tables. Use explicit JOIN conditions (up to 4 joins).");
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

function getExpectedRows(exerciseId: string, expectedQuery: string, db: alasql.Database) {
  const cached = expectedRowsCache.get(exerciseId);
  if (cached) return cached;
  const computed = executeQuery(db, validateReadOnlyQuery(expectedQuery));
  expectedRowsCache.set(exerciseId, computed);
  return computed;
}

export function runSqlTrainerQuery(exerciseId: string, query: string) {
  const exercise = sqlTrainerExercises.find((item) => item.id === exerciseId);
  if (!exercise) throw new Error("Exercise not found.");

  const safeQuery = validateReadOnlyQuery(query);
  const db = createTrainingDatabase();

  try {
    const rows = executeQuery(db, safeQuery);
    const expectedRows = getExpectedRows(exercise.id, exercise.expectedQuery, db);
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
