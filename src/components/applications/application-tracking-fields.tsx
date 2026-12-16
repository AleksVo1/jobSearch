"use client";

import * as React from "react";

import { applicationDialog as styles } from "@/components/applications/application-dialog-styles";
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
      <label className={styles.label}>
        <span className="font-medium">Application Date</span>
        <input
          type="datetime-local"
          value={value.applicationDate}
          onChange={(event) => onChange({ applicationDate: event.target.value })}
          className={styles.input}
        />
      </label>

      <label className={styles.label}>
        <span className="font-medium">Response Status</span>
        <CustomSelect
          value={value.responseStatus}
          onValueChange={(next) => onChange({ responseStatus: next as ApplicationResponseStatus })}
          options={applicationStatusOptions}
          ariaLabel="Response status"
          buttonClassName={styles.select}
        />
        {showHints ? (
          <span className="text-xs text-muted-foreground">Optional. Default: No response yet.</span>
        ) : null}
      </label>

      <label className={styles.label}>
        <span className="font-medium">Response Date</span>
        <input
          type="date"
          value={value.responseDate}
          onChange={(event) => onChange({ responseDate: event.target.value })}
          className={styles.input}
        />
        {showHints ? <span className="text-xs text-muted-foreground">Optional.</span> : null}
      </label>

      <label className={cn(styles.label, wideClassName)}>
        <span className="font-medium">Notes</span>
        <textarea
          value={value.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          rows={4}
          className={styles.textarea}
          placeholder={notesPlaceholder}
        />
      </label>
    </>
  );
}
