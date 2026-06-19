import type { ResumeBuilderData } from "@/features/resume-builder/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function PreviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="border-b border-slate-300 pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
        {title}
      </h3>
      <div className="text-sm leading-6 text-slate-700">{children}</div>
    </section>
  );
}

export function ResumeBuilderPreviewPanel({
  resume,
}: {
  resume: ResumeBuilderData;
}) {
  const fullName = [resume.personalInfo.firstName, resume.personalInfo.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <Card className="border-none bg-[linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] ring-1 ring-slate-200/90">
      <CardHeader>
        <CardTitle>Live PDF Preview</CardTitle>
        <CardDescription>
          This panel is the visual placeholder for the future ATS Classic PDF rendering pipeline.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mx-auto min-h-[820px] max-w-[760px] rounded-[28px] bg-white p-8 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-slate-200">
          <div className="flex flex-col gap-8">
            <div className="space-y-3 border-b border-slate-300 pb-6">
              <div className="text-3xl font-semibold tracking-tight text-slate-950">
                {fullName || "Your Name"}
              </div>
              <div className="text-base text-slate-700">
                {resume.personalInfo.jobTitle || "Target QA Title"}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                <span>{resume.personalInfo.location || "Location"}</span>
                <span>{resume.personalInfo.email || "email@example.com"}</span>
                <span>{resume.personalInfo.phone || "+380 XX XXX XX XX"}</span>
              </div>
            </div>

            <PreviewSection title="Professional Summary">
              <p>
                {resume.summary ||
                  "Task 1 preview shell. Summary content will appear here after manual editing and import flows are implemented."}
              </p>
            </PreviewSection>

            <PreviewSection title="Skills">
              <p>
                ATS-safe grouped skills will render here as plain text lines without icons, bars, or decorative columns.
              </p>
            </PreviewSection>

            <PreviewSection title="Work Experience">
              <p>
                Experience entries will be generated from structured builder data and kept in a single-column layout.
              </p>
            </PreviewSection>

            <PreviewSection title="Education">
              <p>
                Education details will render here using the same data source as the export PDF.
              </p>
            </PreviewSection>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
