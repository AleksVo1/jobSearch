"use client";

import * as React from "react";
import { useTransition } from "react";
import { LanguagesIcon, LoaderCircleIcon } from "lucide-react";

import type { VacancyTranslationResult } from "@/features/ai/vacancy-translation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function VacancyDescriptionCard({
  vacancyId,
  descriptionHtml,
}: {
  vacancyId: string;
  descriptionHtml: string;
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
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Description</CardTitle>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={handleTranslate}
          disabled={isPending}
          aria-label={translation ? "Translate description again" : "Translate description to Ukrainian"}
          title={translation ? "Translate again" : "Translate to Ukrainian"}
        >
          {isPending ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <LanguagesIcon />
          )}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div
          className="prose prose-slate max-w-none text-sm leading-7"
          dangerouslySetInnerHTML={{ __html: descriptionHtml }}
        />

        {translation ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-4">
            <div className="mb-2 text-sm font-medium text-slate-900">
              AI translation to Ukrainian
            </div>
            <p className="mb-3 text-sm text-slate-600">{translation.summary}</p>
            <div className="text-sm leading-7 whitespace-pre-wrap text-slate-800">
              {translation.translatedDescription}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
