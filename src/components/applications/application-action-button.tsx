"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { uk as ukrainianLocale } from "date-fns/locale/uk";
import { BriefcaseBusinessIcon, LoaderCircleIcon, PencilLineIcon, Trash2Icon } from "lucide-react";

import { applicationDialog as styles } from "@/components/applications/application-dialog-styles";
import {
  ApplicationTrackingFields,
  buildTrackingState,
} from "@/components/applications/application-tracking-fields";
import { useLanguage } from "@/components/providers/language-provider";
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
  channel?: string | null;
  nextFollowUpAt?: string | null;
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
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);
  const [open, setOpen] = React.useState(false);
  const [confirmRemove, setConfirmRemove] = React.useState(false);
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
    setConfirmRemove(false);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/applications?language=${language}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          vacancyId,
          applicationDate: currentApplication && formState.applicationDate === toDateInputValue(new Date(currentApplication.applicationDate)) ? currentApplication.applicationDate : toIsoDate(formState.applicationDate),
          responseStatus: formState.responseStatus || undefined,
          responseDate: formState.responseDate ? toIsoDate(formState.responseDate) : null,
          channel: formState.channel,
          nextFollowUpAt: formState.nextFollowUpAt ? toIsoDate(formState.nextFollowUpAt) : null,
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
              channel?: string | null;
              nextFollowUpAt?: string | null;
              notes: string | null;
            } | null;
          }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? t("Не вдалося зберегти відгук.", "Could not save application."));
      }

      if (!payload?.application) {
        throw new Error(t("Не вдалося зберегти відгук.", "Could not save application."));
      }

      setCurrentApplication({
        vacancyId: payload.application.vacancyId,
        applicationDate: payload.application.applicationDate,
        responseStatus: payload.application.responseStatus,
        responseDate: payload.application.responseDate,
        channel: payload.application.channel,
        nextFollowUpAt: payload.application.nextFollowUpAt,
        notes: payload.application.notes,
      });
      setOpen(false);
      onChanged?.("saved");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("Не вдалося зберегти відгук.", "Could not save application.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setIsRemoving(true);

    try {
      const response = await fetch(`/api/applications?language=${language}`, {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ vacancyId }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? t("Не вдалося видалити відгук.", "Could not remove application."));
      }

      setCurrentApplication(null);
      setFormState(buildInitialFormState(null));
      setConfirmRemove(false);
      setOpen(false);
      onChanged?.("removed");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("Не вдалося видалити відгук.", "Could not remove application.")
      );
    } finally {
      setIsRemoving(false);
    }
  };

  const parsedApplicationDate = currentApplication
    ? new Date(currentApplication.applicationDate)
    : null;
  const formattedDate =
    parsedApplicationDate && Number.isFinite(parsedApplicationDate.getTime())
      ? format(parsedApplicationDate, "dd MMM yyyy", {
          locale: language === "uk" ? ukrainianLocale : undefined,
        })
      : "";

  const trigger = currentApplication ? (
    <Button
      type="button"
      variant={tone === "inverted" ? "outline" : "secondary"}
      size="sm"
      onClick={() => {
        setConfirmRemove(false);
        setOpen(true);
      }}
      data-native-i18n={localizedTrigger || triggerLabel ? true : undefined}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : (appliedClassName ?? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/70"),
        className
      )}
    >
      <PencilLineIcon data-icon="inline-start" />
      {triggerLabel ?? (localizedTrigger
        ? t("Є відгук", "Applied")
        : editLabel === "Edit"
          ? t("Редагувати", "Edit")
          : `${t("Є відгук", "Applied")} · ${formattedDate}`)}
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        setConfirmRemove(false);
        setOpen(true);
      }}
      data-native-i18n={localizedTrigger || triggerLabel ? true : undefined}
      className={cn(
        tone === "inverted"
          ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          : undefined,
        className
      )}
    >
      <BriefcaseBusinessIcon data-icon="inline-start" />
      {triggerLabel ?? t("Позначити як відгук", "Mark as Applied")}
    </Button>
  );

  const modal = (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting || isRemoving) return;
        if (!next) setConfirmRemove(false);
        setOpen(next);
      }}
    >
      <DialogContent data-native-i18n className={styles.content}>
        <DialogHeader className={styles.header}>
          <DialogTitle className="text-card-foreground">
            {currentApplication
              ? t("Редагувати відгук", "Edit Application")
              : t("Додати відгук", "Add Application")}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {t(
              "Збережіть дату подачі, а статус, канал, follow-up і нотатки можна оновлювати пізніше.",
              "Add an application with a date first, then update status, channel, follow-up, or notes later.",
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className={styles.body}>
          {error ? (
            <div role="alert" className={styles.error}>
              {error}
            </div>
          ) : null}

          {confirmRemove ? (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-400/40 dark:bg-rose-950/45 dark:text-rose-200"
            >
              <p className="font-medium">
                {t(
                  "Видалити цей відгук та всю історію його етапів?",
                  "Remove this application and all its recorded stage history?",
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={isRemoving}
                  onClick={() => {
                    void handleRemove();
                  }}
                >
                  {isRemoving ? (
                    <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
                  ) : null}
                  {t("Підтвердити видалення", "Confirm removal")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isRemoving}
                  onClick={() => setConfirmRemove(false)}
                >
                  {t("Скасувати", "Cancel")}
                </Button>
              </div>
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
            {currentApplication && !confirmRemove ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmRemove(true)}
                disabled={isRemoving || isSubmitting}
                className={cn(styles.action, "text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/45 dark:hover:text-rose-200")}
              >
                <Trash2Icon data-icon="inline-start" />
                {t("Видалити відгук", "Remove Application")}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={styles.action}
              onClick={() => {
                setConfirmRemove(false);
                setOpen(false);
              }}
            >
              {t("Скасувати", "Cancel")}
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
              {currentApplication
                ? t("Зберегти зміни", "Save Changes")
                : t("Додати відгук", "Add Application")}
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
