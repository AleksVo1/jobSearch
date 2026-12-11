import { NextResponse } from "next/server";

import { uploadResumeBuilderPhoto } from "@/server/storage/blob-resume-builder-photo-storage";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 1024 * 1024;

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "resume-builder/photo-upload", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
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

  try {
    const blob = await uploadResumeBuilderPhoto(maybeFile);
    return NextResponse.json({ photoUrl: blob.url });
  } catch (error) {
    const buffer = Buffer.from(await maybeFile.arrayBuffer());
    const photoUrl = `data:${maybeFile.type};base64,${buffer.toString("base64")}`;

    return NextResponse.json({
      photoUrl,
      storage: "inline",
      warning:
        error instanceof Error ? error.message : "Blob upload failed.",
    });
  }
}
