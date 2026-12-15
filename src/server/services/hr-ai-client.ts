import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";

import { DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL, getAiEnv, getGeminiEnv, getHrAiAvailability } from "@/env";
import { withPromptPolicy } from "@/features/ai/prompt-policy";

export type HrAiProvider = "openai" | "gemini";
export type HrAiErrorCode =
  | "configuration"
  | "authentication"
  | "permission"
  | "quota"
  | "rate_limit"
  | "timeout"
  | "validation"
  | "provider_error";

export class HrAiClientError extends Error {
  constructor(
    readonly code: HrAiErrorCode,
    readonly details?: string,
  ) {
    super(details ? `${code}: ${details}` : code);
  }
}

export interface HrAiResult<T> {
  result: T;
  provider: HrAiProvider;
  model: string;
}

const OPENAI_FALLBACK_MODELS = [DEFAULT_OPENAI_MODEL, "gpt-5.4-nano", "gpt-4o-mini"] as const;
const GEMINI_FALLBACK_MODELS = [DEFAULT_GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.0-flash"] as const;

function sanitizeJsonSchemaForGemini(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeJsonSchemaForGemini);
  if (!node || typeof node !== "object") return node;
  const input = node as Record<string, unknown>;
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (
      key === "$schema"
      || key === "additionalProperties"
      || key === "propertyNames"
      || key === "$id"
      || key === "$defs"
      || key === "definitions"
    ) {
      continue;
    }
    if (key === "type" && Array.isArray(value)) {
      const nonNull = value.filter(item => item !== "null");
      output.type = nonNull[0] ?? "string";
      if (value.includes("null")) output.nullable = true;
      continue;
    }
    if ((key === "anyOf" || key === "oneOf") && Array.isArray(value)) {
      const nonNull = value.filter(
        branch => !(branch && typeof branch === "object" && (branch as Record<string, unknown>).type === "null"),
      );
      if (nonNull.length === 1) {
        const merged = sanitizeJsonSchemaForGemini(nonNull[0]) as Record<string, unknown>;
        Object.assign(output, merged);
        if (nonNull.length < value.length) output.nullable = true;
        continue;
      }
    }
    output[key] = sanitizeJsonSchemaForGemini(value);
  }

  return output;
}

function buildGeminiResponseSchema(schema: z.ZodType): Record<string, unknown> | null {
  try {
    const raw = z.toJSONSchema(schema, { unrepresentable: "any" });
    const sanitized = sanitizeJsonSchemaForGemini(raw);
    return sanitized && typeof sanitized === "object" ? (sanitized as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function mapOpenAiError(error: unknown): HrAiClientError {
  if (error instanceof HrAiClientError) return error;
  const info = error as { status?: number; code?: string; name?: string; message?: string };
  if (/Timeout|Abort/i.test(info?.name ?? "")) return new HrAiClientError("timeout", info?.message);
  if (/LengthFinishReason|ContentFilter/i.test(info?.name ?? "")) return new HrAiClientError("validation", info?.message);
  if (info?.status === 401) return new HrAiClientError("authentication", info?.message);
  if (info?.status === 403 || info?.status === 404) return new HrAiClientError("permission", info?.message);
  if (info?.status === 429) {
    return new HrAiClientError(info.code === "insufficient_quota" ? "quota" : "rate_limit", info?.message);
  }
  return new HrAiClientError("provider_error", info?.message);
}

function mapGeminiStatusError(status: number, bodyText: string): HrAiClientError {
  if (status === 401) return new HrAiClientError("authentication", bodyText.slice(0, 200));
  if (status === 403 || status === 404) return new HrAiClientError("permission", bodyText.slice(0, 200));
  if (status === 429) {
    return new HrAiClientError(
      /quota|billing|exhausted/i.test(bodyText) ? "quota" : "rate_limit",
      bodyText.slice(0, 200),
    );
  }
  return new HrAiClientError("provider_error", `Gemini HTTP ${status}`);
}

async function callOpenAiStructured<T extends z.ZodType>(
  schema: T,
  name: string,
  instructions: string,
  payload: unknown,
  maxTokens: number,
): Promise<HrAiResult<z.infer<T>>> {
  const env = getAiEnv();
  const timeoutMs = Math.max(25_000, Math.min(env.OPENAI_TIMEOUT_MS, 45_000));
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, timeout: timeoutMs, maxRetries: 1 });
  const candidates = Array.from(new Set([env.OPENAI_MODEL, ...OPENAI_FALLBACK_MODELS]));
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const completion = await client.chat.completions.parse({
        model,
        max_completion_tokens: maxTokens,
        ...(model.startsWith("gpt-5.4-mini") || model.startsWith("gpt-5.4-nano")
          ? { reasoning_effort: "none" as const }
          : {}),
        messages: [
          { role: "developer", content: withPromptPolicy(instructions) },
          { role: "user", content: typeof payload === "string" ? payload : JSON.stringify(payload) },
        ],
        response_format: zodResponseFormat(schema, name),
      });

      if (completion.choices[0]?.finish_reason === "length") {
        throw new HrAiClientError("validation", "output_truncated");
      }
      const parsed = schema.safeParse(completion.choices[0]?.message.parsed);
      if (!parsed.success) {
        throw new HrAiClientError("validation", parsed.error.issues[0]?.message ?? "schema");
      }
      return { result: parsed.data as z.infer<T>, provider: "openai", model: completion.model || model };
    } catch (error) {
      lastError = error;
      const mapped = mapOpenAiError(error);
      // Try next OpenAI model only on model permission/not-found errors.
      if (mapped.code === "permission") continue;
      throw mapped;
    }
  }

  throw mapOpenAiError(lastError);
}

