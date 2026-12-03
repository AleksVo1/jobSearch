"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { BriefcaseBusinessIcon, LoaderCircleIcon, PencilLineIcon, Trash2Icon } from "lucide-react";

import { CustomSelect } from "@/components/common/custom-select";
import { Button } from "@/components/ui/button";
import {
  selectableApplicationResponseStatuses,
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
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toIsoDate(value: string) {
  return new Date(value.includes("T") ? value : `${value}T12:00:00.000Z`).toISOString();
}

function buildInitialFormState(application?: ApplicationButtonState | null) {
  return {
    applicationDate: application?.applicationDate ? toDateInputValue(new Date(application.applicationDate)) : toDateInputValue(new Date()),
    responseStatus: application?.responseStatus ?? "no_response",
    responseDate: application?.responseDate?.slice(0, 10) ?? "",
    notes: application?.notes ?? "",
  };
}

const statusOptions = selectableApplicationResponseStatuses.map((status) => ({
  value: status,
  label: getApplicationStatusLabel(status),
}));

function subscribeClient() { return () => {}; }

export function ApplicationActionButton({
  vacancyId,
  application,
  className,
  tone = "default",
  editLabel = "Edit",
  onChanged,
  triggerLabel,
}: {
  vacancyId: string;
  application?: ApplicationButtonState | null;
  className?: string;
  tone?: "default" | "inverted";
  editLabel?: string;
  onChanged?: (kind: "saved" | "removed") => void;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const isMounted = React.useSyncExternalStore(subscribeClient, () => true, () => false);
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isRemoving, setIsRemoving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [currentApplication, setCurrentApplication] = React.useState<ApplicationButtonState | null>(
    application ?? null
  );
  const [formState, setFormState] = React.useState(() => buildInitialFormState(application));

  const [previousApplication, setPreviousApplication] = React.useState(application ?? null);
  if ((application ?? null) !== previousApplication) {
    setPreviousApplication(application ?? null);
    setCurrentApplication(application ?? null);
    setFormState(buildInitialFormState(application));
  }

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
          applicationDate: currentApplication && formState.applicationDate === toDateInputValue(new Date(currentApplication.applicationDate)) ? currentApplication.applicationDate : toIsoDate(formState.applicationDate),
          responseStatus: formState.responseStatus || undefined,
          responseDate: formState.responseDate ? toIsoDate(formState.responseDate) : null,
          notes: formState.notes || null,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            error?: string;
            application?: {
              vacancyId: string;
              applicationDate: string;
              responseStatus: ApplicationResponseStatus;
              responseDate: string | null;
              notes: string | null;
            } | null;
          }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not save application.");
      }

      if (!payload?.application) {
        throw new Error("Could not save application.");
      }

      setCurrentApplication({
        vacancyId: payload.application.vacancyId,
        applicationDate: payload.application.applicationDate,
        responseStatus: payload.application.responseStatus,
        responseDate: payload.application.responseDate,
        notes: payload.application.notes,
      });
      setOpen(false);
      onChanged?.("saved");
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

      setCurrentApplication(null);
      setFormState(buildInitialFormState(null));
      setOpen(false);
      onChanged?.("removed");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not remove application."
      );
    } finally {
      setIsRemoving(false);
    }
  };

  const trigger = currentApplication ? (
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
      {triggerLabel ?? (editLabel === "Edit"
        ? "Applied"
        : `Applied · ${format(new Date(currentApplication.applicationDate), "dd MMM yyyy")}`)}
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

  const modal = open ? (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <h3 className="text-lg font-semibold text-slate-950">
            {currentApplication ? "Edit Application" : "Add Application"}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Add an application with a date first, then update status, response date, or notes later.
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
              type="datetime-local"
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
            <CustomSelect
              value={formState.responseStatus}
              onValueChange={(value) =>
                setFormState((current) => ({
                  ...current,
                  responseStatus: value as ApplicationResponseStatus,
                }))
              }
              options={statusOptions}
              ariaLabel="Response status"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
            <span className="text-xs text-slate-500">Optional. Default: No response yet.</span>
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
            <span className="text-xs text-slate-500">Optional.</span>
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
              placeholder="Optional notes, recruiter updates, next steps, follow-up reminders..."
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          <div>
            {currentApplication ? (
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
              {currentApplication ? "Save Changes" : "Add Application"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      {trigger}
      {isMounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
