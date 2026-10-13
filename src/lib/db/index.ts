import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
let database: ReturnType<typeof drizzle> | undefined;

export function getDb() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (database) return database;

  const client = postgres(connectionString, {
    max: 5,
    prepare: false,
  });

  database = drizzle(client);
  return database;
}
