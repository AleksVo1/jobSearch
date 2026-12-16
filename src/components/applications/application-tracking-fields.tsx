"use client";

import * as React from "react";

import { applicationDialog as styles } from "@/components/applications/application-dialog-styles";
import { CustomSelect } from "@/components/common/custom-select";
import { useLanguage } from "@/components/providers/language-provider";
import {
  selectableApplicationResponseStatuses,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { toDateInputValue } from "@/lib/dates/normalize-date";
import { cn } from "@/lib/utils";

export const APPLICATION_CHANNELS = [
  "job_board",
  "direct_outreach",
  "referral",
  "inbound",
] as const;
export type ApplicationChannel = (typeof APPLICATION_CHANNELS)[number];

export const applicationChannelLabels: Record<ApplicationChannel, [uk: string, en: string]> = {
  job_board: ["Джобборд / форма сайту", "Job board"],
  direct_outreach: ["Прямий контакт (HR / HM)", "Direct outreach"],
  referral: ["Рекомендація / реферал", "Referral"],
  inbound: ["Вхідний контакт", "Inbound"],
};

const statusLabels: Record<ApplicationResponseStatus, [uk: string, en: string]> = {
  no_response: ["Відповіді ще немає", "No response yet"],
  recruiter_replied: ["Інше оновлення", "Other update"],
  screening: ["Скринінг", "Screening"],
  interview_scheduled: ["Співбесіду заплановано", "Interview scheduled"],
  test_task: ["Тестове завдання", "Test task"],
  offer: ["Офер", "Offer"],
  rejected: ["Відмова", "Rejected"],
  withdrawn: ["Відкликано", "Withdrawn"],
};

export interface ApplicationTrackingState {
  applicationDate: string;
  responseStatus: ApplicationResponseStatus;
  responseDate: string;
  channel: ApplicationChannel;
  nextFollowUpAt: string;
  notes: string;
}

export function buildTrackingState(
  application?: {
    applicationDate?: string | null;
    responseStatus?: ApplicationResponseStatus | null;
    responseDate?: string | null;
    channel?: string | null;
    nextFollowUpAt?: string | null;
    notes?: string | null;
  } | null
): ApplicationTrackingState {
  const channel = APPLICATION_CHANNELS.includes(application?.channel as ApplicationChannel)
    ? (application?.channel as ApplicationChannel)
    : "job_board";
  return {
    applicationDate: toDateInputValue(
      application?.applicationDate ? new Date(application.applicationDate) : new Date()
    ),
    responseStatus: application?.responseStatus ?? "no_response",
    responseDate: application?.responseDate?.slice(0, 10) ?? "",
    channel,
    nextFollowUpAt: application?.nextFollowUpAt?.slice(0, 10) ?? "",
    notes: application?.notes ?? "",
  };
}

/**
 * Shared "application tracking" form fields (date, status, response date, channel, follow-up, notes)
 * used by both the vacancy application dialog and the manual application dialog.
 */
export function ApplicationTrackingFields({
  value,
  onChange,
  showHints = false,
  wideClassName,
  notesPlaceholder,
}: {
  value: ApplicationTrackingState;
  onChange: (patch: Partial<ApplicationTrackingState>) => void;
  showHints?: boolean;
  /** Extra class applied to full-width fields (e.g. `md:col-span-2` inside a 2-col grid). */
  wideClassName?: string;
  notesPlaceholder?: string;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const statusOptions = selectableApplicationResponseStatuses.map((status) => ({
    value: status,
    label: t(...statusLabels[status]),
  }));

  const channelOptions = APPLICATION_CHANNELS.map((channel) => ({
    value: channel,
    label: t(...applicationChannelLabels[channel]),
  }));

  return (
    <>
      <label className={styles.label}>
        <span className="font-medium">{t("Дата відгуку", "Application Date")}</span>
        <input
          type="datetime-local"
          value={value.applicationDate}
          onChange={(event) => onChange({ applicationDate: event.target.value })}
          className={styles.input}
        />
      </label>

      <label className={styles.label}>
        <span className="font-medium">{t("Статус відповіді", "Response Status")}</span>
        <CustomSelect
          value={value.responseStatus}
          onValueChange={(next) => onChange({ responseStatus: next as ApplicationResponseStatus })}
          options={statusOptions}
          ariaLabel={t("Статус відповіді", "Response status")}
          buttonClassName={styles.select}
        />
        {showHints ? (
          <span className="text-xs text-muted-foreground">
            {t("Необов'язково. За замовчуванням: відповіді ще немає.", "Optional. Default: No response yet.")}
          </span>
        ) : null}
      </label>

      <label className={styles.label}>
        <span className="font-medium">{t("Дата відповіді", "Response Date")}</span>
        <input
          type="date"
          value={value.responseDate}
          onChange={(event) => onChange({ responseDate: event.target.value })}
          className={styles.input}
        />
        {showHints ? (
          <span className="text-xs text-muted-foreground">{t("Необов'язково.", "Optional.")}</span>
        ) : null}
      </label>

      <label className={styles.label}>
        <span className="font-medium">{t("Канал подачі", "Channel")}</span>
        <CustomSelect
          value={value.channel}
          onValueChange={(next) => onChange({ channel: next as ApplicationChannel })}
          options={channelOptions}
          ariaLabel={t("Канал подачі", "Application channel")}
          buttonClassName={styles.select}
        />
      </label>

      <label className={cn(styles.label, wideClassName)}>
        <span className="font-medium">{t("Нагадування (follow-up)", "Next follow-up date")}</span>
        <input
          type="date"
          value={value.nextFollowUpAt}
          onChange={(event) => onChange({ nextFollowUpAt: event.target.value })}
          className={styles.input}
        />
        {showHints ? (
          <span className="text-xs text-muted-foreground">
            {t("Необов'язково. Дата наступного нагадування про відгук.", "Optional. Scheduled date to follow up.")}
          </span>
        ) : null}
      </label>

      <label className={cn(styles.label, wideClassName)}>
        <span className="font-medium">{t("Нотатки", "Notes")}</span>
        <textarea
          value={value.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          rows={4}
          className={styles.textarea}
          placeholder={
            notesPlaceholder ??
            t(
              "Нотатки, контакти рекрутера, наступні кроки...",
              "Optional notes, recruiter updates, next steps, follow-up reminders...",
            )
          }
        />
      </label>
    </>
  );
}
