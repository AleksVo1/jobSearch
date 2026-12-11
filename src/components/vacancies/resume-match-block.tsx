"use client";

import * as React from "react";
import { useTransition } from "react";
import Link from "next/link";
import { FileSearch2Icon, LoaderCircleIcon } from "lucide-react";

import type { ResumeMatchResult } from "@/features/ai/resume-match";
import type { ResumeMatchSource } from "@/server/services/resume-match-service";
import { Dialog } from "@base-ui/react/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function recommendationLabel(value: ResumeMatchResult["recommendation"]) {
  switch (value) {
    case "apply":
      return "Apply";
    case "maybe_apply":
      return "Maybe apply";
    case "not_relevant":
      return "Not relevant";
  }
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
  const { t } = useLanguage();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = React.useState(initialResult);
  const [source, setSource] = React.useState(initialSource);
  const [error, setError] = React.useState<string | null>(null);

  const handleCompare = () => {
    startTransition(async () => {
      setError(null);

      try {
        const response = await fetch("/api/ai/resume-match", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ vacancyId }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; result?: ResumeMatchResult; source?: ResumeMatchSource }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error(payload?.error ?? "Resume match request failed.");
        }

        setResult(payload.result);
        setSource(payload.source ?? null);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Resume match request failed."
        );
      }
    });
  };

  return (
    <Dialog.Root>
      <div className="grid gap-2 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
        <Dialog.Trigger render={<Button variant="outline" className="w-full justify-between" />}>{result ? "Відкрити порівняння з резюме" : "Порівняти з активним резюме"}<span aria-hidden="true">↗</span></Dialog.Trigger>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{source ? `${source.kind === "builder" ? t("Resume Builder draft") : t("Uploaded file")}: ${source.title}` : t("No resume source is selected for comparison.")}</span>
          {result ? <Badge variant="secondary">Згенеровано · {result.matchPercentage}% збіг</Badge> : <Badge variant="outline">Ще не створено</Badge>}
        </div>
      </div>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Viewport className="fixed inset-0 z-[61] grid place-items-center overflow-y-auto p-4">
          <Dialog.Popup className="relative w-full max-w-3xl rounded-2xl outline-none">
            <Dialog.Title className="sr-only">Порівняння з активним резюме</Dialog.Title>
            <Dialog.Description className="sr-only">Порівняйте вибране резюме з вимогами вакансії та перегляньте результат.</Dialog.Description>
    <Card className="max-h-[85vh] overflow-y-auto border-none bg-[radial-gradient(circle_at_top_left,#f8fafc_0%,#eff6ff_42%,#e0f2fe_100%)] ring-1 ring-sky-200/70">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl">Compare with active resume</CardTitle>
            <CardDescription>
              {t("Compare the selected resume with this vacancy. The source is shown below the result.")}
            </CardDescription>
            {source ? (
              <p className="text-sm text-slate-600">
                {t("Comparison source")}: {source.kind === "builder" ? t("Resume Builder draft") : t("Uploaded file")} · {source.title}
              </p>
            ) : (
              <p className="text-sm text-amber-800">{t("No resume source is selected for comparison.")}</p>
            )}
          </div>
          <Button onClick={handleCompare} disabled={isPending}>
            {isPending ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <FileSearch2Icon data-icon="inline-start" />
            )}
            Compare
          </Button>
        </div>
      </CardHeader>

      <CardContent className="grid gap-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {result ? (
          <>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-card px-4 py-3">
              <div className="flex items-baseline gap-2">
                <span className="text-sm text-muted-foreground">{t("Match")}</span>
                <strong className="text-2xl">{result.matchPercentage}%</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("Recommendation")}</span>
                <Badge>{t(recommendationLabel(result.recommendation))}</Badge>
              </div>
            </div>

            <Card size="sm">
              <CardContent className="grid gap-4 text-sm leading-relaxed">
                <div>
                  <h3 className="mb-2 font-semibold">{t("Strong matches")}</h3>
                  {result.strongMatches.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.strongMatches.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">{t("No strong matches identified yet.")}</p>
                  )}
                </div>
                <div className="border-t pt-3">
                  <h3 className="mb-2 font-semibold">{t("Possible gaps")}</h3>
                  {result.possibleGaps.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.possibleGaps.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">{t("No significant gaps identified.")}</p>
                  )}
                </div>
                {result.usefulResumeSkills.length > 0 ? (
                  <div className="border-t pt-3">
                    <h3 className="mb-2 font-semibold">{t("Useful resume skills")}</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.usefulResumeSkills.map((item) => (
                        <Badge key={item} variant="outline">{item}</Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>{t("Resume adaptation")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm leading-relaxed">
                <div>
                  <h3 className="mb-1 font-semibold">{t("Tailored summary")}</h3>
                  <p className="wrap-anywhere">{result.tailoredResume.summary}</p>
                </div>
                {result.tailoredResume.experiencePointsToHighlight.length > 0 ? (
                  <div>
                    <h3 className="mb-1 font-semibold">{t("Experience to emphasize")}</h3>
                    <ul className="list-disc space-y-1 pl-5 wrap-anywhere">
                      {result.tailoredResume.experiencePointsToHighlight.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                ) : null}
                {result.tailoredResume.skillsToHighlight.length > 0 ? (
                  <div>
                    <h3 className="mb-2 font-semibold">{t("Skills to highlight")}</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.tailoredResume.skillsToHighlight.map((item) => (
                        <Badge key={item} variant="outline">{item}</Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                {result.tailoredResume.keywordsToAddIfTrue.length > 0 ? (
                  <div className="space-y-2 border-t pt-3">
                    <h3 className="font-semibold">{t("Keywords to add if true")}</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.tailoredResume.keywordsToAddIfTrue.map((item) => (
                        <Badge key={item} variant="outline">{item}</Badge>
                      ))}
                    </div>
                    <p className="text-muted-foreground">
                      {t("Open the builder to add only the keywords you can confirm from real experience.")}
                    </p>
                    <Link
                      href={{
                        pathname: "/resume-builder",
                        query: {
                          ...(source?.kind === "builder" ? { documentId: source.id } : {}),
                          keyword: result.tailoredResume.keywordsToAddIfTrue,
                        },
                      }}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {t("Verify and add in Resume Builder")}
                    </Link>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-sky-200 bg-white/70 px-4 py-5 text-sm text-muted-foreground">
            Run the comparison to see match percentage, strong matches, and possible gaps.
          </div>
        )}
      </CardContent>
    </Card>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
