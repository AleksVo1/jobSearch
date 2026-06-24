"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { BriefcaseBusinessIcon, LoaderCircleIcon, PencilLineIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  applicationResponseStatuses,
  getApplicationStatusLabel,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { cn } from "@/lib/utils";

export interface ApplicationButtonState {
  vacancyId: string;
  applicationDate: string;
  responseStatus: ApplicationResponseStatus;
  responseDate: string | null;
  notes: string | null;
}

function toDateInputValue(value: Date) {
  return value.toISOString().slice(0, 10);
}

function toIsoDate(value: string) {
  return new Date(`${value}T12:00:00.000Z`).toISOString();
}

function buildInitialFormState(application?: ApplicationButtonState | null) {
  return {
    applicationDate: application?.applicationDate.slice(0, 10) ?? toDateInputValue(new Date()),
    responseStatus: application?.responseStatus ?? "no_response",
    responseDate: application?.responseDate?.slice(0, 10) ?? "",
    notes: application?.notes ?? "",
  };
}

export function ApplicationActionButton({
  vacancyId,
  application,
  className,
  tone = "default",
  editLabel = "Edit Application",
}: {
  vacancyId: string;
  application?: ApplicationButtonState | null;
  className?: string;
  tone?: "default" | "inverted";
  editLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isRemoving, setIsRemoving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [formState, setFormState] = React.useState(() => buildInitialFormState(application));

  React.useEffect(() => {
    setFormState(buildInitialFormState(application));
  }, [application]);

  const handleSave = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          vacancyId,
          applicationDate: toIsoDate(formState.applicationDate),
          responseStatus: formState.responseStatus,
          responseDate: formState.responseDate ? toIsoDate(formState.responseDate) : null,
          notes: formState.notes || null,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Could not save application.");
      }

      setOpen(false);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not save application."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setIsRemoving(true);

    try {
      const response = await fetch("/api/applications", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ vacancyId }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Could not remove application.");
      }

      setOpen(false);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not remove application."
      );
    } finally {
      setIsRemoving(false);
    }
  };

  const appliedLabel =
    editLabel === "Edit Application"
      ? `Applied · ${format(new Date(application?.applicationDate ?? new Date().toISOString()), "dd MMM yyyy")}`
      : editLabel;

  const trigger = application ? (
    <Button
      type="button"
      variant={tone === "inverted" ? "outline" : "secondary"}
      size="sm"
      onClick={() => setOpen(true)}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200",
        className
      )}
    >
      <PencilLineIcon data-icon="inline-start" />
      {appliedLabel}
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setOpen(true)}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : undefined,
        className
      )}
    >
      <BriefcaseBusinessIcon data-icon="inline-start" />
      Mark as Applied
    </Button>
  );

  return (
    <>
      {trigger}
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4 py-6">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-6 py-5">
              <h3 className="text-lg font-semibold text-slate-950">
                {application ? "Edit Application" : "Add Application"}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Track your application after submitting it on the original site.
              </p>
            </div>

            <div className="grid gap-4 px-6 py-5">
              {error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {error}
                </div>
              ) : null}

              <label className="grid gap-2 text-sm">
                <span className="font-medium text-slate-800">Application Date</span>
                <input
                  type="date"
                  value={formState.applicationDate}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      applicationDate: event.target.value,
                    }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
                />
              </label>

              <label className="grid gap-2 text-sm">
                <span className="font-medium text-slate-800">Response Status</span>
                <select
                  value={formState.responseStatus}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      responseStatus: event.target.value as ApplicationResponseStatus,
                    }))
                  }
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
                >
                  {applicationResponseStatuses.map((status) => (
                    <option key={status} value={status}>
                      {getApplicationStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-2 text-sm">
                <span className="font-medium text-slate-800">Response Date</span>
                <input
                  type="date"
                  value={formState.responseDate}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      responseDate: event.target.value,
                    }))
                  }
                  className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
                />
              </label>

              <label className="grid gap-2 text-sm">
                <span className="font-medium text-slate-800">Notes</span>
                <textarea
                  value={formState.notes}
                  onChange={(event) =>
                    setFormState((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  rows={4}
                  className="rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-slate-400"
                  placeholder="Add recruiter notes, salary expectations, next steps, or follow-up reminders..."
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
              <div>
                {application ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      void handleRemove();
                    }}
                    disabled={isRemoving || isSubmitting}
                    className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                  >
                    {isRemoving ? (
                      <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
                    ) : (
                      <Trash2Icon data-icon="inline-start" />
                    )}
                    Remove Application
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    void handleSave();
                  }}
                  disabled={isSubmitting || isRemoving}
                >
                  {isSubmitting ? (
                    <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
                  ) : null}
                  {application ? "Save Changes" : "Add Application"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
