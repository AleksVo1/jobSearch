"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { BriefcaseBusinessIcon, LoaderCircleIcon, PencilLineIcon, Trash2Icon } from "lucide-react";

import { applicationDialog as styles } from "@/components/applications/application-dialog-styles";
import {
  ApplicationTrackingFields,
  buildTrackingState,
} from "@/components/applications/application-tracking-fields";
import { JobText } from "@/components/common/job-text";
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
import type { ApplicationResponseStatus } from "@/features/applications/constants";
import { toDateInputValue, toIsoDate } from "@/lib/dates/normalize-date";
import { cn } from "@/lib/utils";

export interface ApplicationButtonState {
  vacancyId: string;
  applicationDate: string;
  responseStatus: ApplicationResponseStatus;
  responseDate: string | null;
  notes: string | null;
}

const buildInitialFormState = buildTrackingState;

export function ApplicationActionButton({
  vacancyId,
  application,
  appliedClassName,
  localizedTrigger = false,
  className,
  tone = "default",
  editLabel = "Edit",
  onChanged,
  triggerLabel,
}: {
  vacancyId: string;
  application?: ApplicationButtonState | null;
  appliedClassName?: string;
  localizedTrigger?: boolean;
  className?: string;
  tone?: "default" | "inverted";
  editLabel?: string;
  onChanged?: (kind: "saved" | "removed") => void;
  triggerLabel?: string;
}) {
  const router = useRouter();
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
      data-native-i18n={localizedTrigger ? true : undefined}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : (appliedClassName ?? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"),
        className
      )}
    >
      <PencilLineIcon data-icon="inline-start" />
      {triggerLabel ?? (localizedTrigger ? <JobText uk="Є відгук" en="Applied" /> : editLabel === "Edit"
        ? "Applied"
        : `Applied · ${format(new Date(currentApplication.applicationDate), "dd MMM yyyy")}`)}
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setOpen(true)}
      data-native-i18n={localizedTrigger ? true : undefined}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : undefined,
        className
      )}
    >
      <BriefcaseBusinessIcon data-icon="inline-start" />
      {localizedTrigger ? <JobText uk="Позначити як відгук" en="Mark as Applied" /> : "Mark as Applied"}
    </Button>
  );

  const modal = (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && !isRemoving && setOpen(next)}>
      <DialogContent className={styles.content}>
        <DialogHeader className={styles.header}>
          <DialogTitle className="text-card-foreground">{currentApplication ? "Edit Application" : "Add Application"}</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Add an application with a date first, then update status, response date, or notes later.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className={styles.body}>
          {error ? (
            <div role="alert" className={styles.error}>
              {error}
            </div>
          ) : null}

          <ApplicationTrackingFields
            value={formState}
            onChange={(patch) => setFormState((current) => ({ ...current, ...patch }))}
            showHints
          />
        </DialogBody>

        <DialogFooter className={styles.footer}>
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
                className={cn(styles.action, "text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/45 dark:hover:text-rose-200")}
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
            <Button type="button" variant="outline" size="sm" className={styles.action} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className={styles.action}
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      {trigger}
      {modal}
    </>
  );
}
