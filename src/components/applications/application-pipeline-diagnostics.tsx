"use client";
import { useEffect, useState } from "react";
import { InfoIcon } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationPipelineDiagnostics as Diagnostics } from "@/features/applications/pipeline";

export function ApplicationPipelineDiagnostics({
  initialDiagnostics = null,
}: {
  initialDiagnostics?: Diagnostics | null;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "en" ? en : uk);
  const [data, setData] = useState<Diagnostics | null>(initialDiagnostics);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setData(initialDiagnostics);
    if (initialDiagnostics) {
      setError(null);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [initialDiagnostics]);

  useEffect(() => {
    if (initialDiagnostics && revision === 0) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null);
    fetch(`/api/applications/diagnostics?language=${language}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw Error(payload.error || "Unavailable");
        if (!cancelled) {
          setData(payload.diagnostics);
          setError(null);
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Unavailable");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialDiagnostics, language, revision]);

  return <Card size="sm" data-native-i18n data-testid="pipeline-diagnostics"><CardHeader className="flex flex-row items-center justify-between gap-3"><CardTitle className="text-sm">{t("Діагностика воронки", "Pipeline diagnostics")}</CardTitle><details className="relative"><summary aria-label={t("Як розраховується діагностика", "How diagnostics are calculated")} className="flex size-7 cursor-pointer list-none items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 [&::-webkit-details-marker]:hidden"><InfoIcon className="size-4" /></summary><div className="absolute right-0 z-20 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600 shadow-lg">{t("Усі ваші відгуки, незалежно від фільтрів таблиці. Етапи рахуємо за статусами та зафіксованими подіями. Запланована співбесіда зараховується як запрошення на технічний етап, але не як проведена розмова.", "All applications are included regardless of table filters. Stages use application statuses and recorded events. A scheduled interview counts as reaching the technical stage, but not as a completed conversation.")}</div></details></CardHeader><CardContent className="space-y-2">
    {!data && !error && <p role="status" className="text-sm">{t("Завантаження історії…", "Loading history…")}</p>}
    {error && <div role="alert" className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><p>{error}</p><Button variant="outline" size="sm" onClick={() => setRevision(value => value + 1)}>{t("Повторити", "Retry")}</Button></div>}
    {data && <><div className="grid min-w-0 gap-3">{data.transitions.map(item => <div key={item.id} className="min-w-0 space-y-1.5"><div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs"><p className="min-w-0 font-medium">{item.id === "applied_screening" ? t("Подача → скринінг", "Applied → screening") : item.id === "screening_technical" ? t("Скринінг → технічна", "Screening → technical") : t("Технічна → офер", "Technical → offer")}{item.rate === null ? "" : ` · ${item.rate}%`}</p><p className="shrink-0 text-slate-600">{item.toCount} / {item.fromCount}</p></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true"><div className="h-full rounded-full bg-slate-900" style={{ width: `${Math.max(0, Math.min(100, item.rate ?? 0))}%` }} /></div></div>)}</div>
      <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-950">{data.advice === "low_screening" ? t(`За останні 7+ днів: ${data.matured.screenings} скринінгів із ${data.matured.applications} відгуків. Перевірте повноту етапів, релевантність резюме та перше повідомлення.`, `For applications at least 7 days old: ${data.matured.screenings} screenings from ${data.matured.applications}. Check stage completion, resume relevance, and the opening message.`) : data.advice === "more_history" ? t("Історії замало для стійкого висновку. Фіксуйте завершені розмови у картці відгуку.", "There is not enough history for a stable conclusion. Record completed conversations in each application.") : t("Порівнюйте переходи з власними попередніми відгуками; повторювані відмови підкажуть, що перевірити далі.", "Compare transitions with your earlier applications; repeated rejections indicate what to review next.")}</div>
    </>}
  </CardContent></Card>;
}
