"use client";

import { useLanguage } from "@/components/providers/language-provider";

export function ApplicationKpiMetrics({
  applicationsSent,
  repliesReceived,
  responseRate,
  scheduledInterviews,
  offerStatus,
  averageResponseTime,
}: {
  applicationsSent: number;
  repliesReceived: number;
  responseRate: number | null;
  scheduledInterviews: number;
  offerStatus: number;
  averageResponseTime: string | null;
}) {
  const { language } = useLanguage();
  const labels = language === "uk"
    ? ["Надіслано", "Відповіді", "Частка відповідей", "Статус «Співбесіда запланована»", "Статус «Офер»", "Середній час відповіді"]
    : ["Sent", "Replies", "Response rate", "Interview scheduled status", "Offer status", "Avg. response time"];
  const values = [
    applicationsSent,
    repliesReceived,
    responseRate === null ? "—" : `${responseRate}%`,
    scheduledInterviews,
    offerStatus,
    averageResponseTime === null ? "—" : `${averageResponseTime} ${language === "uk" ? "д." : "d"}`,
  ];

  return (
    <>
      {labels.map((label, index) => (
        <div key={label} data-native-i18n className="min-w-0 border-b border-r border-border px-3 py-3">
          <p className="text-[0.65rem] font-medium uppercase tracking-[0.08em] text-muted-foreground [overflow-wrap:anywhere]">{label}</p>
          <p className="mt-0.5 text-base font-semibold leading-none text-card-foreground">{values[index]}</p>
        </div>
      ))}
    </>
  );
}
