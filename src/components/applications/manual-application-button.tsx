"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { LoaderCircleIcon, PlusIcon } from "lucide-react";

import { CustomSelect } from "@/components/common/custom-select";
import { Button } from "@/components/ui/button";
import {
  applicationResponseStatuses,
  getApplicationStatusLabel,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { vacancySources, workFormats, type VacancySource, type WorkFormat } from "@/features/vacancies/types";

function toDateInputValue(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toIsoDate(value: string) {
  return new Date(value.includes("T") ? value : `${value}T12:00:00.000Z`).toISOString();
}

const initialState = () => ({
  title: "",
  companyName: "",
  vacancyUrl: "",
  source: "jooble" as VacancySource,
  workFormat: "unknown" as WorkFormat,
  description: "",
  applicationDate: toDateInputValue(new Date()),
  responseStatus: "no_response" as ApplicationResponseStatus,
  responseDate: "",
  notes: "",
});

function formatSourceLabel(source: VacancySource) {
  switch (source) {
    case "djinni":
      return "Djinni";
    case "dou":
      return "DOU";
    case "jooble":
      return "Jooble";
  }
}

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

const sourceOptions = vacancySources.map((source) => ({
  value: source,
  label: formatSourceLabel(source),
}));

const workFormatOptions = workFormats.map((workFormat) => ({
  value: workFormat,
  label: formatWorkFormat(workFormat),
}));

const responseStatusOptions = applicationResponseStatuses.map((status) => ({
  value: status,
  label: getApplicationStatusLabel(status),
}));

function subscribeClient() { return () => {}; }

export function ManualApplicationButton() {
  const router = useRouter();
  const isMounted = React.useSyncExternalStore(subscribeClient, () => true, () => false);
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

  const modal = open ? (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4 py-6">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <h3 className="text-lg font-semibold text-slate-950">Add Application</h3>
          <p className="mt-1 text-sm text-slate-600">
            Create a manual vacancy and add it to your applications table.
          </p>
        </div>

        <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
          {error ? (
            <div className="md:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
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
            <span className="font-medium text-slate-800">Application Date</span>
            <input
              type="datetime-local"
              value={formState.applicationDate}
              onChange={(event) => setFormState((current) => ({ ...current, applicationDate: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Source</span>
            <CustomSelect
              value={formState.source}
              onValueChange={(value) =>
                setFormState((current) => ({
                  ...current,
                  source: value as VacancySource,
                }))
              }
              options={sourceOptions}
              ariaLabel="Source"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Work Format</span>
            <CustomSelect
              value={formState.workFormat}
              onValueChange={(value) =>
                setFormState((current) => ({
                  ...current,
                  workFormat: value as WorkFormat,
                }))
              }
              options={workFormatOptions}
              ariaLabel="Work format"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm md:col-span-2">
            <span className="font-medium text-slate-800">Vacancy URL</span>
            <input
              type="url"
              value={formState.vacancyUrl}
              onChange={(event) => setFormState((current) => ({ ...current, vacancyUrl: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
              placeholder="https://..."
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
              options={responseStatusOptions}
              ariaLabel="Response status"
              buttonClassName="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400"
            />
          </label>

          <label className="grid gap-2 text-sm">
            <span className="font-medium text-slate-800">Response Date</span>
            <input
              type="date"
              value={formState.responseDate}
              onChange={(event) => setFormState((current) => ({ ...current, responseDate: event.target.value }))}
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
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

          <label className="grid gap-2 text-sm md:col-span-2">
            <span className="font-medium text-slate-800">Notes</span>
            <textarea
              value={formState.notes}
              onChange={(event) => setFormState((current) => ({ ...current, notes: event.target.value }))}
              rows={4}
              className="rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-slate-400"
              placeholder="Recruiter updates, next steps, reminders..."
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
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
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add Application
      </Button>
      {isMounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
