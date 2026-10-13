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

function validateReadOnlyQuery(query: string) {
  const trimmed = query.trim();
  if (!trimmed) throw new Error("Enter a SQL query.");
  if (trimmed.length > MAX_QUERY_LENGTH) throw new Error("The query is too long.");

  const withoutTrailingSemicolon = trimmed.replace(/;\s*$/u, "");
  if (!/^select\b/iu.test(withoutTrailingSemicolon)) {
    throw new Error("Only SELECT queries are allowed in the trainer.");
  }
  if (/;|--|\/\*/u.test(withoutTrailingSemicolon)) {
    throw new Error("Run one SELECT query without SQL comments.");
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
