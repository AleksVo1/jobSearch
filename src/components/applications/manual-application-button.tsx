"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LoaderCircleIcon, PlusIcon } from "lucide-react";

import { CustomSelect } from "@/components/common/custom-select";
import {
  ApplicationTrackingFields,
  buildTrackingState,
} from "@/components/applications/application-tracking-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toIsoDate } from "@/lib/dates/normalize-date";
import { formatVacancySource, manualVacancySources, workFormats, type ManualVacancySource, type WorkFormat } from "@/features/vacancies/types";

const initialState = () => ({
  title: "",
  companyName: "",
  vacancyUrl: "",
  source: "manual" as ManualVacancySource,
  workFormat: "unknown" as WorkFormat,
  description: "",
  ...buildTrackingState(),
});

function formatWorkFormat(value: WorkFormat) {
  switch (value) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "office":
      return "Office";
    default:
      return "Not specified";
  }
}

const sourceOptions = manualVacancySources.map((source) => ({
  value: source,
  label: formatVacancySource(source),
}));

const workFormatOptions = workFormats.map((workFormat) => ({
  value: workFormat,
  label: formatWorkFormat(workFormat),
}));

export function ManualApplicationButton() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [formState, setFormState] = React.useState(initialState);


  const resetForm = React.useCallback(() => {
    setFormState(initialState);
    setError(null);
  }, []);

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
          applicationDate: toIsoDate(formState.applicationDate),
          responseStatus: formState.responseStatus || undefined,
          responseDate: formState.responseDate ? toIsoDate(formState.responseDate) : null,
          notes: formState.notes || null,
          manualVacancy: {
            title: formState.title,
            companyName: formState.companyName,
            vacancyUrl: formState.vacancyUrl || null,
            source: formState.source,
            workFormat: formState.workFormat,
            description: formState.description || null,
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not add application.");
      }

      resetForm();
      setOpen(false);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not add application.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const modal = (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return;
        if (!next) resetForm();
        setOpen(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add Application</DialogTitle>
          <DialogDescription>
            Create a manual vacancy and add it to your applications table.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="md:grid-cols-2">
          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 md:col-span-2">
              {error}
            </div>
          ) : null}

          <label className="grid gap-2 text-sm md:col-span-2">
            <span className="font-medium text-slate-800">Job Title</span>
            <input
              type="text"
              value={formState.title}
              onChange={(event) => setFormState((current) => ({ ...current, title: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
              placeholder="Manual QA Engineer"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Company</span>
            <input
              type="text"
              value={formState.companyName}
              onChange={(event) => setFormState((current) => ({ ...current, companyName: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
              placeholder="Company name"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Source</span>
            <CustomSelect
              value={formState.source}
              onValueChange={(value) => setFormState((current) => ({ ...current, source: value as ManualVacancySource }))}
              options={sourceOptions}
              ariaLabel="Source"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Work Format</span>
            <CustomSelect
              value={formState.workFormat}
              onValueChange={(value) => setFormState((current) => ({ ...current, workFormat: value as WorkFormat }))}
              options={workFormatOptions}
              ariaLabel="Work format"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Vacancy URL</span>
            <input
              type="url"
              value={formState.vacancyUrl}
              onChange={(event) => setFormState((current) => ({ ...current, vacancyUrl: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
              placeholder="https://..."
            />
          </label>

          <label className="grid gap-2 text-sm md:col-span-2">
            <span className="font-medium text-slate-800">Description</span>
            <textarea
              value={formState.description}
              onChange={(event) => setFormState((current) => ({ ...current, description: event.target.value }))}
              rows={3}
              className="rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-slate-400"
              placeholder="Optional vacancy notes or summary"
            />
          </label>

          <ApplicationTrackingFields
            value={formState}
            onChange={(patch) => setFormState((current) => ({ ...current, ...patch }))}
            wideClassName="md:col-span-2"
            notesPlaceholder="Recruiter updates, next steps, reminders..."
          />
        </DialogBody>

        <DialogFooter className="justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              resetForm();
              setOpen(false);
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              void handleSave();
            }}
            disabled={isSubmitting}
          >
            {isSubmitting ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : null}
            Add Application
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add Application
      </Button>
      {modal}
    </>
  );
}
