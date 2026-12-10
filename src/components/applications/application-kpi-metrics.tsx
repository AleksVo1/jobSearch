"use client";

import { useLanguage } from "@/components/providers/language-provider";

export function ApplicationKpiMetrics({
  applicationsSent,
  repliesReceived,
  responseRate,
  interviews,
  offers,
  averageResponseTime,
}: {
  applicationsSent: number;
  repliesReceived: number;
  responseRate: number | null;
  interviews: number;
  offers: number;
  averageResponseTime: string | null;
}) {
  const { language } = useLanguage();
  const labels = language === "uk"
    ? ["Надіслано", "Відповіді", "Конверсія", "Проведені співбесіди", "Офери", "Середній час відповіді"]
    : ["Sent", "Replies", "Response rate", "Completed interviews", "Offers", "Avg. response time"];
  const values = [
    applicationsSent,
    repliesReceived,
    responseRate === null ? "—" : `${responseRate}%`,
    interviews,
    offers,
    averageResponseTime === null ? "—" : `${averageResponseTime} ${language === "uk" ? "д." : "d"}`,
  ];

  return (
    <>
      {labels.map((label, index) => (
        <div key={label} className="border-b border-r border-slate-200 px-3 py-3">
          <p className="truncate text-[0.65rem] font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
          <p className="mt-0.5 text-base font-semibold leading-none text-slate-900">{values[index]}</p>
        </div>
      ))}
    </>
  );
}
