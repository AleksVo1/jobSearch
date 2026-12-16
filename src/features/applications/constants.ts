export const applicationResponseStatuses = [
  "no_response",
  "recruiter_replied",
  "screening",
  "interview_scheduled",
  "test_task",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export const selectableApplicationResponseStatuses = [
  "no_response",
  "screening",
  "interview_scheduled",
  "test_task",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationResponseStatus =
  (typeof applicationResponseStatuses)[number];

export const applicationStatusMeta: Record<
  ApplicationResponseStatus,
  {
    label: string;
    badgeClassName: string;
    chartClassName: string;
  }
> = {
  no_response: {
    label: "No response yet",
    badgeClassName: "bg-slate-100 text-slate-700",
    chartClassName: "bg-slate-400",
  },
  recruiter_replied: {
    label: "Other update",
    badgeClassName: "bg-sky-100 text-sky-700",
    chartClassName: "bg-sky-500",
  },
  screening: {
    label: "Screening",
    badgeClassName: "bg-violet-100 text-violet-700",
    chartClassName: "bg-violet-500",
  },
  interview_scheduled: {
    label: "Interview scheduled",
    badgeClassName: "bg-fuchsia-100 text-fuchsia-700",
    chartClassName: "bg-fuchsia-500",
  },
  test_task: {
    label: "Test task",
    badgeClassName: "bg-amber-100 text-amber-700",
    chartClassName: "bg-amber-500",
  },
  offer: {
    label: "Offer",
    badgeClassName: "bg-emerald-100 text-emerald-700",
    chartClassName: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    badgeClassName: "bg-rose-100 text-rose-700",
    chartClassName: "bg-rose-500",
  },
  withdrawn: {
    label: "Withdrawn",
    badgeClassName: "bg-slate-200 text-slate-600",
    chartClassName: "bg-slate-500",
  },
};

export function getApplicationStatusLabel(status: ApplicationResponseStatus) {
  return applicationStatusMeta[status].label;
}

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
