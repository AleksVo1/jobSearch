import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
let database: ReturnType<typeof drizzle> | undefined;

function requiresSsl(value: string) {
  try {
    const hostname = new URL(value).hostname;
    return hostname !== "localhost" && hostname !== "127.0.0.1";
  } catch {
    return true;
  }
}

function isPgbouncerConnection(value: string) {
  try {
    const url = new URL(value);
    return url.hostname.includes("pooler") || url.searchParams.get("pgbouncer") === "true";
  } catch {
    return false;
  }
}

export function getDb() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (database) return database;

  const client = postgres(connectionString, {
    max: Math.max(1, Math.min(10, Number.parseInt(process.env.DB_POOL_MAX ?? (process.env.NODE_ENV === "development" || isPgbouncerConnection(connectionString) ? "10" : "3"), 10) || 3)),
    prepare: false,
    ssl: requiresSsl(connectionString) ? "require" : false,
    connect_timeout: 10,
    idle_timeout: 20,
  });

  database = drizzle(client);
  return database;
}
