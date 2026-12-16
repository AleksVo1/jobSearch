"use client";

import { useEffect, useState } from "react";
import { InfoIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationMilestoneStage, ApplicationPipelineDiagnostics as Diagnostics } from "@/features/applications/pipeline";

type LoadState =
  | { status: "loading" | "unavailable" }
  | { status: "ready"; data: Diagnostics };

const stageLabels: Record<ApplicationMilestoneStage, [uk: string, en: string]> = {
  screening: ["Скринінг", "Screening"],
  technical: ["Проведена технічна співбесіда", "Completed technical interview"],
  test_task: ["Тестове завдання", "Test task"],
  offer: ["Офер", "Offer"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isDiagnostics(value: unknown): value is Diagnostics {
  if (!isRecord(value)) return false;
  const { observed, transitions, matured, advice, statusSignals } = value;
  const transitionIds = ["applied_screening", "screening_technical", "technical_offer"];
  // Legacy responses can carry status-derived conversion. Require the new split contract before labeling numbers as confirmed.
  return isRecord(statusSignals) && ["screenInProgress", "interviewInvitations", "testTaskStatus", "offerStatus"].every(key => isCount(statusSignals[key]))
    && isRecord(observed) && Object.keys(stageLabels).every(stage => isCount(observed[stage]))
    && isRecord(matured) && isCount(matured.applications) && isCount(matured.screenings)
    && (advice === "low_screening" || advice === "more_history" || advice === "review_transitions")
    && Array.isArray(transitions) && transitions.length === transitionIds.length
    && transitions.every((item, index) => isRecord(item) && item.id === transitionIds[index]
      && isCount(item.fromCount) && isCount(item.toCount)
      && (item.fromCount === 0 ? item.rate === null : typeof item.rate === "number" && item.rate >= 0 && item.rate <= 100));
}

export function ApplicationPipelineDiagnostics({
  initialDiagnostics = null,
}: {
  initialDiagnostics?: Diagnostics | null;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "en" ? en : uk);
  const [remote, setRemote] = useState<LoadState>({ status: "loading" });
  const [revision, setRevision] = useState(0);
  const validatedInitial = isDiagnostics(initialDiagnostics) ? initialDiagnostics : null;
  const serverReady = validatedInitial !== null && revision === 0;
  const state: LoadState = serverReady ? { status: "ready", data: validatedInitial } : remote;
  const percent = new Intl.NumberFormat(language === "uk" ? "uk-UA" : "en-US", {
    style: "percent", maximumFractionDigits: 2,
  });

  useEffect(() => {
    if (serverReady) return;
    const controller = new AbortController();
    fetch("/api/applications/diagnostics", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Application diagnostics unavailable");
        const payload: { diagnostics?: unknown } | null = await response.json();
        if (!isDiagnostics(payload?.diagnostics)) throw new Error("Application diagnostics unavailable");
        if (!controller.signal.aborted) setRemote({ status: "ready", data: payload.diagnostics });
      })
      .catch(() => {
        if (!controller.signal.aborted) setRemote({ status: "unavailable" });
      });
    return () => controller.abort();
  }, [serverReady, revision]);

  return (
    <Card size="sm" data-native-i18n data-testid="pipeline-diagnostics" className="min-w-0">
      <CardHeader>
        <CardTitle>{t("Діагностика воронки", "Pipeline diagnostics")}</CardTitle>
        <CardDescription>
          {t("Підтверджені події, незалежно від фільтрів таблиці.", "Confirmed events, regardless of table filters.")}
        </CardDescription>
      </CardHeader>

      <CardContent className="grid min-w-0 gap-4">
        <details className="min-w-0 rounded-lg border border-border bg-muted text-xs">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-2.5 py-1.5 font-medium [&::-webkit-details-marker]:hidden">
            <InfoIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            {t("Як рахуємо конверсію", "How conversion is calculated")}
          </summary>
          <p className="px-2.5 pb-2.5 leading-5 text-muted-foreground">
            {t(
              "Конверсію рахуємо лише за підтвердженими подіями у правильному порядку. Поточний статус або запрошення не доводять, що етап відбувся. Записи без зафіксованої подачі можуть мати підтверджені етапи, але не входять у конверсію.",
              "Conversions count only confirmed events in the right order. A current status or an invitation does not mean the stage was completed. Applications without a recorded submission may have confirmed stages, but do not count toward conversion.",
            )}
          </p>
        </details>

        {state.status === "loading" && (
          <p role="status" className="text-sm text-muted-foreground">{t("Завантажуємо історію…", "Loading application history…")}</p>
        )}
        {state.status === "unavailable" && (
          <div className="grid min-w-0 gap-2 rounded-xl bg-warning p-3 text-sm text-warning-foreground">
            <p role="alert">{t("Історія відгуків недоступна. Конверсію не показано.", "Application history is unavailable. Conversion metrics are not shown.")}</p>
            <Button variant="outline" size="sm" className="w-fit" onClick={() => {
              setRemote({ status: "loading" });
              setRevision(value => value + 1);
            }}>
              {t("Повторити", "Retry")}
            </Button>
          </div>
        )}
        {state.status === "ready" && (
          <>
            <div className="min-w-0">
              <h3 className="text-sm font-medium">{t("Підтверджені етапи", "Confirmed stages")}</h3>
              <p className="mt-1 text-xs leading-4 text-muted-foreground">
                {t("Кількість відгуків із підтвердженою подією на кожному етапі.", "Applications with a confirmed event at each stage.")}
              </p>
              <dl className="mt-2 grid gap-1.5 text-xs">
                {(Object.keys(stageLabels) as ApplicationMilestoneStage[]).map(stage => (
                  <div key={stage} data-confirmed-stage={stage} className="flex min-w-0 justify-between gap-2 rounded-md bg-muted px-2 py-1.5">
                    <dt>{t(...stageLabels[stage])}</dt>
                    <dd className="shrink-0 font-semibold tabular-nums">{state.data.observed[stage]}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="grid min-w-0 gap-3">
              <h3 className="text-sm font-medium">{t("Конверсія між етапами", "Stage-to-stage conversion")}</h3>
              {state.data.transitions.map(item => (
                <div key={item.id} data-transition={item.id} className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
                    <p className="min-w-0 font-medium">
                      {item.id === "applied_screening"
                        ? t("Подача → скринінг", "Applied → screening")
                        : item.id === "screening_technical"
                          ? t("Скринінг → технічна співбесіда", "Screening → technical interview")
                          : t("Технічна співбесіда → офер", "Technical interview → offer")}
                    </p>
                    <p className="shrink-0 tabular-nums text-muted-foreground">
                      {item.toCount} / {item.fromCount}
                      {" · "}
                      {item.rate === null
                        ? <abbr className="no-underline" title={t("Недостатньо даних для конверсії", "No starting applications for this transition")}>—</abbr>
                        : percent.format(item.rate / 100)}
                    </p>
                  </div>
                  {item.rate !== null && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, item.rate))}%` }} />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="rounded-lg bg-info px-3 py-2 text-xs leading-5 text-info-foreground">
              {state.data.advice === "low_screening"
                ? t(
                  `Серед відгуків, поданих щонайменше 7 днів тому: ${state.data.matured.screenings} підтверджених скринінгів із ${state.data.matured.applications} відгуків. Перевірте, чи внесені проведені розмови, і перегляньте резюме та перше повідомлення.`,
                  `For applications at least 7 days old: ${state.data.matured.screenings} confirmed screenings out of ${state.data.matured.applications} applications. Check that completed calls are recorded, then review your resume and first message.`,
                )
                : state.data.advice === "more_history"
                  ? t("Історії замало для стійкого висновку. Фіксуйте завершені етапи у картці відгуку.", "There is not enough history for a reliable conclusion. Record completed stages in each application.")
                  : t("Порівнюйте підтверджені переходи з попередніми відгуками, щоб зрозуміти, що перевірити далі.", "Compare confirmed transitions with your earlier applications to see what to review next.")}
            </p>
            {(state.data.totals.legacyExcluded > 0 || state.data.totals.withdrawnExcluded > 0) && (
              <p className="text-[0.72rem] leading-4 text-muted-foreground">
                {t(
                  `У конверсії: ${state.data.totals.eligible} з ${state.data.totals.applications} відгуків` +
                    (state.data.totals.legacyExcluded > 0 ? ` · старих без дати подачі виключено: ${state.data.totals.legacyExcluded}` : "") +
                    (state.data.totals.withdrawnExcluded > 0 ? ` · відкликаних: ${state.data.totals.withdrawnExcluded}` : ""),
                  `In conversion: ${state.data.totals.eligible} of ${state.data.totals.applications} applications` +
                    (state.data.totals.legacyExcluded > 0 ? ` · legacy excluded: ${state.data.totals.legacyExcluded}` : "") +
                    (state.data.totals.withdrawnExcluded > 0 ? ` · withdrawn: ${state.data.totals.withdrawnExcluded}` : ""),
                )}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
