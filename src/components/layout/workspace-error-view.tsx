"use client";

import Link from "next/link";
import { AlertTriangleIcon, HomeIcon, RotateCcwIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function WorkspaceErrorView({
  error,
  reset,
  titleUk = "Не вдалося завантажити сторінку",
  titleEn = "Couldn’t load this page",
  descriptionUk = "Виникла тимчасова помилка сервера або з’єднання. Спробуйте повторити запит або поверніться до безпечного розділу.",
  descriptionEn = "A temporary server or connection issue occurred. Try reloading this view or returning to a safe page.",
  secondaryHref = "/vacancies",
  secondaryLabelUk = "До вакансій",
  secondaryLabelEn = "Browse Vacancies",
  extraHref,
  extraLabelUk,
  extraLabelEn,
}: {
  error?: Error & { digest?: string };
  reset?: () => void;
  titleUk?: string;
  titleEn?: string;
  descriptionUk?: string;
  descriptionEn?: string;
  secondaryHref?: string;
  secondaryLabelUk?: string;
  secondaryLabelEn?: string;
  extraHref?: string;
  extraLabelUk?: string;
  extraLabelEn?: string;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const t = (ukText: string, enText: string) => (uk ? ukText : enText);

  return (
    <div data-native-i18n className="flex min-h-[50vh] items-center justify-center py-8">
      <Card className="w-full max-w-xl border-border bg-card text-card-foreground shadow-sm">
        <CardHeader className="space-y-3">
          <div className="inline-flex size-11 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300">
            <AlertTriangleIcon className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-xl">{t(titleUk, titleEn)}</CardTitle>
            <CardDescription className="text-sm leading-6 text-muted-foreground">
              {t(descriptionUk, descriptionEn)}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {error?.digest ? (
            <p className="rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
              {t("Код діагностики:", "Diagnostic code:")} {error.digest}
            </p>
          ) : null}
          <p className="text-xs leading-5 text-muted-foreground">
            {t(
              "Ваші збережені вакансії, резюме та історія відгуків у безпеці.",
              "Your saved vacancies, resumes, and application history are safe.",
            )}
          </p>
        </CardContent>

        <CardFooter className="flex flex-wrap gap-2">
          {reset ? (
            <Button type="button" size="sm" onClick={() => reset()}>
              <RotateCcwIcon data-icon="inline-start" />
              {t("Спробувати ще раз", "Try again")}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
          >
            {t("Оновити сторінку", "Reload page")}
          </Button>
          {extraHref && extraLabelUk && extraLabelEn ? (
            <Link href={extraHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {t(extraLabelUk, extraLabelEn)}
            </Link>
          ) : null}
          <Link href={secondaryHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <HomeIcon data-icon="inline-start" />
            {t(secondaryLabelUk, secondaryLabelEn)}
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
