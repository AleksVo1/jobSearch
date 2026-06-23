"use client";

import * as React from "react";
import { useTransition } from "react";
import { LanguagesIcon, LoaderCircleIcon } from "lucide-react";

import type { VacancyTranslationResult } from "@/features/ai/vacancy-translation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function VacancyTranslationBlock({
  vacancyId,
}: {
  vacancyId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [translation, setTranslation] = React.useState<VacancyTranslationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleTranslate = () => {
    startTransition(async () => {
      setError(null);

      try {
        const response = await fetch("/api/ai/vacancy-translation", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ vacancyId }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; result?: VacancyTranslationResult }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error(payload?.error ?? "Vacancy translation failed.");
        }

        setTranslation(payload.result);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Vacancy translation failed."
        );
      }
    });
  };

  return (
    <Card className="border-none bg-[radial-gradient(circle_at_top_left,#ecfeff_0%,#f0fdf4_42%,#dbeafe_100%)] ring-1 ring-sky-200/70">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl">AI translation to Ukrainian</CardTitle>
            <CardDescription>
              Translate the vacancy description into Ukrainian without leaving the page.
            </CardDescription>
          </div>
          <Button onClick={handleTranslate} disabled={isPending}>
            {isPending ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <LanguagesIcon data-icon="inline-start" />
            )}
            {translation ? "Translate Again" : "Translate to Ukrainian"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="grid gap-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {translation ? (
          <>
            <Card size="sm">
              <CardHeader>
                <CardTitle>Short summary</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-slate-700">
                {translation.summary}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>Ukrainian translation</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border bg-white px-4 py-4 text-sm leading-7 whitespace-pre-wrap">
                  {translation.translatedDescription}
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-sky-200 bg-white/70 px-4 py-5 text-sm text-muted-foreground">
            Run the translation to get a Ukrainian version of the vacancy description and a short summary.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
