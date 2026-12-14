"use client";

import * as React from "react";
import { useTransition } from "react";
import {
  ClipboardCheckIcon,
  CopyIcon,
  FilePenLineIcon,
  LanguagesIcon,
  LoaderCircleIcon,
} from "lucide-react";

import type { CoverLetterResult } from "@/features/ai/cover-letter";
import type { CoverLetterTranslationResult } from "@/features/ai/cover-letter-translation";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import { VacancyAnalysisDialog, VacancyAnalysisError } from "@/components/vacancies/vacancy-analysis-dialog";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CoverLetterPayload {
  coverLetterId: string | null;
  result: CoverLetterResult;
}

type Translation = { original: CoverLetterPayload; result: CoverLetterTranslationResult };
type CoverLetterError =
  | { kind: "generate" }
  | { kind: "translate" | "copy" | "copy-record"; original: CoverLetterPayload };

function buildVariationHint() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}`;
}

export function CoverLetterBlock({
  vacancyId,
  initialLetter,
}: {
  vacancyId: string;
  initialLetter: CoverLetterPayload | null;
}) {
  const { language } = useLanguage();
  const copy = (en: string, uk: string) => language === "uk" ? uk : en;
  const [isPending, startTransition] = useTransition();
  const [letter, setLetter] = React.useState(initialLetter);
  const [translationEntry, setTranslationEntry] = React.useState<Translation | null>(null);
  const [translatingOriginal, setTranslatingOriginal] = React.useState<CoverLetterPayload | null>(null);
  const [error, setError] = React.useState<CoverLetterError | null>(null);
  const [copiedOriginal, setCopiedOriginal] = React.useState<CoverLetterPayload | null>(null);
  const [copyingOriginal, setCopyingOriginal] = React.useState<CoverLetterPayload | null>(null);
  // Regeneration may reuse the same database ID. A new payload is a new displayed revision.
  const currentOriginal = React.useRef(initialLetter);
  const latestTranslationRequest = React.useRef(0);
  const latestCopyRequest = React.useRef(0);

  const translation = translationEntry && translationEntry.original === letter ? translationEntry.result : null;
  const isTranslating = translatingOriginal !== null && translatingOriginal === letter;
  const copied = copiedOriginal !== null && copiedOriginal === letter;
  const isCopying = copyingOriginal !== null && copyingOriginal === letter;
  const visibleError = error && (error.kind === "generate" || error.original === letter) ? error.kind : null;

  const handleGenerate = () => {
    startTransition(async () => {
      setError(null);

      try {
        const response = await fetch("/api/ai/cover-letter", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            vacancyId,
            force: Boolean(letter),
            variationHint: letter ? buildVariationHint() : undefined,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { result?: CoverLetterResult; coverLetterId?: string | null }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error("Cover letter request failed.");
        }

        const nextOriginal = {
          coverLetterId: payload.coverLetterId ?? null,
          result: payload.result,
        };
        currentOriginal.current = nextOriginal;
        setLetter(nextOriginal);
        setTranslationEntry(null);
        setTranslatingOriginal(null);
        setCopiedOriginal(null);
        setCopyingOriginal(null);
      } catch {
        setError({ kind: "generate" });
      }
    });
  };

  const handleTranslate = async () => {
    const original = letter;
    if (!original || original !== currentOriginal.current) return;

    const requestId = ++latestTranslationRequest.current;
    const isCurrent = () => currentOriginal.current === original && latestTranslationRequest.current === requestId;
    setError(null);
    setTranslatingOriginal(original);

    try {
      const response = await fetch("/api/ai/cover-letter-translation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subject: original.result.subject, content: original.result.content }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { result?: CoverLetterTranslationResult }
        | null;
      if (!response.ok || !payload?.result) throw new Error("Cover letter translation failed.");
      if (isCurrent()) setTranslationEntry({ original, result: payload.result });
    } catch {
      if (isCurrent()) setError({ kind: "translate", original });
    } finally {
      if (isCurrent()) setTranslatingOriginal(null);
    }
  };

  const handleCopy = async () => {
    const original = letter;
    if (!original || original !== currentOriginal.current) return;

    const requestId = ++latestCopyRequest.current;
    const isCurrent = () => currentOriginal.current === original && latestCopyRequest.current === requestId;
    setError(null);
    setCopiedOriginal(null);
    setCopyingOriginal(original);

    try {
      try {
        await navigator.clipboard.writeText(original.result.content);
      } catch {
        if (isCurrent()) setError({ kind: "copy", original });
        return;
      }

      // The write may finish after another original appears. Do not start a new record for that stale attempt.
      if (!isCurrent()) return;
      setCopiedOriginal(original);

      if (original.coverLetterId) {
        try {
          const response = await fetch("/api/ai/cover-letter/copy", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ coverLetterId: original.coverLetterId }),
          });
          if (!response.ok && isCurrent()) setError({ kind: "copy-record", original });
        } catch {
          if (isCurrent()) setError({ kind: "copy-record", original });
        }
      }
    } finally {
      if (isCurrent()) setCopyingOriginal(null);
    }
  };

  const errorText = {
    generate: copy("Could not create the cover letter. Try again.", "Не вдалося створити супровідний лист. Спробуйте ще раз."),
    translate: copy("Could not translate the cover letter. Try again.", "Не вдалося перекласти лист. Спробуйте ще раз."),
    copy: copy("Could not copy the original. You can select and copy the text yourself.", "Не вдалося скопіювати оригінал. Ви можете виділити й скопіювати текст вручну."),
    "copy-record": copy("Original copied, but the app could not record it.", "Оригінал скопійовано, але не вдалося зафіксувати цю дію."),
  };

  return (
    <Dialog.Root>
      <div data-native-i18n className="grid min-w-0 gap-2 rounded-xl border border-border bg-card p-3">
        <Dialog.Trigger render={<Button variant="outline" className="min-h-11 w-full justify-between whitespace-normal text-left" />}>
          {letter ? copy("Open cover letter", "Відкрити супровідний лист") : copy("Create cover letter", "Створити супровідний лист")}
          <span aria-hidden="true">↗</span>
        </Dialog.Trigger>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
          <span className="min-w-0 text-muted-foreground">{copy("For this vacancy and your active resume", "Для цієї вакансії й активного резюме")}</span>
          {letter ? <span className="rounded-full bg-success px-2 py-0.5 font-medium text-success-foreground">{copy("Generated", "Згенеровано")}</span> : (
            <span className="text-muted-foreground">{copy("Not generated", "Ще не створено")}</span>
          )}
        </div>
      </div>
      <VacancyAnalysisDialog
        title={copy("Cover letter", "Супровідний лист")}
        description={copy("Create an English cover letter for this vacancy based on your active resume.", "Створіть англомовний супровідний лист до цієї вакансії на основі активного резюме.")}
        closeLabel={copy("Close cover letter", "Закрити супровідний лист")}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button onClick={handleGenerate} disabled={isPending} aria-busy={isPending}>
            {isPending ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : (
              <FilePenLineIcon data-icon="inline-start" />
            )}
            {isPending ? copy("Generating…", "Створюю…") : letter ? copy("Regenerate", "Створити заново") : copy("Generate", "Створити")}
          </Button>
          <Button variant="outline" onClick={handleCopy} disabled={!letter || isCopying} aria-busy={isCopying}>
            {isCopying ? (
              <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
            ) : copied ? (
              <ClipboardCheckIcon data-icon="inline-start" />
            ) : (
              <CopyIcon data-icon="inline-start" />
            )}
            {copied ? copy("Original copied", "Оригінал скопійовано") : copy("Copy original", "Копіювати оригінал")}
          </Button>
        </div>
        {visibleError && <VacancyAnalysisError>{errorText[visibleError]}</VacancyAnalysisError>}

        {letter ? (
          <>
            <Card size="sm">
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>{copy("Letter", "Лист")}</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={handleTranslate}
                  disabled={isTranslating}
                  aria-label={translation ? copy("Translate cover letter again", "Перекласти лист заново") : copy("Translate cover letter to Ukrainian", "Перекласти лист українською")}
                  title={translation ? copy("Translate again", "Перекласти заново") : copy("Translate to Ukrainian", "Перекласти українською")}
                  aria-busy={isTranslating}
                >
                  {isTranslating ? (
                    <LoaderCircleIcon className="animate-spin" />
                  ) : (
                    <LanguagesIcon />
                  )}
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm font-medium [overflow-wrap:anywhere]">{letter.result.subject}</p>
                <div className="rounded-lg border border-border bg-muted px-4 py-4 text-sm leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {letter.result.content}
                </div>

                {translation ? (
                  <div className="rounded-xl border border-border bg-info px-4 py-4 text-info-foreground [overflow-wrap:anywhere]">
                    <div className="mb-2 text-sm font-medium">
                      {copy("AI translation to Ukrainian", "ШІ-переклад українською")}
                    </div>
                    <p className="mb-3 text-sm">{translation.summary}</p>
                    <div className="mb-3 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-card-foreground">
                      {translation.translatedSubject}
                    </div>
                    <div className="text-sm leading-7 whitespace-pre-wrap">
                      {translation.translatedContent}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-muted px-4 py-5 text-sm text-muted-foreground">
            {copy("Draft a short reply based on your resume and the vacancy requirements.", "Підготуйте короткий відгук з урахуванням свого резюме й вимог вакансії.")}
          </div>
        )}
      </VacancyAnalysisDialog>
    </Dialog.Root>
  );
}
