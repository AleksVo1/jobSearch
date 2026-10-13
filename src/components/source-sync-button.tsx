"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SourceSyncButton({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="space-y-2" aria-busy={pending}>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? `Syncing ${name}…` : `Sync ${name}`}
      </Button>
      <p role="status" aria-live="polite" className="text-xs text-sky-700">
        {pending ? "Parsing vacancies. Please keep this page open." : ""}
      </p>
    </div>
  );
}
