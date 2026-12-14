import { CheckCircle2Icon, CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import type { AtsCheckResult } from "@/features/ats/types";
import { useLanguage } from "@/components/providers/language-provider";
import { AtsAnalysisReport } from "@/components/resume/ats-analysis-report";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function statusLabel(status: AtsCheckResult["status"], uk: boolean) {
  switch (status) {
    case "excellent":
      return uk ? "Відмінно" : "Excellent";
    case "good":
      return uk ? "Добре" : "Good";
    case "medium":
      return uk ? "Середньо" : "Fair";
    case "high_risk":
      return uk ? "Високий ризик" : "High risk";
  }
}

function statusTone(status: AtsCheckResult["status"]) {
  switch (status) {
    case "excellent":
      return "bg-success text-success-foreground";
    case "good":
      return "bg-info text-info-foreground";
    case "medium":
      return "bg-warning text-warning-foreground";
    case "high_risk":
      return "bg-destructive/10 text-foreground";
  }
}

export function ResumeBuilderAtsPanel({
  result,
  isChecking,
}: {
  result: AtsCheckResult | null;
  isChecking: boolean;
}) {
  const uk = useLanguage().language === "uk";
  return (
    <Card className="bg-card">
      <CardHeader data-native-i18n>
        <CardTitle>{uk ? "Перевірка ATS" : "ATS check"}</CardTitle>
        <CardDescription>
          {uk ? "Оцінюємо структуру й вміст поточної чернетки." : "This check looks at the structure and content of your current draft."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!result ? (
          <div role="status" data-native-i18n className="rounded-xl border border-dashed border-border bg-muted px-4 py-6 text-sm text-muted-foreground">
            {isChecking
              ? (uk ? "Перевіряємо резюме…" : "Checking the resume…")
              : (uk ? "Запустіть перевірку, щоб побачити оцінку та поради." : "Run the check to see your score and suggestions.")}
          </div>
        ) : (
          <>
            <div role="status" data-native-i18n className="flex flex-wrap items-center gap-3">
              <Badge className={statusTone(result.status)}>
                {statusLabel(result.status, uk)}
              </Badge>
              <div className="text-3xl font-semibold text-foreground">{result.score}/100</div>
            </div>

            <p className="text-sm text-foreground">{result.summary}</p>

            <AtsAnalysisReport atsCheck={result} compact />

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CheckCircle2Icon className="size-4 text-success-foreground" />
                  <span data-native-i18n>{uk ? "Що добре" : "Strengths"}</span>
                </div>
                <ul className="space-y-2 text-sm text-foreground">
                  {result.goodPoints.map((item) => (
                    <li key={item} className="rounded-lg bg-success px-3 py-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CircleAlertIcon className="size-4 text-info-foreground" />
                  <span data-native-i18n>{uk ? "Виявлені навички" : "Detected skills"}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.detectedSkills.length > 0 ? (
                    result.detectedSkills.map((item) => (
                      <Badge key={item} variant="secondary">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span data-native-i18n className="text-sm text-muted-foreground">{uk ? "Ключових слів із QA ще не знайдено." : "No QA keywords found yet."}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <TriangleAlertIcon className="size-4 text-warning-foreground" />
                <span data-native-i18n>{uk ? "Що варто покращити" : "What to improve"}</span>
              </div>
              <div className="space-y-3">
                {result.improvements.map((item) => {
                  const issue = result.issues.find(
                    (candidate) => candidate.code === item.issueCode
                  );

                  return (
                    <div
                      key={item.issueCode}
                      className="rounded-xl border border-border bg-warning px-4 py-4 text-sm text-foreground"
                    >
                      <p className="font-medium">{issue?.title ?? item.title}</p>
                      <p className="mt-1 text-foreground">
                        {issue?.description ?? item.howToFix}
                      </p>
                      <p className="mt-2 text-foreground">{item.howToFix}</p>
                      {item.example ? (
                        <p className="mt-2 rounded-lg bg-card px-3 py-2 text-foreground">
                          {uk ? "Приклад:" : "Example:"} {item.example}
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
