"use client";

import * as React from "react";
import { useTransition } from "react";
import Link from "next/link";
import { FileSearch2Icon, LoaderCircleIcon } from "lucide-react";

import type { ResumeMatchResult } from "@/features/ai/resume-match";
import type { ResumeMatchSource } from "@/server/services/resume-match-service";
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
    <Card className="border-none bg-[radial-gradient(circle_at_top_left,#f8fafc_0%,#eff6ff_42%,#e0f2fe_100%)] ring-1 ring-sky-200/70">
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
            <div className="grid gap-4 md:grid-cols-[160px_minmax(0,1fr)]">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>Match</CardTitle>
                </CardHeader>
                <CardContent className="text-3xl font-semibold">
                  {result.matchPercentage}%
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>Recommendation</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center gap-2">
                  <Badge>{recommendationLabel(result.recommendation)}</Badge>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>Strong matches</CardTitle>
                </CardHeader>
                <CardContent className="max-h-48 space-y-2 overflow-y-auto pr-1 text-sm overscroll-contain">
                  {result.strongMatches.length > 0 ? (
                    result.strongMatches.map((item) => <p key={item}>• {item}</p>)
                  ) : (
                    <p className="text-muted-foreground">No strong matches identified yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>Possible gaps</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {result.possibleGaps.length > 0 ? (
                    result.possibleGaps.map((item) => <p key={item}>• {item}</p>)
                  ) : (
                    <p className="text-muted-foreground">No significant gaps identified.</p>
                  )}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>Useful resume skills</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {result.usefulResumeSkills.length > 0 ? (
                    result.usefulResumeSkills.map((item) => (
                      <Badge key={item} variant="outline">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No skills extracted yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>Tailored summary</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-700">
                  {result.tailoredResume.summary}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>{t("Keywords to add if true")}</CardTitle>
                  <CardDescription>
                    {t("Open the builder to add only the keywords you can confirm from real experience.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {result.tailoredResume.keywordsToAddIfTrue.length > 0 ? (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {result.tailoredResume.keywordsToAddIfTrue.map((item) => (
                          <Badge key={item} variant="outline">{item}</Badge>
                        ))}
                      </div>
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
                    </>
                  ) : (
                    <p className="text-muted-foreground">
                      No extra vacancy keywords to verify right now.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>Skills to highlight</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {result.tailoredResume.skillsToHighlight.length > 0 ? (
                    result.tailoredResume.skillsToHighlight.map((item) => (
                      <Badge key={item} variant="outline">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No priority skills identified yet.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>Experience to emphasize</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {result.tailoredResume.experiencePointsToHighlight.length > 0 ? (
                    result.tailoredResume.experiencePointsToHighlight.map((item) => (
                      <p key={item}>• {item}</p>
                    ))
                  ) : (
                    <p className="text-muted-foreground">
                      No clear experience highlights extracted yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-sky-200 bg-white/70 px-4 py-5 text-sm text-muted-foreground">
            Run the comparison to see match percentage, strong matches, and possible gaps.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
