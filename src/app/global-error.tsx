"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AlertTriangleIcon, HomeIcon, RotateCcwIcon } from "lucide-react";

const noopSubscribe = () => () => {};

function getLanguageSnapshot() {
  try {
    return window.localStorage.getItem("job-search-language") === "en" ? "en" : "uk";
  } catch {
    return "uk";
  }
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const language = useSyncExternalStore(
    noopSubscribe,
    getLanguageSnapshot,
    () => "uk",
  );
  const uk = language === "uk";

  useEffect(() => {
    console.error("Global root error:", error);
  }, [error]);

  return (
    <html lang={language}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 py-10">
          <div className="w-full space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="inline-flex size-11 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-300">
              <AlertTriangleIcon className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold">
                {uk ? "Тимчасова помилка застосунку" : "Temporary application error"}
              </h1>
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">
                {uk
                  ? "Не вдалося відобразити сторінку. Ваші дані збережені — спробуйте повторити дію або перейти до вакансій."
                  : "Could not render this view. Your saved data is intact — try retrying or opening the vacancies feed."}
              </p>
            </div>
            {error?.digest ? (
              <p className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                {uk ? "Код діагностики:" : "Diagnostic code:"} {error.digest}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => reset()}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
              >
                <RotateCcwIcon className="size-4" />
                {uk ? "Спробувати ще раз" : "Try again"}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {uk ? "Оновити сторінку" : "Reload page"}
              </button>
              <button
                type="button"
                onClick={() => window.location.assign("/vacancies")}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <HomeIcon className="size-4" />
                {uk ? "До вакансій" : "Browse Vacancies"}
              </button>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
