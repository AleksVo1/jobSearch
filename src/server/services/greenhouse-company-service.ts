import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { greenhouseCompanies } from "@/lib/db/schema";
import {
  getConfiguredGreenhouseBoards,
  type GreenhouseBoardConfig,
} from "@/server/connectors/greenhouse/client";

const greenhouseCompanyInputSchema = z.object({
  token: z.string().trim().min(1, "Board token is required"),
  companyName: z.string().trim().min(1, "Company name is required"),
  isEnabled: z.boolean().default(true),
});

export interface GreenhouseCompanyRecord {
  id: string;
  token: string;
  companyName: string;
  isEnabled: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
  source: "db" | "env";
}

function isMissingGreenhouseCompaniesTableError(error: unknown) {
  return (
    error instanceof Error &&
    (error.message.includes('relation "greenhouse_companies" does not exist') ||
      error.message.includes("DATABASE_URL is not configured"))
  );
}

function mapDbRow(
  row: typeof greenhouseCompanies.$inferSelect
): GreenhouseCompanyRecord {
  return {
    id: row.id,
    token: row.boardToken,
    companyName: row.companyName,
    isEnabled: row.isEnabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    source: "db",
  };
}

function mapEnvBoard(board: GreenhouseBoardConfig): GreenhouseCompanyRecord {
  return {
    id: `env:${board.token}`,
    token: board.token,
    companyName: board.companyName ?? board.token,
    isEnabled: true,
    createdAt: null,
    updatedAt: null,
    source: "env",
  };
}

async function listGreenhouseCompaniesFromDb() {
  const db = getDb();
  return db
    .select()
    .from(greenhouseCompanies)
    .orderBy(
      asc(greenhouseCompanies.companyName),
      asc(greenhouseCompanies.boardToken)
    );
}

export async function listGreenhouseCompanies(): Promise<GreenhouseCompanyRecord[]> {
  try {
    const rows = await listGreenhouseCompaniesFromDb();
    return rows.map(mapDbRow);
  } catch (error) {
    if (isMissingGreenhouseCompaniesTableError(error)) {
      try {
        return getConfiguredGreenhouseBoards().map(mapEnvBoard);
      } catch {
        return [];
      }
    }

    throw error;
  }
}

export async function countConfiguredGreenhouseBoards() {
  try {
    const rows = await listGreenhouseCompaniesFromDb();
    return rows.filter((row) => row.isEnabled).length;
  } catch (error) {
    if (isMissingGreenhouseCompaniesTableError(error)) {
      try {
        return getConfiguredGreenhouseBoards().length;
      } catch {
        return 0;
      }
    }

    throw error;
  }
}

export async function getGreenhouseBoardsForSync(): Promise<GreenhouseBoardConfig[]> {
  try {
    const rows = await listGreenhouseCompaniesFromDb();
    return rows
      .filter((row) => row.isEnabled)
      .map((row) => ({
        token: row.boardToken,
        companyName: row.companyName,
      }));
  } catch (error) {
    if (isMissingGreenhouseCompaniesTableError(error)) {
      return getConfiguredGreenhouseBoards();
    }

    throw error;
  }
}

export async function getGreenhouseCompanyById(id: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(greenhouseCompanies)
    .where(eq(greenhouseCompanies.id, id))
    .limit(1);

  return row ? mapDbRow(row) : null;
}

export async function createGreenhouseCompany(input: unknown) {
  const payload = greenhouseCompanyInputSchema.parse(input);
  const db = getDb();

  const [created] = await db
    .insert(greenhouseCompanies)
    .values({
      boardToken: payload.token,
      companyName: payload.companyName,
      isEnabled: payload.isEnabled,
    })
    .returning();

  return mapDbRow(created);
}

export async function updateGreenhouseCompany(id: string, input: unknown) {
  const payload = greenhouseCompanyInputSchema.parse(input);
  const db = getDb();

  const [updated] = await db
    .update(greenhouseCompanies)
    .set({
      boardToken: payload.token,
      companyName: payload.companyName,
      isEnabled: payload.isEnabled,
      updatedAt: new Date(),
    })
    .where(eq(greenhouseCompanies.id, id))
    .returning();

  return updated ? mapDbRow(updated) : null;
}

export async function deleteGreenhouseCompany(id: string) {
  const db = getDb();
  const [deleted] = await db
    .delete(greenhouseCompanies)
    .where(eq(greenhouseCompanies.id, id))
    .returning();

  return deleted ? mapDbRow(deleted) : null;
}
