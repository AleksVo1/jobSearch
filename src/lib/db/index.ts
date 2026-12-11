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

export function getDb() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (database) return database;

  const client = postgres(connectionString, {
    max: 3,
    prepare: false,
    ssl: requiresSsl(connectionString) ? "require" : false,
    connect_timeout: 10,
    idle_timeout: 20,
  });

  database = drizzle(client);
  return database;
}
