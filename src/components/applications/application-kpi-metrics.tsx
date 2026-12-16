"use client";

import { useLanguage } from "@/components/providers/language-provider";

export function ApplicationKpiMetrics({
  applicationsSent,
  activeApplications,
  withdrawnCount = 0,
  repliesReceived,
  responseRate,
  scheduledInterviews,
  offerStatus,
  averageResponseTime,
}: {
  applicationsSent: number;
  activeApplications?: number;
  withdrawnCount?: number;
  repliesReceived: number;
  responseRate: number | null;
  scheduledInterviews: number;
  offerStatus: number;
  averageResponseTime: string | null;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const labels = uk
    ? ["Надіслано", "Відповіді", "Частка відповідей", "Статус «Співбесіда запланована»", "Статус «Офер»", "Середній час відповіді"]
    : ["Sent", "Replies", "Response rate", "Interview scheduled status", "Offer status", "Avg. response time"];
  const activeCount = activeApplications ?? applicationsSent - withdrawnCount;
  const values = [
    applicationsSent,
    repliesReceived,
    responseRate === null ? "—" : `${responseRate}%`,
    scheduledInterviews,
    offerStatus,
    averageResponseTime === null ? "—" : `${averageResponseTime} ${uk ? "д." : "d"}`,
  ];
  const hints: Array<string | null> = [
    withdrawnCount > 0 ? (uk ? `активних: ${activeCount}` : `${activeCount} active`) : null,
    null,
    withdrawnCount > 0 && activeCount > 0
      ? (uk ? `${repliesReceived} з ${activeCount} активних` : `${repliesReceived} of ${activeCount} active`)
      : null,
    null,
    null,
    null,
  ];

  return (
    <>
      {labels.map((label, index) => (
        <div key={label} data-native-i18n className="min-w-0 border-b border-r border-border px-3 py-3">
          <p className="text-[0.65rem] font-medium uppercase tracking-[0.08em] text-muted-foreground [overflow-wrap:anywhere]">{label}</p>
          <p className="mt-0.5 text-base font-semibold leading-none text-card-foreground">{values[index]}</p>
          {hints[index] ? (
            <p className="mt-1 text-[0.68rem] text-muted-foreground">{hints[index]}</p>
          ) : null}
        </div>
      ))}
    </>
  );
}
