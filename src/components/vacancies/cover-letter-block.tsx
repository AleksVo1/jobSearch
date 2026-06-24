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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CoverLetterPayload {
  coverLetterId: string | null;
  result: CoverLetterResult;
}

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
  const [isPending, startTransition] = useTransition();
  const [isCopying, startCopyTransition] = useTransition();
  const [isTranslating, startTranslationTransition] = useTransition();
  const [letter, setLetter] = React.useState(initialLetter);
  const [translation, setTranslation] = React.useState<CoverLetterTranslationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const handleGenerate = () => {
    startTransition(async () => {
      setError(null);
      setCopied(false);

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
          | { error?: string; result?: CoverLetterResult; coverLetterId?: string | null }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error(payload?.error ?? "Cover letter request failed.");
        }

        setLetter({
          coverLetterId: payload.coverLetterId ?? null,
          result: payload.result,
        });
        setTranslation(null);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Cover letter request failed."
        );
      }
    });
  };

  const handleTranslate = () => {
    if (!letter) {
      return;
    }

    startTranslationTransition(async () => {
      setError(null);

      try {
        const response = await fetch("/api/ai/cover-letter-translation", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            subject: letter.result.subject,
            content: letter.result.content,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { error?: string; result?: CoverLetterTranslationResult }
          | null;

        if (!response.ok || !payload?.result) {
          throw new Error(payload?.error ?? "Cover letter translation failed.");
        }

        setTranslation(payload.result);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Cover letter translation failed."
        );
      }
    });
  };

  const handleCopy = () => {
    if (!letter) {
      return;
    }

    startCopyTransition(async () => {
      setError(null);

      try {
        await navigator.clipboard.writeText(letter.result.content);
        setCopied(true);

        if (letter.coverLetterId) {
          await fetch("/api/ai/cover-letter/copy", {
            method: "POST",
            headers: {
              "content-type": "application/json",
            },
            body: JSON.stringify({ coverLetterId: letter.coverLetterId }),
          });
        }
      } catch (copyError) {
        setError(
          copyError instanceof Error
            ? copyError.message
            : "Could not copy cover letter."
        );
      }
    });
  };

  return (
    <Card className="border-none bg-[radial-gradient(circle_at_top_left,#fff7ed_0%,#fffbeb_38%,#fef3c7_100%)] ring-1 ring-amber-200/80">
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl">Generate cover letter</CardTitle>
            <CardDescription>
              Create a short English cover letter using the active resume and this vacancy.
            </CardDescription>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleGenerate} disabled={isPending}>
              {isPending ? (
                <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
              ) : (
                <FilePenLineIcon data-icon="inline-start" />
              )}
              {letter ? "Regenerate" : "Generate"}
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={handleTranslate}
              disabled={!letter || isTranslating}
              aria-label={translation ? "Translate cover letter again" : "Translate cover letter to Ukrainian"}
              title={translation ? "Translate again" : "Translate to Ukrainian"}
            >
              {isTranslating ? (
                <LoaderCircleIcon className="animate-spin" />
              ) : (
                <LanguagesIcon />
              )}
            </Button>
            <Button variant="outline" onClick={handleCopy} disabled={!letter || isCopying}>
              {isCopying ? (
                <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
              ) : copied ? (
                <ClipboardCheckIcon data-icon="inline-start" />
              ) : (
                <CopyIcon data-icon="inline-start" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid gap-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {letter ? (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>Subject</CardTitle>
                </CardHeader>
                <CardContent className="text-sm font-medium">
                  {letter.result.subject}
                </CardContent>
              </Card>

              <Card size="sm">
                <CardHeader>
                  <CardTitle>Focus points</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {letter.result.keyPoints.map((item) => (
                    <p key={item}>• {item}</p>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card size="sm">
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {letter.result.summary}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>Letter</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={handleTranslate}
                  disabled={isTranslating}
                  aria-label={translation ? "Translate cover letter again" : "Translate cover letter to Ukrainian"}
                  title={translation ? "Translate again" : "Translate to Ukrainian"}
                >
                  {isTranslating ? (
                    <LoaderCircleIcon className="animate-spin" />
                  ) : (
                    <LanguagesIcon />
                  )}
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border bg-white px-4 py-4 text-sm leading-7 whitespace-pre-wrap">
                  {letter.result.content}
                </div>

                {translation ? (
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-4">
                    <div className="mb-2 text-sm font-medium text-slate-900">
                      AI translation to Ukrainian
                    </div>
                    <p className="mb-3 text-sm text-slate-600">{translation.summary}</p>
                    <div className="mb-3 rounded-lg border border-sky-200/80 bg-white/80 px-3 py-2 text-sm font-medium text-slate-900">
                      {translation.translatedSubject}
                    </div>
                    <div className="text-sm leading-7 whitespace-pre-wrap text-slate-800">
                      {translation.translatedContent}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="rounded-lg border border-dashed border-amber-200 bg-white/70 px-4 py-5 text-sm text-muted-foreground">
            Generate a short draft to get a subject line, focus points, and a ready-to-copy cover letter.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
