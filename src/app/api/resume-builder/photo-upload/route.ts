import { NextResponse } from "next/server";

import { guardApiRoute } from "@/lib/security/api-guard";
import { uploadResumeBuilderPhoto } from "@/server/storage/blob-resume-builder-photo-storage";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 1024 * 1024;
const maxInlineFallbackBytes = 128 * 1024;

function detectImageMimeType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/photo-upload",
    limit: 10,
    windowMs: 60000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;
  const formData = await request.formData().catch(() => null);
  const maybeFile = formData?.get("photo");

  if (!(maybeFile instanceof File)) {
    return NextResponse.json({ error: "No photo selected." }, { status: 400 });
  }

  if (!allowedTypes.has(maybeFile.type)) {
    return NextResponse.json(
      { error: "Only JPG, PNG, and WebP are supported." },
      { status: 400 }
    );
  }

  if (maybeFile.size > maxBytes) {
    return NextResponse.json(
      { error: "Photo must be 1 MB or smaller." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await maybeFile.arrayBuffer());
  const detectedMime = detectImageMimeType(buffer);
  if (!detectedMime) {
    return NextResponse.json(
      { error: "Uploaded file is not a valid JPG, PNG, or WebP image." },
      { status: 400 }
    );
  }

  try {
    const blob = await uploadResumeBuilderPhoto(maybeFile, {
      contentType: detectedMime,
    });
    return NextResponse.json({ photoUrl: blob.url });
  } catch (error) {
    console.error("Resume builder photo blob upload failed:", error);
    if (buffer.byteLength > maxInlineFallbackBytes) {
      return NextResponse.json(
        {
          error:
            "Photo storage is currently unavailable. Please compress the image under 128 KB or try again later.",
        },
        { status: 503 }
      );
    }

    const photoUrl = `data:${detectedMime};base64,${buffer.toString("base64")}`;

    return NextResponse.json({
      photoUrl,
      storage: "inline",
      warning: "Blob storage unavailable; stored a compact inline image.",
    });
  }
}
