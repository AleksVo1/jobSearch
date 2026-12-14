"use client";

import { useId, useState, type KeyboardEvent } from "react";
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
  if (status === "pass") return "border-success-foreground/30 bg-success text-success-foreground";
  if (status === "warning") return "border-warning-foreground/30 bg-warning text-warning-foreground";
  return "border-destructive/35 bg-destructive/10 text-foreground";
}

function StatusIcon({ status }: { status: AtsCheckStatus }) {
  if (status === "pass") return <CheckCircle2Icon className="size-4 shrink-0 text-success-foreground" />;
  if (status === "warning") return <AlertTriangleIcon className="size-4 shrink-0 text-warning-foreground" />;
  return <CircleXIcon className="size-4 shrink-0 text-destructive" />;
}

export function AtsAnalysisReport({ atsCheck, onShowExtractedText, showExtractedText, compact = false }: {
  atsCheck: AtsCheckResult;
  onShowExtractedText?: () => void;
  showExtractedText?: boolean;
  compact?: boolean;
}) {
  const [tab, setTab] = useState<ReportTab>("categories");
  const tabId = useId();
  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: "categories", label: `Категорії (${atsCheck.analysis.categories.length})` },
    ...(!compact ? [
      { id: "bullets" as const, label: "Построковий аналіз" },
      { id: "ats" as const, label: "Як бачить ATS" },
      { id: "strengths" as const, label: "Сильні сторони" },
    ] : []),
  ];
  const activeTab = tabs.some(({ id }) => id === tab) ? tab : "categories";
  const idFor = (id: ReportTab) => `${tabId}-${id}`;
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length
      : event.key === "ArrowRight" ? (index + 1) % tabs.length : null;
    if (next === null) return;
    event.preventDefault();
    setTab(tabs[next].id);
    document.getElementById(idFor(tabs[next].id))?.focus();
  }

  const timeline = atsCheck.parsedDataPreview.profile?.timeline ?? [];
  const profile = atsCheck.parsedDataPreview.profile;

  return (
    <section className="min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-sm [overflow-wrap:anywhere]">
      <div role="tablist" aria-label="Розділи ATS-звіту"
        className={`grid min-w-0 gap-1 border-b border-border p-2 ${compact ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-4"}`}>
        {tabs.map((item, index) => <button key={item.id} id={idFor(item.id)} type="button" role="tab"
          aria-selected={activeTab === item.id} aria-controls={`${idFor(item.id)}-panel`}
          tabIndex={activeTab === item.id ? 0 : -1}
          onKeyDown={(event) => moveTab(event, index)} onClick={() => setTab(item.id)}
          className={`min-h-11 min-w-0 rounded-lg px-2 py-2 text-sm font-medium leading-snug [overflow-wrap:anywhere] transition-colors ${activeTab === item.id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
          {item.label}
        </button>)}
      </div>
      {tabs.filter(({ id }) => id !== activeTab).map(({ id }) => (
        <div key={id} id={`${idFor(id)}-panel`} role="tabpanel" aria-labelledby={idFor(id)} hidden />
      ))}
      <div id={`${idFor(activeTab)}-panel`} role="tabpanel" aria-labelledby={idFor(activeTab)} tabIndex={0} className="min-w-0 p-3 sm:p-5">
        {activeTab === "categories" ? <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          {atsCheck.analysis.categories.map((category) => {
            const checks = atsCheck.analysis.checks.filter((check) => check.category === category.id);
            const flagged = checks.some((check) => check.status !== "pass");
            return <details key={category.id} className="group min-w-0 rounded-xl border border-border bg-card open:bg-muted/50">
              <summary className="flex min-w-0 cursor-pointer list-none items-center gap-2 p-3 sm:gap-3 sm:p-3.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1"><span className="block font-semibold text-foreground">{category.label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{category.score} · {category.passedChecks}/{category.totalChecks} пройдено{flagged ? ` · ${checks.filter((item) => item.status !== "pass").length} зауваження` : ""}</span></span>
                {flagged ? <AlertTriangleIcon className="size-5 shrink-0 text-warning-foreground" /> : <CheckCircle2Icon className="size-5 shrink-0 text-success-foreground" />}
                <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-2 border-t border-border p-3">
                <p className="text-xs leading-5 text-muted-foreground">{CATEGORY_DESCRIPTIONS[category.id]}</p>
                {checks.map((check) => <div key={check.id} className={`rounded-lg border px-3 py-2.5 text-sm ${statusTone(check.status)}`}><div className="flex items-start gap-2"><StatusIcon status={check.status} /><div className="min-w-0"><p className="font-medium">{check.label} · {statusLabel(check.status)}</p><p className="mt-1 text-foreground">{check.message}</p>{check.recommendation && <p className="mt-1 text-foreground"><span className="font-medium">Рекомендація:</span> {check.recommendation}</p>}</div></div></div>)}
              </div>
            </details>;
          })}
        </div> : null}

        {activeTab === "bullets" ? <div className="space-y-2">
          {atsCheck.parsedDataPreview.bulletInspection?.length ? atsCheck.parsedDataPreview.bulletInspection.map((bullet) => {
            const isStrong = bullet.hasActionVerb && bullet.hasMetric && bullet.contextKeywords.length > 0 && bullet.weakPhrases.length === 0 && !bullet.isDuplicate;
            const lengthLabel = bullet.wordCount < 12 ? "Закороткий пункт" : bullet.wordCount > 28 ? "Задовгий пункт" : "Оптимальна довжина";
            return <details key={bullet.index} className={`rounded-xl border p-3 ${isStrong ? "border-border bg-success" : "border-border bg-warning"}`}>
              <summary className="cursor-pointer list-none text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">{bullet.index}. {bullet.text}</summary>
              <div className="mt-2 flex min-w-0 flex-wrap gap-2 text-xs [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal"><Badge variant="outline" className={bullet.hasActionVerb ? "border-border text-success-foreground" : "border-destructive/35 text-foreground"}>{bullet.hasActionVerb ? "Є дієслово дії" : "Немає дієслова"}</Badge><Badge variant="outline" className={bullet.hasMetric ? "border-border text-success-foreground" : "border-border text-warning-foreground"}>{bullet.hasMetric ? "Є метрика" : "Немає метрики"}</Badge><Badge variant="outline">{lengthLabel} · {bullet.wordCount} слів</Badge>{bullet.contextKeywords.map((keyword) => <Badge key={keyword} variant="outline">{keyword}</Badge>)}{bullet.weakPhrases.map((phrase) => <Badge key={phrase} variant="outline" className="border-destructive/35 text-foreground">Слабка фраза: {phrase}</Badge>)}{bullet.isDuplicate && <Badge variant="outline" className="border-destructive/35 text-foreground">Дублікат</Badge>}</div>
            </details>;
          }) : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Пункти досвіду не розпізнано.</p>}
        </div> : null}

        {activeTab === "ats" ? <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Розпізнані контакти</h3>
            {[["Ім’я", profile?.name], ["Email", profile?.email], ["Телефон", profile?.phone], ["Локація", profile?.location]].map(([label, value]) => <p key={label} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-lg bg-muted px-3 py-2 text-sm"><span className="text-muted-foreground">{label}</span><span className={value ? "text-right font-medium text-foreground" : "text-right text-foreground"}>{value || "Не розпізнано"}</span></p>)}
            <p className="rounded-lg bg-muted px-3 py-2 text-sm"><span className="text-muted-foreground">Посилання:</span> {profile?.links.length ? profile.links.join(", ") : "Не розпізнано"}</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Хронологія досвіду</h3>
            {timeline.length ? timeline.map((item, index) => <div key={`${item.period}-${index}`} className="rounded-lg border border-border px-3 py-2 text-sm"><p className="font-medium text-foreground">{item.title || "Посаду не розпізнано"}</p><p className="text-muted-foreground">{item.company || "Компанію не розпізнано"} · {item.period}</p><p className="text-xs text-muted-foreground">Пунктів досвіду: {item.bulletCount}</p></div>) : <p className="text-sm text-muted-foreground">Періоди досвіду не розпізнано.</p>}
          </div>
          {atsCheck.extractedTextPreview && <div className="lg:col-span-2"><button type="button" onClick={onShowExtractedText} className="text-sm font-medium text-primary hover:underline">{showExtractedText ? "Сховати plain-text тест" : "Показати plain-text тест"}</button>{showExtractedText && <pre className="mt-2 max-h-80 min-w-0 overflow-y-auto whitespace-pre-wrap rounded-lg bg-background p-4 text-xs text-foreground [overflow-wrap:anywhere]">{atsCheck.extractedTextPreview}</pre>}</div>}
        </div> : null}

        {activeTab === "strengths" ? <div className="space-y-2">
          {atsCheck.goodPoints.length ? atsCheck.goodPoints.map((item) => <div key={item} className="flex items-start gap-2 rounded-xl border border-border bg-success p-3 text-sm text-foreground"><CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-success-foreground" />{item}</div>) : <p className="text-sm text-muted-foreground">Сильних сторін поки не визначено.</p>}
        </div> : null}
      </div>
    </section>
  );
}
