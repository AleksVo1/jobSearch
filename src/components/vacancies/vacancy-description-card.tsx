"use client";

import * as React from "react";
import { LanguagesIcon, LoaderCircleIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { formatVacancyDescription } from "@/lib/vacancy-description";
import type { VacancyTranslationResult } from "@/features/ai/vacancy-translation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function VacancyDescriptionCard({
  vacancyId,
  description,
}: {
  vacancyId: string;
  description: string;
}) {
  const { t } = useLanguage();
  const blocks = React.useMemo(() => formatVacancyDescription(description), [description]);
  const [isPending, setIsPending] = React.useState(false);
  const [translation, setTranslation] = React.useState<VacancyTranslationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleTranslate = async () => {
    setError(null);
    setIsPending(true);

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
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Опис вакансії</CardTitle>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void handleTranslate();
          }}
          disabled={isPending}
          aria-label={translation ? "Перекласти опис ще раз" : "Перекласти опис українською"}
        >
          {isPending ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <LanguagesIcon data-icon="inline-start" />
          )}
          {isPending ? "Перекладаю…" : translation ? "Перекласти ще раз" : "Перекласти"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-card-foreground">
            {error}
          </div>
        ) : null}

        <div className="space-y-2 text-sm leading-relaxed wrap-anywhere">
          {blocks.length === 0 ? <p>{t("No description provided.")}</p> : null}
          {blocks.map((block, index) => {
            if (block.kind === "list") {
              return (
                <ul key={index} className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
                  {block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                </ul>
              );
            }
            if (block.kind === "heading") {
              return <h3 key={index} className="pt-1 text-base font-semibold">{block.text}</h3>;
            }
            return <p key={index}>{block.text}</p>;
          })}
        </div>

        {translation ? (
          <div className="rounded-xl border border-border bg-info px-4 py-4 text-info-foreground">
            <div className="mb-2 text-sm font-medium">
              AI translation to Ukrainian
            </div>
            <p className="mb-3 text-sm">{translation.summary}</p>
            <div className="text-sm leading-7 whitespace-pre-wrap">
              {translation.translatedDescription}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
