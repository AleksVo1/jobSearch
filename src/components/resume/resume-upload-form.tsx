import { UploadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ResumeUploadForm({
  action,
}: {
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <Card className="border-none bg-[radial-gradient(circle_at_top_left,#ecfeff_0%,#dbeafe_45%,#f8fafc_100%)] ring-1 ring-sky-200/70">
      <CardHeader>
        <CardTitle>Upload active resume</CardTitle>
        <CardDescription>
          Only PDF is supported in this stage. Uploading a new file makes it the active resume.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="flex flex-col gap-4 md:flex-row md:items-end">
          <label className="flex-1">
            <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              PDF resume
            </span>
            <input
              name="resume"
              type="file"
              accept="application/pdf,.pdf"
              required
              className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
            />
          </label>
          <Button type="submit" className="h-10 md:min-w-40">
            <UploadIcon data-icon="inline-start" />
            Upload PDF
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