async function callGeminiStructured<T extends z.ZodType>(
  schema: T,
  instructions: string,
  payload: unknown,
  maxTokens: number,
): Promise<HrAiResult<z.infer<T>>> {
  const env = getGeminiEnv();
  const candidates = Array.from(new Set([env.GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS]));
  const responseSchema = buildGeminiResponseSchema(schema);
  const userContent = typeof payload === "string" ? payload : JSON.stringify(payload);
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.25,
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
      };
      if (responseSchema) generationConfig.responseSchema = responseSchema;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          signal: AbortSignal.timeout(35_000),
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: withPromptPolicy(instructions) }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userContent }],
              },
            ],
            generationConfig,
          }),
        },
      );

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        // If Gemini rejected responseSchema syntax (400), retry once without responseSchema relying on JSON MIME type.
        if (response.status === 400 && responseSchema) {
          const retry = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              signal: AbortSignal.timeout(35_000),
              headers: {
                "content-type": "application/json",
                "x-goog-api-key": env.GEMINI_API_KEY,
              },
              body: JSON.stringify({
                systemInstruction: {
                  parts: [{ text: `${withPromptPolicy(instructions)}\n\nReturn strictly valid JSON matching the requested fields.` }],
                },
                contents: [{ role: "user", parts: [{ text: userContent }] }],
                generationConfig: {
                  temperature: 0.25,
                  maxOutputTokens: maxTokens,
                  responseMimeType: "application/json",
                },
              }),
            },
          );
          if (!retry.ok) {
            const retryText = await retry.text().catch(() => "");
            const err = mapGeminiStatusError(retry.status, retryText);
            lastError = err;
            if (err.code === "permission") continue;
            throw err;
          }
          const retryPayload = (await retry.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const retryRaw = retryPayload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          const retryParsed = schema.safeParse(JSON.parse(extractJsonText(retryRaw)));
          if (!retryParsed.success) {
            throw new HrAiClientError("validation", retryParsed.error.issues[0]?.message ?? "gemini_schema");
          }
          return { result: retryParsed.data as z.infer<T>, provider: "gemini", model };
        }

        const err = mapGeminiStatusError(response.status, bodyText);
        lastError = err;
        if (err.code === "permission") continue;
        throw err;
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (!rawText.trim()) throw new HrAiClientError("validation", "empty_gemini_output");

      let json: unknown;
      try {
        json = JSON.parse(extractJsonText(rawText));
      } catch {
        throw new HrAiClientError("validation", "invalid_gemini_json");
      }

      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        throw new HrAiClientError("validation", parsed.error.issues[0]?.message ?? "gemini_schema");
      }
      return { result: parsed.data as z.infer<T>, provider: "gemini", model };
    } catch (error) {
      if (error instanceof HrAiClientError) {
        lastError = error;
        if (error.code === "permission") continue;
        throw error;
      }
      const err = error as { name?: string; message?: string };
      if (/Timeout|Abort/i.test(err?.name ?? "")) {
        lastError = new HrAiClientError("timeout", err?.message);
        throw lastError;
      }
      lastError = new HrAiClientError("provider_error", err?.message);
      throw lastError;
    }
  }

  throw lastError instanceof HrAiClientError ? lastError : new HrAiClientError("provider_error");
}

