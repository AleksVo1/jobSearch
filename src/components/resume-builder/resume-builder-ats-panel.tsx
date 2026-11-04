import { CheckCircle2Icon, CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import type { AtsCheckResult } from "@/features/ats/types";
import { AtsAnalysisReport } from "@/components/resume/ats-analysis-report";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function statusLabel(status: AtsCheckResult["status"]) {
  switch (status) {
    case "excellent":
      return "Відмінно";
    case "good":
      return "Добре";
    case "medium":
      return "Середньо";
    case "high_risk":
      return "Високий ризик";
  }
}

function statusTone(status: AtsCheckResult["status"]) {
  switch (status) {
    case "excellent":
      return "bg-emerald-100 text-emerald-900";
    case "good":
      return "bg-sky-100 text-sky-900";
    case "medium":
      return "bg-amber-100 text-amber-900";
    case "high_risk":
      return "bg-rose-100 text-rose-900";
  }
}

export function ResumeBuilderAtsPanel({
  result,
  isChecking,
}: {
  result: AtsCheckResult | null;
  isChecking: boolean;
}) {
  return (
    <Card className="border-none bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] ring-1 ring-slate-200/80">
      <CardHeader>
        <CardTitle>ATS-перевірка</CardTitle>
        <CardDescription>
          Структурована ATS-оцінка за даними конструктора, а не лише текстом завантаженого PDF.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!result ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-600">
            {isChecking
              ? "Виконуємо ATS-перевірку..."
              : "Запустіть ATS-перевірку, щоб побачити оцінку, проблеми та способи їх виправлення."}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Badge className={statusTone(result.status)}>
                {statusLabel(result.status)}
              </Badge>
              <div className="text-3xl font-semibold text-slate-950">{result.score}/100</div>
            </div>

            <p className="text-sm text-slate-700">{result.summary}</p>

            <AtsAnalysisReport analysis={result.analysis} />

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <CheckCircle2Icon className="size-4 text-emerald-600" />
                  <span>Що добре</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  {result.goodPoints.map((item) => (
                    <li key={item} className="rounded-lg bg-emerald-50 px-3 py-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <CircleAlertIcon className="size-4 text-sky-600" />
                  <span>Виявлені навички</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.detectedSkills.length > 0 ? (
                    result.detectedSkills.map((item) => (
                      <Badge key={item} variant="secondary">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-slate-600">QA-ключові слова ще не знайдено.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <TriangleAlertIcon className="size-4 text-amber-600" />
                <span>Що варто покращити</span>
              </div>
              <div className="space-y-3">
                {result.improvements.map((item) => {
                  const issue = result.issues.find(
                    (candidate) => candidate.code === item.issueCode
                  );

                  return (
                    <div
                      key={item.issueCode}
                      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-slate-800"
                    >
                      <p className="font-medium">{issue?.title ?? item.title}</p>
                      <p className="mt-1 text-slate-700">
                        {issue?.description ?? item.howToFix}
                      </p>
                      <p className="mt-2 text-slate-800">{item.howToFix}</p>
                      {item.example ? (
                        <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-slate-700">
                          Приклад: {item.example}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
