import { useMemo } from "react";
import { CheckCircle2Icon, CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import { hasOriginalAtsFeedback, localizeAtsFeedback } from "@/features/ats/localize-feedback";
import type { AtsCheckResult } from "@/features/ats/types";
import { atsUi } from "@/features/ats/ui-copy";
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
  result: rawResult,
  isChecking,
}: {
  result: AtsCheckResult | null;
  isChecking: boolean;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const t = atsUi(language);
  const result = useMemo(() => rawResult ? localizeAtsFeedback(rawResult, language) : null, [rawResult, language]);
  const originalFeedback = useMemo(() => rawResult ? hasOriginalAtsFeedback(rawResult, { mode: "builder" }) : false, [rawResult]);
  return (
    <Card data-native-i18n className="bg-card">
      <CardHeader>
        <CardTitle>{uk ? "Перевірка ATS" : "ATS check"}</CardTitle>
        <CardDescription>
          {uk ? "Оцінюємо структуру та зміст поточної чернетки." : "This check looks at the structure and content of your current draft."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!result ? (
          <div role="status" className="rounded-xl border border-dashed border-border bg-muted px-4 py-6 text-sm text-muted-foreground">
            {isChecking
              ? (uk ? "Перевіряємо резюме…" : "Checking the resume…")
              : (uk ? "Запустіть перевірку, щоб побачити оцінку та поради." : "Run the check to see your score and suggestions.")}
          </div>
        ) : (
          <>
            <div role="status" className="flex flex-wrap items-center gap-3">
              <Badge className={statusTone(result.status)}>
                {statusLabel(result.status, uk)}
              </Badge>
              <div className="text-3xl font-semibold text-foreground">{result.score}/100</div>
            </div>

            <p className="text-sm text-foreground">{result.summary}</p>
            {originalFeedback && <p className="text-sm text-muted-foreground">{t("originalFeedback")}</p>}

            <AtsAnalysisReport atsCheck={result} compact />

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CheckCircle2Icon className="size-4 text-success-foreground" />
                  <span>{t("strengths")}</span>
                </div>
                {result.goodPoints.length ? (
                  <ul className="space-y-2 text-sm text-foreground">
                    {result.goodPoints.map((item) => (
                      <li key={item} className="rounded-lg bg-success px-3 py-2">{item}</li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">{t("noStrengths")}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CircleAlertIcon className="size-4 text-info-foreground" />
                  <span>{uk ? "Виявлені навички" : "Detected skills"}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.detectedSkills.length > 0 ? (
                    result.detectedSkills.map((item) => (
                      <Badge key={item} variant="secondary">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">{uk ? "Ключових слів із QA ще не знайдено." : "No QA keywords found yet."}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <TriangleAlertIcon className="size-4 text-warning-foreground" />
                <span>{t("improvements")}</span>
              </div>
              <div className="space-y-3">
                {result.improvements.length ? result.improvements.map((item) => {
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
                      {issue?.description && issue.description !== item.howToFix && <p className="mt-2 text-foreground">{item.howToFix}</p>}
                      {item.example ? (
                        <p className="mt-2 rounded-lg bg-card px-3 py-2 text-foreground">
                          {uk ? "Приклад:" : "Example:"} {item.example}
                        </p>
                      ) : null}
                    </div>
                  );
                }) : <p className="text-sm text-muted-foreground">{uk ? "Порад щодо покращення поки немає." : "No improvement tips were provided."}</p>}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
