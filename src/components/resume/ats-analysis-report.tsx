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
import { useLanguage } from "@/components/providers/language-provider";
import { atsIssueCount, atsNumber, atsUi, atsWordCount, type AtsUiCopyKey } from "@/features/ats/ui-copy";

const CATEGORY_DESCRIPTION = {
  parseability: "parseabilityDesc",
  contact: "contactDesc",
  structure: "structureDesc",
  content: "contentDesc",
  impact: "impactDesc",
  optimization: "optimizationDesc",
} satisfies Record<AtsCategoryId, AtsUiCopyKey>;

const CHECK_STATUS = { pass: "checkPass", warning: "checkWarning", fail: "checkFail" } as const;
type ReportTab = "categories" | "bullets" | "ats" | "strengths";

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
  const { language } = useLanguage();
  const t = atsUi(language);
  const number = atsNumber(language);
  const [tab, setTab] = useState<ReportTab>("categories");
  const tabId = useId();
  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: "categories", label: `${t("cats")} (${atsCheck.analysis.categories.length})` },
    ...(!compact ? [
      { id: "bullets" as const, label: t("bullets") },
      { id: "ats" as const, label: t("atsView") },
      { id: "strengths" as const, label: t("strengths") },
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
    <section data-native-i18n className="min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-sm [overflow-wrap:anywhere]">
      <div role="tablist" aria-label={t("reportTabs")}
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
            const issueCount = checks.filter((check) => check.status !== "pass").length;
            return <details key={category.id} className="group min-w-0 rounded-xl border border-border bg-card open:bg-muted/50">
              <summary className="flex min-w-0 cursor-pointer list-none items-center gap-2 p-3 sm:gap-3 sm:p-3.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1"><span className="block font-semibold text-foreground">{t(category.id)}</span><span className="mt-0.5 block text-xs text-muted-foreground">{number.format(category.score)} · {t("passed")}: {category.passedChecks}/{category.totalChecks}{issueCount ? ` · ${atsIssueCount(language, issueCount)}` : ""}</span></span>
                {issueCount ? <AlertTriangleIcon className="size-5 shrink-0 text-warning-foreground" /> : <CheckCircle2Icon className="size-5 shrink-0 text-success-foreground" />}
                <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-2 border-t border-border p-3">
                <p className="text-xs leading-5 text-muted-foreground">{t(CATEGORY_DESCRIPTION[category.id])}</p>
                {checks.map((check) => <div key={check.id} className={`rounded-lg border px-3 py-2.5 text-sm ${statusTone(check.status)}`}><div className="flex items-start gap-2"><StatusIcon status={check.status} /><div className="min-w-0"><p className="font-medium">{check.label} · {t(CHECK_STATUS[check.status])}</p><p className="mt-1 text-foreground">{check.message}</p>{check.recommendation && <p className="mt-1 text-foreground"><span className="font-medium">{t("recommendation")}:</span> {check.recommendation}</p>}</div></div></div>)}
              </div>
            </details>;
          })}
        </div> : null}

        {activeTab === "bullets" ? <div className="space-y-2">
          {atsCheck.parsedDataPreview.bulletInspection?.length ? atsCheck.parsedDataPreview.bulletInspection.map((bullet) => {
            const isStrong = bullet.hasActionVerb && bullet.hasMetric && bullet.contextKeywords.length > 0 && bullet.weakPhrases.length === 0 && !bullet.isDuplicate;
            const lengthLabel = t(bullet.wordCount < 12 ? "shortBullet" : bullet.wordCount > 28 ? "longBullet" : "idealBullet");
            return <details key={bullet.index} className={`rounded-xl border p-3 ${isStrong ? "border-border bg-success" : "border-border bg-warning"}`}>
              <summary className="cursor-pointer list-none text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">{bullet.index}. {bullet.text}</summary>
              <div className="mt-2 flex min-w-0 flex-wrap gap-2 text-xs [&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal"><Badge variant="outline" className={bullet.hasActionVerb ? "border-border text-success-foreground" : "border-destructive/35 text-foreground"}>{t(bullet.hasActionVerb ? "hasAction" : "noAction")}</Badge><Badge variant="outline" className={bullet.hasMetric ? "border-border text-success-foreground" : "border-border text-warning-foreground"}>{t(bullet.hasMetric ? "hasMetric" : "noMetric")}</Badge><Badge variant="outline">{lengthLabel} · {atsWordCount(language, bullet.wordCount)}</Badge>{bullet.contextKeywords.map((keyword) => <Badge key={keyword} variant="outline">{keyword}</Badge>)}{bullet.weakPhrases.map((phrase) => <Badge key={phrase} variant="outline" className="border-destructive/35 text-foreground">{t("weakPhrase")}: {phrase}</Badge>)}{bullet.isDuplicate && <Badge variant="outline" className="border-destructive/35 text-foreground">{t("duplicate")}</Badge>}</div>
            </details>;
          }) : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t("noBullets")}</p>}
        </div> : null}

        {activeTab === "ats" ? <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">{t("detectedContacts")}</h3>
            {[[t("name"), profile?.name], [t("email"), profile?.email], [t("phone"), profile?.phone], [t("location"), profile?.location]].map(([label, value]) => <p key={label} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-lg bg-muted px-3 py-2 text-sm"><span className="text-muted-foreground">{label}</span><span className={value ? "text-right font-medium text-foreground" : "text-right text-foreground"}>{value || t("notDetected")}</span></p>)}
            <p className="rounded-lg bg-muted px-3 py-2 text-sm"><span className="text-muted-foreground">{t("links")}:</span> {profile?.links.length ? profile.links.join(", ") : t("notDetected")}</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">{t("timeline")}</h3>
            {timeline.length ? timeline.map((item, index) => <div key={`${item.period}-${index}`} className="rounded-lg border border-border px-3 py-2 text-sm"><p className="font-medium text-foreground">{item.title || t("noRole")}</p><p className="text-muted-foreground">{item.company || t("noEmployer")} · {item.period}</p><p className="text-xs text-muted-foreground">{t("bulletCount")}: {number.format(item.bulletCount)}</p></div>) : <p className="text-sm text-muted-foreground">{t("noTimeline")}</p>}
          </div>
          {atsCheck.extractedTextPreview && <div className="lg:col-span-2">
            <button type="button" aria-expanded={Boolean(showExtractedText)} aria-controls={`${tabId}-extracted-text`} onClick={onShowExtractedText} className="text-sm font-medium text-primary hover:underline">
              {t(showExtractedText ? "hideText" : "showText")}
            </button>
            <div id={`${tabId}-extracted-text`} hidden={!showExtractedText}>
              {showExtractedText && <pre className="mt-2 max-h-80 min-w-0 overflow-y-auto whitespace-pre-wrap rounded-lg bg-background p-4 text-xs text-foreground [overflow-wrap:anywhere]">{atsCheck.extractedTextPreview}</pre>}
            </div>
          </div>}
        </div> : null}

        {activeTab === "strengths" ? <div className="space-y-2">
          {atsCheck.goodPoints.length ? atsCheck.goodPoints.map((item) => <div key={item} className="flex items-start gap-2 rounded-xl border border-border bg-success p-3 text-sm text-foreground"><CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-success-foreground" />{item}</div>) : <p className="text-sm text-muted-foreground">{t("noStrengths")}</p>}
        </div> : null}
      </div>
    </section>
  );
}
