import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { ResumeList } from "@/components/resume/resume-list";
import { ResumeUploadForm } from "@/components/resume/resume-upload-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  resumeMetadataSchema,
  validatePdfResumeFile,
} from "@/features/resume/schemas";
import { extractTextFromPdfFile } from "@/server/services/pdf-resume-extraction";
import { listResumes, saveUploadedResume } from "@/server/services/resume-service";
import { uploadResumePdf } from "@/server/storage/blob-resume-storage";

export const dynamic = "force-dynamic";

export default async function ResumePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = typeof params.status === "string" ? params.status : undefined;
  const message = typeof params.message === "string" ? params.message : undefined;
  const resumes = await listResumes();
  const activeResume = resumes.find((item) => item.isActive);

  async function uploadResumeAction(formData: FormData) {
    "use server";

    const maybeFile = formData.get("resume");

    if (!(maybeFile instanceof File)) {
      redirect("/resume?status=error&message=No+file+selected");
    }

    try {
      validatePdfResumeFile(maybeFile);
      const extractedText = await extractTextFromPdfFile(maybeFile);
      const blob = await uploadResumePdf(maybeFile);

      const metadata = resumeMetadataSchema.parse({
        fileName: maybeFile.name,
        fileSizeBytes: maybeFile.size,
        fileType: "pdf",
        fileUrl: blob.url,
      });

      await saveUploadedResume({
        fileName: metadata.fileName,
        fileUrl: metadata.fileUrl,
        fileSizeBytes: metadata.fileSizeBytes,
        extractedText,
      });

      revalidatePath("/resume");
      redirect("/resume?status=success&message=PDF+resume+uploaded");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Resume upload failed";

      redirect(
        `/resume?status=error&message=${encodeURIComponent(errorMessage)}`
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#0f766e_48%,#67e8f9_100%)] text-white ring-0">
            <CardHeader>
              <CardTitle className="text-3xl">PDF resume upload</CardTitle>
              <CardDescription className="max-w-2xl text-white/78">
                Upload a PDF resume to unlock matching and cover letter generation. Your file is stored securely and linked to your profile.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <Card size="sm">
              <CardHeader>
                <CardTitle>Uploaded resumes</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">
                {resumes.length}
              </CardContent>
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>Active resume</CardTitle>
              </CardHeader>
              <CardContent className="text-sm font-medium">
                {activeResume?.fileName ?? "Not set"}
              </CardContent>
            </Card>
          </div>
        </section>

      {message && (
        <Card className={status === "error" ? "ring-1 ring-red-200" : "ring-1 ring-emerald-200"}>
          <CardContent className="py-4 text-sm">
            {message}
          </CardContent>
        </Card>
      )}

      {status === "success" && (
        <Card className="ring-1 ring-emerald-200">
          <CardContent className="py-4 text-sm">
            Your PDF resume is uploaded and ready to use for vacancy matching and cover letter generation.
          </CardContent>
        </Card>
      )}

      <ResumeUploadForm action={uploadResumeAction} />

        <ResumeList items={resumes} />
    </div>
  );
}
