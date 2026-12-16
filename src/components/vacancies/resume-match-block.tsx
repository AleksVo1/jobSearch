"use client";

import * as React from "react";
import { useTransition } from "react";
import Link from "next/link";
import { FileSearch2Icon, LoaderCircleIcon } from "lucide-react";

import type { ResumeMatchResult } from "@/features/ai/resume-match";
import { cn } from "@/lib/utils";
import type { ResumeMatchSource } from "@/server/services/resume-match-service";
import { Dialog } from "@base-ui/react/dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import { VacancyAnalysisDialog, VacancyAnalysisError } from "@/components/vacancies/vacancy-analysis-dialog";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const recommendationStyles = {
  apply: "bg-success text-success-foreground",
  maybe_apply: "bg-warning text-warning-foreground",
  not_relevant: "bg-muted text-muted-foreground",
};

function MatchTags({ items }: { items: string[] }) {
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-2">
      {items.map((item) => (
        <Badge key={item} variant="outline" className="min-w-0 max-w-full shrink whitespace-normal wrap-anywhere">
          {item}
        </Badge>
      ))}
    </div>
  );
}

export function ResumeMatchBlock({
  vacancyId,
  initialResult,
  initialSource,
}: {
  vacancyId: string;
  initialResult: ResumeMatchResult | null;
  initialSource: ResumeMatchSource | null;
}) {
  const { language } = useLanguage();
  const copy = (en: string, uk: string) => language === "uk" ? uk : en;
  function sourceKindLabel(kind: ResumeMatchSource["kind"]) {
    return kind === "builder" ? copy("Resume Builder draft", "Чернетка конструктора") : copy("Uploaded file", "Завантажений файл");
  }
  const noSource = copy("No resume is selected for comparison.", "Не вибрано резюме для порівняння.");
  const recommendationLabels = {
    apply: copy("Apply", "Відгукнутися"),
    maybe_apply: copy("Maybe apply", "Можна відгукнутися"),
    not_relevant: copy("Not relevant", "Не підходить"),
  };
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = React.useState(initialResult);
  const [source, setSource] = React.useState(initialSource);
  const [hasError, setHasError] = React.useState(false);

  const handleCompare = () => {
    startTransition(async () => {
      setHasError(false);

      try {
        const response = await fetch("/api/ai/resume-match", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ vacancyId }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { result?: ResumeMatchResult; source?: ResumeMatchSource }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error("Resume match request failed.");
        }

        setResult(payload.result);
        setSource(payload.source ?? null);
      } catch {
        setHasError(true);
      }
    });
  };

  return (
    <Dialog.Root>
      <div data-native-i18n className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
        <Dialog.Trigger render={<Button variant="outline" className="min-h-11 w-full justify-between whitespace-normal text-left" />}>
          {result ? copy("Open resume comparison", "Відкрити порівняння з резюме") : copy("Compare with active resume", "Порівняти з активним резюме")}
          <span aria-hidden="true">↗</span>
        </Dialog.Trigger>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
          <span className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">{source ? `${sourceKindLabel(source.kind)}: ${source.title}` : noSource}</span>
          {result ? <Badge className="bg-success text-success-foreground">{copy("Match", "Збіг")} · {result.matchPercentage}%</Badge> : (
            <Badge variant="outline">{copy("Not generated", "Ще не створено")}</Badge>
          )}
        </div>
      </div>
      <VacancyAnalysisDialog
        title={copy("Compare with active resume", "Порівняння з активним резюме")}
        description={copy("Compare the selected resume with this vacancy. The resume source is shown below.", "Порівняйте вибране резюме з вакансією. Джерело резюме вказано нижче.")}
        closeLabel={copy("Close resume comparison", "Закрити порівняння з резюме")}
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {source ? `${copy("Resume source", "Джерело резюме")}: ${sourceKindLabel(source.kind)} · ${source.title}` : noSource}
          </p>
          <Button onClick={handleCompare} disabled={isPending} aria-busy={isPending}>
            {isPending ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <FileSearch2Icon data-icon="inline-start" />
            )}
            {isPending ? copy("Comparing…", "Порівнюю…") : copy("Compare", "Порівняти")}
          </Button>
        </div>
        {hasError && <VacancyAnalysisError>{copy("Could not compare the resume. Try again.", "Не вдалося порівняти резюме. Спробуйте ще раз.")}</VacancyAnalysisError>}

        {result ? (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-muted px-4 py-3">
              <div className="flex items-baseline gap-2">
                <span className="text-sm text-muted-foreground">{copy("Match", "Збіг")}</span>
                <strong className="text-2xl">{result.matchPercentage}%</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">{copy("Recommendation", "Рекомендація")}</span>
                <Badge className={recommendationStyles[result.recommendation]}>{recommendationLabels[result.recommendation]}</Badge>
              </div>
            </div>

            <Card size="sm">
              <CardContent className="grid min-w-0 grid-cols-1 gap-4 text-sm leading-relaxed">
                <div>
                  <h3 className="mb-2 font-semibold">{copy("Strong matches", "Сильні збіги")}</h3>
                  {result.strongMatches.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.strongMatches.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">{copy("No strong matches identified yet.", "Сильних збігів не виявлено.")}</p>
                  )}
                </div>
                <div className="border-t pt-3">
                  <h3 className="mb-2 font-semibold">{copy("Possible gaps", "Можливі прогалини")}</h3>
                  {result.possibleGaps.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.possibleGaps.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">{copy("No significant gaps identified.", "Значних прогалин не виявлено.")}</p>
                  )}
                </div>
                {result.usefulResumeSkills.length > 0 ? (
                  <div className="border-t pt-3">
                    <h3 className="mb-2 font-semibold">{copy("Useful resume skills", "Релевантні навички з резюме")}</h3>
                    <MatchTags items={result.usefulResumeSkills} />
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>{copy("Resume adaptation", "Адаптація резюме")}</CardTitle>
              </CardHeader>
              <CardContent className="grid min-w-0 grid-cols-1 gap-4 text-sm leading-relaxed">
                <div>
                  <h3 className="mb-1 font-semibold">{copy("Tailored summary", "Адаптований опис")}</h3>
                  <p className="wrap-anywhere">{result.tailoredResume.summary}</p>
                </div>
                {result.tailoredResume.experiencePointsToHighlight.length > 0 ? (
                  <div>
                    <h3 className="mb-1 font-semibold">{copy("Experience to emphasize", "На якому досвіді зробити акцент")}</h3>
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.tailoredResume.experiencePointsToHighlight.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                ) : null}
                {result.tailoredResume.skillsToHighlight.length > 0 ? (
                  <div>
                    <h3 className="mb-2 font-semibold">{copy("Skills to highlight", "Які навички підкреслити")}</h3>
                    <MatchTags items={result.tailoredResume.skillsToHighlight} />
                  </div>
                ) : null}
                {result.tailoredResume.keywordsToAddIfTrue.length > 0 ? (
                  <div className="space-y-2 border-t pt-3">
                    <h3 className="font-semibold">{copy("Keywords to add if true", "Що додати, якщо це відповідає вашому досвіду")}</h3>
                    <MatchTags items={result.tailoredResume.keywordsToAddIfTrue} />
                    <p className="text-muted-foreground">
                      {copy("Open the builder to add only the keywords you can confirm from real experience.", "Додавайте в конструкторі лише те, що можете підтвердити власним досвідом.")}
                    </p>
                    <Link
                      href={{
                        pathname: "/resume-builder",
                        query: {
                          ...(source?.kind === "builder" ? { documentId: source.id } : {}),
                          keyword: result.tailoredResume.keywordsToAddIfTrue,
                        },
                      }}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "h-auto min-h-11 max-w-full py-1.5 text-center whitespace-normal wrap-anywhere sm:min-h-9",
                      )}
                    >
                      {copy("Verify and add in Resume Builder", "Перевірити й додати в конструкторі")}
                    </Link>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-5 text-sm text-muted-foreground">
            {copy("Run the comparison to see what matches and where there may be gaps.", "Запустіть порівняння, щоб побачити збіги та можливі прогалини.")}
          </div>
        )}
      </VacancyAnalysisDialog>
    </Dialog.Root>
  );
}
