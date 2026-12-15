import { z } from "zod";

const databaseEnvSchema = z
  .object({
    DATABASE_URL: z.string().min(1).optional(),
    POSTGRES_URL: z.string().min(1).optional(),
  })
  .refine((env) => env.DATABASE_URL || env.POSTGRES_URL, {
    message: "DATABASE_URL or POSTGRES_URL is required",
  });

const cronEnvSchema = z.object({
  CRON_SECRET: z.string().min(1, "CRON_SECRET is required"),
});

const qaLeadGeminiEnvSchema = z.object({
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  GEMINI_MODEL: z.string().min(1).optional(),
});
const qaLeadParserEnvSchema = qaLeadGeminiEnvSchema.extend({ SERPAPI_KEY: z.string().min(1, "SERPAPI_KEY is required") });

const aiEnvSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().min(1).optional(),
  OPENAI_TRANSCRIPTION_MODEL: z.string().min(1).optional(),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
});

export const ALLOWED_OPENAI_MODELS = [
  "gpt-5.5",
  "gpt-5.4-mini",
  "gpt-5.5-2026-04-23",
  "gpt-5.4-mini-2026-03-17",
  "gpt-5.4-nano",
  "gpt-5.4-nano-2026-03-17",
  "gpt-5.4",
  "gpt-5.4-pro-2026-03-05",
  "gpt-5.4-2026-03-05",
  "gpt-4o-mini",
  "gpt-4o",
] as const;

export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini" as const;
export const DEFAULT_OPENAI_TRANSCRIPTION_MODEL = "gpt-4o-mini-transcribe" as const;
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash" as const;

const allowedOpenAiTranscriptionModels = [
  "gpt-4o-mini-transcribe",
  "gpt-4o-transcribe",
] as const;

const openAiModelSchema = z.enum(ALLOWED_OPENAI_MODELS);
const openAiTranscriptionModelSchema = z.enum(allowedOpenAiTranscriptionModels);

const storageEnvSchema = z.object({
  BLOB_READ_WRITE_TOKEN: z.string().min(1, "BLOB_READ_WRITE_TOKEN is required"),
});

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL"),
});

function normalizeOpenAiModel(model?: string) {
  const trimmed = model?.trim();
  if (!trimmed) return DEFAULT_OPENAI_MODEL;
  const parsed = openAiModelSchema.safeParse(trimmed);
  return parsed.success ? parsed.data : DEFAULT_OPENAI_MODEL;
}

export function getDatabaseEnv() {
  const env = databaseEnvSchema.parse(process.env);
  return { DATABASE_URL: env.DATABASE_URL ?? env.POSTGRES_URL! };
}

export function getCronEnv() {
  return cronEnvSchema.parse(process.env);
}

export function getQaLeadParserEnv() {
  const env = qaLeadParserEnvSchema.parse(process.env);
  return {
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    SERPAPI_KEY: env.SERPAPI_KEY,
    GEMINI_MODEL: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  };
}

export function getQaLeadGeminiEnv() {
  const env = qaLeadGeminiEnvSchema.parse(process.env);
  return { GEMINI_API_KEY: env.GEMINI_API_KEY, GEMINI_MODEL: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite" };
}

export function getGeminiEnv() {
  const env = qaLeadGeminiEnvSchema.parse(process.env);
  return {
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    GEMINI_MODEL: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
  };
}

export function getAiEnv() {
  const env = aiEnvSchema.parse(process.env);

  return {
    OPENAI_API_KEY: env.OPENAI_API_KEY,
    OPENAI_MODEL: normalizeOpenAiModel(env.OPENAI_MODEL),
    OPENAI_TRANSCRIPTION_MODEL: openAiTranscriptionModelSchema.parse(
      env.OPENAI_TRANSCRIPTION_MODEL?.trim() || DEFAULT_OPENAI_TRANSCRIPTION_MODEL
    ),
    OPENAI_TIMEOUT_MS: env.OPENAI_TIMEOUT_MS ?? 35_000,
  };
}

export function getHrAiAvailability(): {
  configured: boolean;
  providers: Array<"openai" | "gemini">;
  primary: "openai" | "gemini" | null;
  model: string | null;
} {
  const providers: Array<"openai" | "gemini"> = [];
  let model: string | null = null;

  try {
    const openai = getAiEnv();
    providers.push("openai");
    model = openai.OPENAI_MODEL;
  } catch {
    // OpenAI key absent; Gemini may still serve requests.
  }

  try {
    const gemini = getGeminiEnv();
    providers.push("gemini");
    if (!model) model = gemini.GEMINI_MODEL;
  } catch {
    // Gemini key absent.
  }

  return {
    configured: providers.length > 0,
    providers,
    primary: providers[0] ?? null,
    model,
  };
}

export function getStorageEnv() {
  return storageEnvSchema.parse(process.env);
}

export function getPublicEnv() {
  return publicEnvSchema.parse(process.env);
}
