import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleXIcon,
} from "lucide-react";

import type { AtsAnalysis, AtsCategoryId, AtsCheckStatus } from "@/features/ats/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CATEGORY_DESCRIPTIONS: Record<AtsCategoryId, string> = {
  parseability: "Читабельність файлу, якість витягування та порядок читання.",
  contact: "Ідентифікація кандидата та контактні дані.",
  structure: "Стандартні секції, заголовки, дати та хронологія.",
  content: "Обсяг, ясність, стиль і деталізація досвіду.",
  impact: "Дієслова дії, докази та вимірювані досягнення.",
  optimization: "Фокус на ролі та релевантні ключові слова в контексті.",
};

function statusLabel(status: AtsCheckStatus) {
  if (status === "pass") return "Пройдено";
  return status === "warning" ? "Перевірити" : "Виправити";
}

function statusTone(status: AtsCheckStatus) {
  if (status === "pass") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "warning") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-rose-50 text-rose-800";
}

function StatusIcon({ status }: { status: AtsCheckStatus }) {
  if (status === "pass") return <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />;
  if (status === "warning") return <AlertTriangleIcon className="size-4 shrink-0 text-amber-600" />;
  return <CircleXIcon className="size-4 shrink-0 text-rose-600" />;
}

export function AtsAnalysisReport({ analysis }: { analysis: AtsAnalysis }) {
  const passedChecks = analysis.checks.filter((check) => check.status === "pass").length;
  const issues = analysis.checks.filter((check) => check.status !== "pass");
  const needsAttention = issues.length;

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">Це орієнтовна оцінка за правилами сервісу, а не результат Greenhouse, Lever чи іншої ATS. Наявність цифр не доводить досягнення; додавайте лише підтверджені дані. Кількість сторінок оцінена за кількістю слів.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Пройдено перевірок", `${passedChecks}/${analysis.checks.length}`],
          ["Потребують уваги", needsAttention],
          ["Слів", analysis.metrics.wordCount],
          ["Орієнтовно сторінок", analysis.metrics.estimatedPages],
          ["Пункти з метриками", `${analysis.metrics.quantifiedBulletCount}/${analysis.metrics.bulletCount}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white/85 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {analysis.categories.map((category) => (
          <Card key={category.id} size="sm" className="bg-white/85 ring-slate-200">
            <CardHeader className="gap-2">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">{category.label}</CardTitle>
                <span className="text-xl font-semibold text-slate-950">{category.score}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={`${category.label} score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={category.score}>
                <div className="h-full rounded-full bg-sky-600" style={{ width: `${category.score}%` }} />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>{CATEGORY_DESCRIPTIONS[category.id]}</p>
              <p>{category.passedChecks} of {category.totalChecks} checks passed</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {issues.length > 0 ? (
        <Card size="sm" className="border-amber-200 bg-amber-50/70 ring-amber-100">
          <CardHeader className="gap-1">
            <CardTitle className="text-base">Потребують уваги {issues.length} пунктів</CardTitle>
            <p className="text-sm text-slate-700">{issues.map((check) => check.label).join(", ")}</p>
          </CardHeader>
        </Card>
      ) : (
        <Card size="sm" className="border-emerald-200 bg-emerald-50/70 ring-emerald-100">
          <CardHeader><CardTitle className="text-base">Усі ATS-перевірки пройдено</CardTitle></CardHeader>
        </Card>
      )}

      <Card size="sm" className="bg-white/90 ring-slate-200">
        <CardHeader><CardTitle>Детальні ATS-перевірки</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {analysis.categories.map((category) => {
            const checks = analysis.checks.filter((check) => check.category === category.id);
            return (
              <details key={category.id} className="group rounded-xl border border-slate-200 bg-slate-50/70" open={checks.some((check) => check.status === "fail")}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block font-medium text-slate-950">{category.label}</span>
                    <span className="text-xs text-slate-500">{category.passedChecks}/{category.totalChecks} пройдено</span>
                  </span>
                  <ChevronDownIcon className="size-4 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>

                <div className="grid gap-2 border-t border-slate-200 p-3 md:grid-cols-2 xl:grid-cols-3">
                  {checks.map((check) => (
                    <div key={check.id} className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIcon status={check.status} />
                        <p className="font-medium text-slate-950">{check.label}</p>
                        <Badge variant="outline" className={statusTone(check.status)}>{statusLabel(check.status)}</Badge>
                      </div>
                      <p className="mt-2 text-slate-600">{check.message}</p>
                      {check.recommendation ? (
                        <p className="mt-2 text-slate-800"><span className="font-medium">How to improve:</span> {check.recommendation}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
