"use client";

import * as React from "react";

import { CustomSelect } from "@/components/common/custom-select";
import {
  selectableApplicationResponseStatuses,
  getApplicationStatusLabel,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { toDateInputValue } from "@/lib/dates/normalize-date";
import { cn } from "@/lib/utils";

export interface ApplicationTrackingState {
  applicationDate: string;
  responseStatus: ApplicationResponseStatus;
  responseDate: string;
  notes: string;
}

export const applicationStatusOptions = selectableApplicationResponseStatuses.map((status) => ({
  value: status,
  label: getApplicationStatusLabel(status),
}));

export function buildTrackingState(
  application?: {
    applicationDate?: string | null;
    responseStatus?: ApplicationResponseStatus | null;
    responseDate?: string | null;
    notes?: string | null;
  } | null
): ApplicationTrackingState {
  return {
    applicationDate: toDateInputValue(
      application?.applicationDate ? new Date(application.applicationDate) : new Date()
    ),
    responseStatus: application?.responseStatus ?? "no_response",
    responseDate: application?.responseDate?.slice(0, 10) ?? "",
    notes: application?.notes ?? "",
  };
}

const inputClass =
  "h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400";
const selectClass =
  "h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400";

/**
 * Shared "application tracking" form fields (date, status, response date, notes)
 * used by both the vacancy application dialog and the manual application dialog.
 */
export function ApplicationTrackingFields({
  value,
  onChange,
  showHints = false,
  wideClassName,
  notesPlaceholder = "Optional notes, recruiter updates, next steps, follow-up reminders...",
}: {
  value: ApplicationTrackingState;
  onChange: (patch: Partial<ApplicationTrackingState>) => void;
  showHints?: boolean;
  /** Extra class applied to full-width fields (e.g. `md:col-span-2` inside a 2-col grid). */
  wideClassName?: string;
  notesPlaceholder?: string;
}) {
  return (
    <>
      <label className="grid gap-2 text-sm">
        <span className="font-medium text-slate-800">Application Date</span>
        <input
          type="datetime-local"
          value={value.applicationDate}
          onChange={(event) => onChange({ applicationDate: event.target.value })}
          className={inputClass}
        />
      </label>

      <label className="grid gap-2 text-sm">
        <span className="font-medium text-slate-800">Response Status</span>
        <CustomSelect
          value={value.responseStatus}
          onValueChange={(next) => onChange({ responseStatus: next as ApplicationResponseStatus })}
          options={applicationStatusOptions}
          ariaLabel="Response status"
          buttonClassName={selectClass}
        />
        {showHints ? (
          <span className="text-xs text-slate-500">Optional. Default: No response yet.</span>
        ) : null}
      </label>

      <label className="grid gap-2 text-sm">
        <span className="font-medium text-slate-800">Response Date</span>
        <input
          type="date"
          value={value.responseDate}
          onChange={(event) => onChange({ responseDate: event.target.value })}
          className={inputClass}
        />
        {showHints ? <span className="text-xs text-slate-500">Optional.</span> : null}
      </label>

      <label className={cn("grid gap-2 text-sm", wideClassName)}>
        <span className="font-medium text-slate-800">Notes</span>
        <textarea
          value={value.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          rows={4}
          className="rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-slate-400"
          placeholder={notesPlaceholder}
        />
      </label>
    </>
  );
}
