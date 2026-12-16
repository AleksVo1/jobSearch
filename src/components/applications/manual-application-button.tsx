"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LoaderCircleIcon, PlusIcon } from "lucide-react";

import { applicationDialog as styles } from "@/components/applications/application-dialog-styles";
import { CustomSelect } from "@/components/common/custom-select";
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
import { formatItDomainLabel } from "@/features/vacancies/domains";
import {
  formatVacancySource,
  itDomains,
  manualVacancySources,
  workFormats,
  type ItDomain,
  type ManualVacancySource,
  type WorkFormat,
} from "@/features/vacancies/types";
import { toIsoDate } from "@/lib/dates/normalize-date";

const initialState = () => ({
  title: "",
  companyName: "",
  vacancyUrl: "",
  source: "manual" as ManualVacancySource,
  workFormat: "unknown" as WorkFormat,
  itDomain: "qa" as ItDomain,
  description: "",
  ...buildTrackingState(),
});

function formatWorkFormat(value: WorkFormat, uk: boolean) {
  switch (value) {
    case "remote":
      return uk ? "Віддалено" : "Remote";
    case "hybrid":
      return uk ? "Гібрид" : "Hybrid";
    case "office":
      return uk ? "Офіс" : "Office";
    default:
      return uk ? "Не вказано" : "Not specified";
  }
}

export function ManualApplicationButton() {
  const router = useRouter();
  const { language } = useLanguage();
  const uk = language === "uk";
  const t = (ukText: string, enText: string) => (uk ? ukText : enText);

  const [open, setOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [formState, setFormState] = React.useState(initialState);

  const sourceOptions = manualVacancySources.map((source) => ({
    value: source,
    label: source === "manual" ? t("Додано вручну", "Manually added") : formatVacancySource(source),
  }));

  const workFormatOptions = workFormats.map((workFormat) => ({
    value: workFormat,
    label: formatWorkFormat(workFormat, uk),
  }));

  const domainOptions = itDomains.map((domain) => ({
    value: domain,
    label: formatItDomainLabel(domain, uk),
  }));

  const resetForm = React.useCallback(() => {
    setFormState(initialState);
    setError(null);
  }, []);

  const handleSave = async () => {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/applications?language=${language}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          applicationDate: toIsoDate(formState.applicationDate),
          responseStatus: formState.responseStatus || undefined,
          responseDate: formState.responseDate ? toIsoDate(formState.responseDate) : null,
          channel: formState.channel,
          nextFollowUpAt: formState.nextFollowUpAt ? toIsoDate(formState.nextFollowUpAt) : null,
          notes: formState.notes || null,
          manualVacancy: {
            title: formState.title,
            companyName: formState.companyName,
            vacancyUrl: formState.vacancyUrl || null,
            source: formState.source,
            workFormat: formState.workFormat,
            itDomain: formState.itDomain,
            description: formState.description || null,
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? t("Не вдалося додати відгук.", "Could not add application."));
      }

      resetForm();
      setOpen(false);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("Не вдалося додати відгук.", "Could not add application.")
      );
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
      <DialogContent data-native-i18n className={`max-w-2xl ${styles.content}`}>
        <DialogHeader className={styles.header}>
          <DialogTitle className="text-card-foreground">
            {t("Додати відгук вручну", "Add Manual Application")}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {t(
              "Створіть ручну вакансію та додайте її до таблиці відгуків.",
              "Create a manual vacancy and add it to your applications table.",
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className={`md:grid-cols-2 ${styles.body}`}>
          {error ? (
            <div role="alert" className={`md:col-span-2 ${styles.error}`}>
              {error}
            </div>
          ) : null}

          <label className={`md:col-span-2 ${styles.label}`}>
            <span className="font-medium">{t("Назва посади", "Job Title")}</span>
            <input
              type="text"
              value={formState.title}
              onChange={(event) => setFormState((current) => ({ ...current, title: event.target.value }))}
              className={styles.input}
              placeholder={t("Наприклад: Senior Backend Engineer або QA Lead", "e.g. Senior Backend Engineer or QA Lead")}
            />
          </label>

          <label className={styles.label}>
            <span className="font-medium">{t("Компанія", "Company")}</span>
            <input
              type="text"
              value={formState.companyName}
              onChange={(event) => setFormState((current) => ({ ...current, companyName: event.target.value }))}
              className={styles.input}
              placeholder={t("Назва компанії", "Company name")}
            />
          </label>

          <label className={styles.label}>
            <span className="font-medium">{t("Напрям у IT", "IT Domain")}</span>
            <CustomSelect
              value={formState.itDomain}
              onValueChange={(value) => setFormState((current) => ({ ...current, itDomain: value as ItDomain }))}
              options={domainOptions}
              ariaLabel={t("Напрям у IT", "IT Domain")}
              buttonClassName={styles.select}
            />
          </label>

          <label className={styles.label}>
            <span className="font-medium">{t("Джерело", "Source")}</span>
            <CustomSelect
              value={formState.source}
              onValueChange={(value) => setFormState((current) => ({ ...current, source: value as ManualVacancySource }))}
              options={sourceOptions}
              ariaLabel={t("Джерело", "Source")}
              buttonClassName={styles.select}
            />
          </label>

          <label className={styles.label}>
            <span className="font-medium">{t("Формат роботи", "Work Format")}</span>
            <CustomSelect
              value={formState.workFormat}
              onValueChange={(value) => setFormState((current) => ({ ...current, workFormat: value as WorkFormat }))}
              options={workFormatOptions}
              ariaLabel={t("Формат роботи", "Work format")}
              buttonClassName={styles.select}
            />
          </label>

          <label className={`md:col-span-2 ${styles.label}`}>
            <span className="font-medium">{t("URL вакансії", "Vacancy URL")}</span>
            <input
              type="url"
              value={formState.vacancyUrl}
              onChange={(event) => setFormState((current) => ({ ...current, vacancyUrl: event.target.value }))}
              className={styles.input}
              placeholder="https://..."
            />
          </label>

          <label className={`md:col-span-2 ${styles.label}`}>
            <span className="font-medium">{t("Опис вакансії", "Description")}</span>
            <textarea
              value={formState.description}
              onChange={(event) => setFormState((current) => ({ ...current, description: event.target.value }))}
              rows={3}
              className={styles.textarea}
              placeholder={t("Необов'язковий опис або ключові вимоги", "Optional vacancy notes or summary")}
            />
          </label>

          <ApplicationTrackingFields
            value={formState}
            onChange={(patch) => setFormState((current) => ({ ...current, ...patch }))}
            wideClassName="md:col-span-2"
            notesPlaceholder={t("Оновлення від рекрутера, наступні кроки, нагадування...", "Recruiter updates, next steps, reminders...")}
          />
        </DialogBody>

        <DialogFooter className={`justify-end ${styles.footer}`}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={styles.action}
            onClick={() => {
              resetForm();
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
            disabled={isSubmitting}
          >
            {isSubmitting ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : null}
            {t("Додати відгук", "Add Application")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <Button data-native-i18n type="button" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        {t("Додати відгук", "Add Application")}
      </Button>
      {modal}
    </>
  );
}
