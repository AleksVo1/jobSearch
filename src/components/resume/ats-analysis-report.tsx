"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleXIcon,
} from "lucide-react";

import type { AtsCategoryId, AtsCheckResult, AtsCheckStatus } from "@/features/ats/types";
import { Badge } from "@/components/ui/badge";

const CATEGORY_DESCRIPTIONS: Record<AtsCategoryId, string> = {
  parseability: "Читабельність файлу, якість витягування та порядок читання.",
  contact: "Ідентифікація кандидата та контактні дані.",
  structure: "Стандартні секції, заголовки, дати та хронологія.",
  content: "Обсяг, ясність, стиль і деталізація досвіду.",
  impact: "Дієслова дії, докази та вимірювані досягнення.",
  optimization: "Фокус на ролі та релевантні ключові слова в контексті.",
};

type ReportTab = "categories" | "bullets" | "ats" | "strengths";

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

export function AtsAnalysisReport({ atsCheck, onShowExtractedText, showExtractedText, compact = false }: {
  atsCheck: AtsCheckResult;
  onShowExtractedText?: () => void;
  showExtractedText?: boolean;
  compact?: boolean;
}) {
  const [tab, setTab] = useState<ReportTab>("categories");
  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: "categories", label: `Категорії (${atsCheck.analysis.categories.length})` },
    ...(!compact ? [
      { id: "bullets" as const, label: "Построковий аналіз" },
      { id: "ats" as const, label: "Як бачить ATS" },
      { id: "strengths" as const, label: "Сильні сторони" },
    ] : []),
  ];
  const timeline = atsCheck.parsedDataPreview.profile?.timeline ?? [];
  const profile = atsCheck.parsedDataPreview.profile;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div role="tablist" aria-label="Розділи ATS-звіту" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2">
        {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:px-4 ${tab === item.id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-900"}`}>{item.label}</button>)}
      </div>

      <div className="p-3 sm:p-5">
        {tab === "categories" ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {atsCheck.analysis.categories.map((category) => {
            const checks = atsCheck.analysis.checks.filter((check) => check.category === category.id);
            const flagged = checks.some((check) => check.status !== "pass");
            return <details key={category.id} className="group rounded-xl border border-slate-200 bg-white open:border-slate-300">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-950">{category.label}</span><span className="mt-0.5 block text-xs text-slate-500">{category.score} · {category.passedChecks}/{category.totalChecks} пройдено{flagged ? ` · ${checks.filter((item) => item.status !== "pass").length} зауваження` : ""}</span></span>
                {flagged ? <AlertTriangleIcon className="size-5 shrink-0 text-amber-600" /> : <CheckCircle2Icon className="size-5 shrink-0 text-emerald-600" />}
                <ChevronDownIcon className="size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-2 border-t border-slate-100 p-3">
                <p className="text-xs leading-5 text-slate-600">{CATEGORY_DESCRIPTIONS[category.id]}</p>
                {checks.map((check) => <div key={check.id} className={`rounded-lg border px-3 py-2.5 text-sm ${statusTone(check.status)}`}><div className="flex items-start gap-2"><StatusIcon status={check.status} /><div><p className="font-medium">{check.label} · {statusLabel(check.status)}</p><p className="mt-1 text-slate-700">{check.message}</p>{check.recommendation && <p className="mt-1 text-slate-800"><span className="font-medium">Рекомендація:</span> {check.recommendation}</p>}</div></div></div>)}
              </div>
            </details>;
          })}
        </div> : null}

        {tab === "bullets" ? <div className="space-y-2">
          {atsCheck.parsedDataPreview.bulletInspection?.length ? atsCheck.parsedDataPreview.bulletInspection.map((bullet) => {
            const isStrong = bullet.hasActionVerb && bullet.hasMetric && bullet.contextKeywords.length > 0 && bullet.weakPhrases.length === 0 && !bullet.isDuplicate;
            const lengthLabel = bullet.wordCount < 12 ? "Закороткий пункт" : bullet.wordCount > 28 ? "Задовгий пункт" : "Оптимальна довжина";
            return <details key={bullet.index} className={`rounded-xl border p-3 ${isStrong ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/50"}`}>
              <summary className="cursor-pointer list-none text-sm font-medium text-slate-900 [&::-webkit-details-marker]:hidden">{bullet.index}. {bullet.text}</summary>
              <div className="mt-2 flex flex-wrap gap-2 text-xs"><Badge variant="outline" className={bullet.hasActionVerb ? "border-emerald-200 text-emerald-800" : "border-rose-200 text-rose-800"}>{bullet.hasActionVerb ? "Є дієслово дії" : "Немає дієслова"}</Badge><Badge variant="outline" className={bullet.hasMetric ? "border-emerald-200 text-emerald-800" : "border-amber-200 text-amber-800"}>{bullet.hasMetric ? "Є метрика" : "Немає метрики"}</Badge><Badge variant="outline">{lengthLabel} · {bullet.wordCount} слів</Badge>{bullet.contextKeywords.map((keyword) => <Badge key={keyword} variant="outline">{keyword}</Badge>)}{bullet.weakPhrases.map((phrase) => <Badge key={phrase} variant="outline" className="border-rose-200 text-rose-800">Слабка фраза: {phrase}</Badge>)}{bullet.isDuplicate && <Badge variant="outline" className="border-rose-200 text-rose-800">Дублікат</Badge>}</div>
            </details>;
          }) : <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">Пункти досвіду не розпізнано.</p>}
        </div> : null}

        {tab === "ats" ? <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Розпізнані контакти</h3>
            {[["Ім’я", profile?.name], ["Email", profile?.email], ["Телефон", profile?.phone], ["Локація", profile?.location]].map(([label, value]) => <p key={label} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm"><span className="text-slate-500">{label}</span><span className={value ? "text-right font-medium text-slate-900" : "text-right text-rose-700"}>{value || "Не розпізнано"}</span></p>)}
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm"><span className="text-slate-500">Посилання:</span> {profile?.links.length ? profile.links.join(", ") : "Не розпізнано"}</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Хронологія досвіду</h3>
            {timeline.length ? timeline.map((item, index) => <div key={`${item.period}-${index}`} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><p className="font-medium text-slate-900">{item.title || "Посаду не розпізнано"}</p><p className="text-slate-600">{item.company || "Компанію не розпізнано"} · {item.period}</p><p className="text-xs text-slate-500">Пунктів досвіду: {item.bulletCount}</p></div>) : <p className="text-sm text-slate-500">Періоди досвіду не розпізнано.</p>}
          </div>
          {atsCheck.extractedTextPreview && <div className="lg:col-span-2"><button type="button" onClick={onShowExtractedText} className="text-sm font-medium text-blue-700 hover:underline">{showExtractedText ? "Сховати plain-text тест" : "Показати plain-text тест"}</button>{showExtractedText && <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{atsCheck.extractedTextPreview}</pre>}</div>}
        </div> : null}

        {tab === "strengths" ? <div className="space-y-2">
          {atsCheck.goodPoints.length ? atsCheck.goodPoints.map((item) => <div key={item} className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-sm text-slate-800"><CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600" />{item}</div>) : <p className="text-sm text-slate-500">Сильних сторін поки не визначено.</p>}
        </div> : null}
      </div>
    </section>
  );
}