export async function callHrStructuredAi<T extends z.ZodType>(options: {
  schema: T;
  name: string;
  instructions: string;
  payload: unknown;
  maxTokens?: number;
  pipeline?: string;
}): Promise<HrAiResult<z.infer<T>>> {
  const availability = getHrAiAvailability();
  if (!availability.configured) {
    throw new HrAiClientError("configuration", "Neither OPENAI_API_KEY nor GEMINI_API_KEY is configured.");
  }

  const maxTokens = options.maxTokens ?? 4096;
  const start = Date.now();
  let primaryError: HrAiClientError | null = null;

  if (availability.providers.includes("openai")) {
    try {
      const response = await callOpenAiStructured(
        options.schema,
        options.name,
        options.instructions,
        options.payload,
        maxTokens,
      );
      console.info("hr-ai-client", {
        pipeline: options.pipeline ?? options.name,
        provider: response.provider,
        model: response.model,
        fallbackUsed: false,
        durationMs: Date.now() - start,
        success: true,
      });
      return response;
    } catch (error) {
      primaryError = mapOpenAiError(error);
      console.warn("hr-ai-client-primary-failed", {
        pipeline: options.pipeline ?? options.name,
        provider: "openai",
        code: primaryError.code,
        willFallbackToGemini: availability.providers.includes("gemini"),
      });
    }
  }

  if (availability.providers.includes("gemini")) {
    try {
      const response = await callGeminiStructured(
        options.schema,
        options.instructions,
        options.payload,
        maxTokens,
      );
      console.info("hr-ai-client", {
        pipeline: options.pipeline ?? options.name,
        provider: response.provider,
        model: response.model,
        fallbackUsed: Boolean(primaryError),
        durationMs: Date.now() - start,
        success: true,
      });
      return response;
    } catch (error) {
      const geminiError = error instanceof HrAiClientError ? error : new HrAiClientError("provider_error");
      console.error("hr-ai-client-failed", {
        pipeline: options.pipeline ?? options.name,
        openaiError: primaryError?.code ?? null,
        geminiError: geminiError.code,
        durationMs: Date.now() - start,
      });
      throw primaryError ?? geminiError;
    }
  }

  throw primaryError ?? new HrAiClientError("configuration");
}

export function hrAiErrorMessage(code: HrAiErrorCode, language: "uk" | "en"): string {
  const uk = language === "uk";
  switch (code) {
    case "configuration":
      return uk
        ? "AI не налаштовано на сервері. Додайте OPENAI_API_KEY або GEMINI_API_KEY у змінні середовища."
        : "AI is not configured on the server. Add OPENAI_API_KEY or GEMINI_API_KEY in environment variables.";
    case "authentication":
      return uk
        ? "Ключ доступу AI відхилено. Перевірте OPENAI_API_KEY або GEMINI_API_KEY."
        : "The AI API key was rejected. Check OPENAI_API_KEY or GEMINI_API_KEY.";
    case "permission":
      return uk
        ? "Немає доступу до налаштованої AI-моделі. Перевірте OPENAI_MODEL / GEMINI_MODEL."
        : "No access to the configured AI model. Check OPENAI_MODEL / GEMINI_MODEL.";
    case "quota":
      return uk
        ? "Вичерпано ліміт коштів AI-провайдера. Перевірте баланс OpenAI / Gemini."
        : "AI provider quota is exhausted. Check your OpenAI / Gemini billing balance.";
    case "rate_limit":
      return uk
        ? "Тимчасове обмеження частоти запитів AI. Спробуйте через кілька секунд."
        : "Temporary AI rate limit reached. Please retry in a few seconds.";
    case "timeout":
      return uk
        ? "AI не відповів вчасно. Спробуйте ще раз або скоротіть текст."
        : "AI timed out. Please retry or shorten the input text.";
    case "validation":
      return uk
        ? "AI повернув неповну структуру відповіді. Спробуйте ще раз."
        : "AI returned an incomplete structured response. Please retry.";
    default:
      return uk
        ? "Сервіс AI тимчасово недоступний. Спробуйте ще раз."
        : "The AI service is temporarily unavailable. Please try again.";
  }
}
