import { NextRequest, NextResponse } from "next/server";

import { getCurrentIdentity } from "@/lib/auth/identity";
import { getEnglishPracticeScope } from "@/lib/auth/english-practice-scope";

import {
  englishAttemptSchema,
  englishProgressImportSchema,
  englishProgressQuerySchema,
} from "@/features/english-learning/schemas";
import {
  EnglishLearningError,
  getEnglishProgress,
  getEnglishProgressOverview,
  importEnglishProgress,
  resetEnglishProgress,
  saveEnglishAttempt,
} from "@/server/services/english-learning-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 4096;

// A tab opened by a different owner must not sync its offline queue into
// the current session. Identity always comes from the server, never this header.
// Older clients omit the header and continue using the service's identity check.
async function progressOwner(request: NextRequest) {
  const scope = request.headers.get("x-english-practice-scope");
  if (scope === null) return undefined;
  const { ownerKey } = await getCurrentIdentity();
  return getEnglishPracticeScope(ownerKey) === scope ? ownerKey : null;
}

function ownerChanged() {
  return NextResponse.json({ code: "session_changed" }, { status: 409, headers: noStoreHeaders });
}

function requestBodyTooLarge(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  return Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES;
}

async function readBoundedJson(request: NextRequest) {
  if (requestBodyTooLarge(request)) {
    return { tooLarge: true, value: null } as const;
  }

  if (!request.body) {
    return { tooLarge: false, value: null } as const;
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      return { tooLarge: true, value: null } as const;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return {
      tooLarge: false,
      value: JSON.parse(new TextDecoder().decode(body)) as unknown,
    } as const;
  } catch {
    return { tooLarge: false, value: null } as const;
  }
}

function errorResponse(error: unknown) {
  if (error instanceof EnglishLearningError) {
    return NextResponse.json(
      { code: error.code, error: error.message },
      { status: 404, headers: noStoreHeaders }
    );
  }

  return NextResponse.json(
    { code: "source_unavailable", error: "English learning progress is temporarily unavailable." },
    { status: 503, headers: noStoreHeaders }
  );
}

export async function GET(request: NextRequest) {
  const ownerKey = await progressOwner(request);
  if (ownerKey === null) return ownerChanged();
  if (request.nextUrl.searchParams.get("overview") === "1") {
    try {
      return NextResponse.json(
        { progress: await getEnglishProgressOverview(ownerKey) },
        { headers: noStoreHeaders }
      );
    } catch (error) {
      return errorResponse(error);
    }
  }

  const parsed = englishProgressQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "A valid topic id is required." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    return NextResponse.json(
      { progress: await getEnglishProgress(parsed.data.topicId, ownerKey) },
      { headers: noStoreHeaders }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const ownerKey = await progressOwner(request);
  if (ownerKey === null) return ownerChanged();
  const body = await readBoundedJson(request).catch(() => null);
  if (!body) {
    return NextResponse.json(
      { code: "invalid_input", error: "The request body could not be read." },
      { status: 400, headers: noStoreHeaders }
    );
  }
  if (body.tooLarge) {
    return NextResponse.json(
      { code: "invalid_input", error: "The request body is too large." },
      { status: 413, headers: noStoreHeaders }
    );
  }
  const parsed = englishAttemptSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "The grammar attempt is invalid." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    return NextResponse.json(await saveEnglishAttempt(parsed.data, ownerKey), {
      headers: noStoreHeaders,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  const ownerKey = await progressOwner(request);
  if (ownerKey === null) return ownerChanged();
  const body = await readBoundedJson(request).catch(() => null);
  if (!body) {
    return NextResponse.json(
      { code: "invalid_input", error: "The request body could not be read." },
      { status: 400, headers: noStoreHeaders }
    );
  }
  if (body.tooLarge) {
    return NextResponse.json(
      { code: "invalid_input", error: "The request body is too large." },
      { status: 413, headers: noStoreHeaders }
    );
  }
  const parsed = englishProgressImportSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "The progress import is invalid." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    return NextResponse.json(
      { progress: await importEnglishProgress(parsed.data, ownerKey) },
      { headers: noStoreHeaders }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const ownerKey = await progressOwner(request);
  if (ownerKey === null) return ownerChanged();
  const parsed = englishProgressQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "A valid topic id is required." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    await resetEnglishProgress(parsed.data.topicId, ownerKey);
    return NextResponse.json({ success: true }, { headers: noStoreHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
