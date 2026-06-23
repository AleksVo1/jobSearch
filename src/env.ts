import { z } from "zod";

const databaseEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
});

const joobleEnvSchema = z.object({
  JOOBLE_API_KEY: z.string().min(1, "JOOBLE_API_KEY is required"),
});

const greenhouseBoardSchema = z.object({
  token: z.string().min(1, "Greenhouse board token is required"),
  companyName: z.string().min(1).optional(),
});

const greenhouseEnvSchema = z.object({
  GREENHOUSE_BOARDS: z.string().min(1, "GREENHOUSE_BOARDS is required"),
});

const cronEnvSchema = z.object({
  CRON_SECRET: z.string().min(1, "CRON_SECRET is required"),
});

const aiEnvSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().min(1).optional(),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
});

const storageEnvSchema = z.object({
  BLOB_READ_WRITE_TOKEN: z
    .string()
    .min(1, "BLOB_READ_WRITE_TOKEN is required"),
});

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL"),
});

function normalizeOpenAiModel(model?: string) {
  const normalized = model?.trim();

  if (!normalized) {
    return "gpt-4o-mini";
  }

  if (normalized === "gpt-5.5" || normalized.startsWith("gpt-5.5-")) {
    return "gpt-4o-mini";
  }

  if (normalized === "gpt-4.1 mini") {
    return "gpt-4.1-mini";
  }

  if (normalized === "gpt-4o mini") {
    return "gpt-4o-mini";
  }

  return normalized;
}

export function getDatabaseEnv() {
  return databaseEnvSchema.parse(process.env);
}

export function getJoobleEnv() {
  return joobleEnvSchema.parse(process.env);
}

export function getGreenhouseEnv() {
  const env = greenhouseEnvSchema.parse(process.env);
  const parsed = JSON.parse(env.GREENHOUSE_BOARDS) as unknown;

  return {
    GREENHOUSE_BOARDS: z.array(greenhouseBoardSchema).parse(parsed),
  };
}

export function getCronEnv() {
  return cronEnvSchema.parse(process.env);
}

export function getAiEnv() {
  const env = aiEnvSchema.parse(process.env);

  return {
    OPENAI_API_KEY: env.OPENAI_API_KEY,
    OPENAI_MODEL: normalizeOpenAiModel(env.OPENAI_MODEL),
    OPENAI_TIMEOUT_MS: env.OPENAI_TIMEOUT_MS ?? 30_000,
  };
}

export function getStorageEnv() {
  return storageEnvSchema.parse(process.env);
}

export function getPublicEnv() {
  return publicEnvSchema.parse(process.env);
}
