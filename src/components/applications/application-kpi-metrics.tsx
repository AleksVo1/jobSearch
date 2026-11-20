"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
    ? ["Надіслано", "Відповіді", "Конверсія", "Співбесіди", "Офери", "Середній час відповіді"]
    : ["Sent", "Replies", "Response rate", "Interviews", "Offers", "Avg. response time"];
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
        <Card key={label} size="sm">
          <CardHeader className="px-3 pb-0.5 pt-3">
            <CardTitle className="text-xs text-muted-foreground">{label}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-3 text-lg font-medium">{values[index]}</CardContent>
        </Card>
      ))}
    </>
  );
}
