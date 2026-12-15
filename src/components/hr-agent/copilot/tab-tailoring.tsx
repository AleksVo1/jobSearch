"use client";

import { useState } from "react";
import { CheckCircle2Icon, CopyIcon, FilePenLineIcon, LoaderCircleIcon, MailIcon, SparklesIcon, TargetIcon, XCircleIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  HrAdaptiveMessageResult,
  HrBulletRewriteResult,
  HrCompatibilityScore,
  HrMessageTone,
} from "@/features/hr-agent/copilot-schemas";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";

export function TabTailoring({
  hasResume,
  hasJob,
  resumeId,
  resumeBuilderDocumentId,
  selectedVacancyId,
  externalVacancyText,
  vacancyTitle,
  companyName,
  draftLanguage,
  aiConfigured,
  onOpenBuilderTailor,
}: {
  hasResume: boolean;
  hasJob: boolean;
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  selectedVacancyId?: string;
  externalVacancyText?: string;
  vacancyTitle?: string;
  companyName?: string;
  draftLanguage: HrAgentLanguage;
  aiConfigured: boolean;
  onOpenBuilderTailor: () => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [match, setMatch] = useState<HrCompatibilityScore | null>(null);
  const [matchBusy, setMatchBusy] = useState(false);

  const [rawBullets, setRawBullets] = useState("");
  const [framework, setFramework] = useState<"XYZ" | "STAR">("XYZ");
  const [rewritten, setRewritten] = useState<HrBulletRewriteResult | null>(null);
  const [rewriteBusy, setRewriteBusy] = useState(false);

  const [tone, setTone] = useState<HrMessageTone>("startup");
  const [letter, setLetter] = useState<HrAdaptiveMessageResult | null>(null);
  const [letterBody, setLetterBody] = useState("");
  const [letterBusy, setLetterBusy] = useState(false);

  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  async function runMatch() {
    setMatchBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/match-score?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          resumeId,
          resumeBuilderDocumentId,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося розрахувати сумісність.", "Compatibility analysis failed."));
      setMatch(data.match);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка аналізу.", "Analysis error."));
    } finally {
      setMatchBusy(false);
    }
  }

  async function runRewrite() {
    const bullets = rawBullets
      .split(/\r?\n/)
      .map(line => line.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter(line => line.length >= 5)
      .slice(0, 6);
    if (!bullets.length) {
      setError(t("Вставте хоча б один пункт обов’язків (кожен з нового рядка).", "Paste at least one resume bullet (one per line)."));
      return;
    }
    setRewriteBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/bullet-rewrite?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bullets,
          framework,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          draftLanguage,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося переписати пункти.", "Failed to rewrite bullets."));
      setRewritten(data.rewritten);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка генерації.", "Generation error."));
    } finally {
      setRewriteBusy(false);
    }
  }

  async function runCoverLetter() {
    setLetterBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/cover-letter?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scenario: "cover_letter",
          tone,
          resumeId,
          resumeBuilderDocumentId,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          externalVacancyTitle: vacancyTitle,
          externalCompanyName: companyName,
          draftLanguage,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося згенерувати лист.", "Cover letter generation failed."));
      setLetter(data.message);
      setLetterBody(data.message.body);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка генерації.", "Generation error."));
    } finally {
      setLetterBusy(false);
    }
  }

  const scoreColor =
    !match ? "" : match.overallScore >= 75 ? "text-emerald-600 dark:text-emerald-400" : match.overallScore >= 55 ? "text-amber-600 dark:text-amber-400" : "text-destructive";

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {/* 1. Compatibility Score */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TargetIcon className="size-4 text-primary" />
                {t("Матчинг «Резюме ↔ Вакансія» (Compatibility Score)", "Resume ↔ Job Compatibility Score")}
              </CardTitle>
              <CardDescription>
                {t(
                  "Двошарова перевірка: Knockout-умови + семантичне підтвердження ключових слів у досвіді.",
                  "Two-layer screening: Knockout dealbreakers + semantic evidence match in your bullets.",
                )}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={matchBusy || !hasResume || !hasJob || !aiConfigured} onClick={runMatch}>
                {matchBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
                {matchBusy ? t("Оцінюємо сумісність…", "Calculating score…") : t("Розрахувати Compatibility Score", "Calculate Compatibility Score")}
              </Button>
              <Button variant="outline" onClick={onOpenBuilderTailor}>
                <FilePenLineIcon />
                {t("Зберегти версію в Конструкторі", "Save tailored copy in Builder")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {(!hasResume || !hasJob) && (
            <p className="text-sm text-muted-foreground">
              {t("Оберіть резюме та вакансію (або вставте опис) у верхній панелі контексту.", "Select a resume and a job (or paste a JD) in the top context bar.")}
            </p>
          )}
          {match && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-muted/40 p-4">
                <div className="text-center">
                  <div className={`text-4xl font-bold tabular-nums ${scoreColor}`}>{match.overallScore}%</div>
                  <div className="text-xs text-muted-foreground">{match.provider.toUpperCase()}</div>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-semibold">
                    {match.verdict === "strong_match"
                      ? t("Сильний збіг — варто подаватися пріоритетно", "Strong match — prioritize applying")
                      : match.verdict === "good_match"
                        ? t("Добрий збіг — подавайтеся з адаптованим резюме", "Good match — apply with tailored highlights")
                        : match.verdict === "stretch"
                          ? t("На виріст — закрийте прогалини у Cover Letter", "Stretch role — address gaps in your pitch")
                          : t("Низька сумісність — перевірте обов’язкові вимоги", "Low match — review core requirements")}
                  </p>
                  <p className="text-sm leading-6 text-muted-foreground">{match.summary}</p>
                </div>
              </div>

              {match.knockouts.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Knockout-перевірка (обов’язкові фільтри)", "Knockout Factors (Hard Filters)")}
                  </h4>
                  <div className="grid gap-2 md:grid-cols-2">
                    {match.knockouts.map((k, idx) => (
                      <div key={idx} className="rounded-lg border border-border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{k.requirement}</span>
                          <span className={`rounded px-2 py-0.5 text-xs font-medium ${k.status === "met" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : k.status === "unclear" ? "bg-amber-500/15 text-amber-800 dark:text-amber-200" : "bg-destructive/15 text-destructive"}`}>
                            {k.status === "met" ? t("Підтверджено", "Met") : k.status === "unclear" ? t("Уточнити", "Unclear") : t("Прогалина", "Gap")}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{k.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2Icon className="size-3.5" />
                    {t("Знайдені ключові слова", "Matched Keywords")} ({match.matchedKeywords.length})
                  </h4>
                  <div className="space-y-2">
                    {match.matchedKeywords.map((item, idx) => (
                      <div key={idx} className="rounded-lg bg-muted/60 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{item.keyword}</span>
                          <span className="text-muted-foreground">
                            {item.evidenceLevel === "proven_in_action" ? t("Доведено в дії", "Proven in action") : t("Лише у списку Skills", "Skills list only")}
                          </span>
                        </div>
                        {item.resumeQuote && <p className="mt-1 italic text-muted-foreground">«{item.resumeQuote}»</p>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    <XCircleIcon className="size-3.5" />
                    {t("Відсутні ключові слова та чому вони важливі", "Missing Keywords & Why They Matter")} ({match.missingKeywords.length})
                  </h4>
                  <div className="space-y-2">
                    {match.missingKeywords.map((item, idx) => (
                      <div key={idx} className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{item.keyword}</span>
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium">
                            {item.priority === "must_have" ? "Must-have" : t("Бажано", "Preferred")}
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{item.whyImportant}</p>
                        <p className="mt-1 font-medium text-foreground">{t("Як закрити:", "How to address:")} {item.howToAddress}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {match.atsReadabilityTips.length > 0 && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs">
                  <p className="font-semibold">{t("Поради для ATS та 6-секундного сканування", "ATS & 6-Second Scan Tips")}</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
                    {match.atsReadabilityTips.map((tip, i) => <li key={i}>{tip}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Bullet Point Rewriter (XYZ / STAR) */}
      <Card>
        <CardHeader>
          <CardTitle>{t("Генератор досягнень (Bullet Point Rewriter: XYZ / STAR)", "Achievement Bullet Rewriter (XYZ / STAR)")}</CardTitle>
          <CardDescription>
            {t(
              "Перетворює сухі обов’язки («відповідав за...») на сильні досягнення без вигадування цифр + підказує, які метрики додати.",
              "Rewrites passive duties into impact bullets without inventing numbers, plus asks which real metrics you can add.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["XYZ", "STAR"] as const).map(fw => (
              <Button
                key={fw}
                type="button"
                size="sm"
                variant={framework === fw ? "default" : "outline"}
                onClick={() => setFramework(fw)}
              >
                {fw === "XYZ" ? "Google XYZ (Досяг X, виміряного Y, зробивши Z)" : "STAR (Ситуація → Дія → Результат)"}
              </Button>
            ))}
          </div>

          <textarea
            rows={4}
            className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-ring"
            value={rawBullets}
            onChange={e => setRawBullets(e.target.value)}
            placeholder={t(
              "Вставте 1–6 пунктів обов’язків (кожен з нового рядка):\n- Відповідав за підтримку REST API та виправлення багів\n- Проводив регресійне тестування перед релізами",
              "Paste 1–6 duty bullets (one per line):\n- Responsible for maintaining backend APIs and fixing bugs\n- Performed regression testing before releases",
            )}
          />

          <Button disabled={rewriteBusy || !aiConfigured || rawBullets.trim().length < 5} onClick={runRewrite}>
            {rewriteBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
            {rewriteBusy ? t("Переписуємо у досягнення…", "Rewriting bullets…") : t(`Переписати за формулою ${framework}`, `Rewrite with ${framework}`)}
          </Button>

          {rewritten && (
            <div className="space-y-3">
              {rewritten.items.map((item, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg bg-muted p-3">
                      <p className="text-xs font-semibold text-muted-foreground">{t("Було", "Before")}</p>
                      <p className="mt-1 text-xs leading-5">{item.original}</p>
                    </div>
                    <div className="rounded-lg border border-primary/25 bg-primary/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-primary">{t("Стало", "After")} ({item.framework})</p>
                        <Button size="sm" variant="ghost" onClick={() => copyText(`b-${idx}`, item.rewritten)}>
                          <CopyIcon className="size-3.5" />
                          {copiedKey === `b-${idx}` ? t("Скопійовано", "Copied") : t("Копіювати", "Copy")}
                        </Button>
                      </div>
                      <p className="mt-1 text-sm font-medium leading-6">{item.rewritten}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground"><strong>{t("Чому сильніше:", "Why stronger:")}</strong> {item.whyStronger}</p>
                  <p className="text-xs text-primary"><strong>{t("Яку метрику можна додати:", "Metric prompt:")}</strong> {item.metricQuestion}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Adaptive Cover Letter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailIcon className="size-4 text-primary" />
            {t("Адаптивний Cover Letter під вакансію", "Adaptive Cover Letter")}
          </CardTitle>
          <CardDescription>
            {t(
              "Персоналізований лист на основі вашого резюме, Банку кейсів і болю вакансії — із вибором тону.",
              "Personalized letter grounded in your resume, Case Bank, and job pain points — with tone presets.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {([
              ["startup", t("Стартап (живий і прямий)", "Startup (direct)")],
              ["formal", t("Формальний (Enterprise)", "Formal (Enterprise)")],
              ["short_linkedin", t("Короткий LinkedIn DM (до 550 симв.)", "Short LinkedIn DM")],
            ] as const).map(([key, label]) => (
              <Button key={key} size="sm" variant={tone === key ? "default" : "outline"} onClick={() => setTone(key)}>
                {label}
              </Button>
            ))}
          </div>

          <Button disabled={letterBusy || !hasResume || !aiConfigured} onClick={runCoverLetter}>
            {letterBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
            {letterBusy ? t("Пишемо лист…", "Drafting cover letter…") : t("Згенерувати Cover Letter (AI)", "Generate Cover Letter (AI)")}
          </Button>

          {letter && (
            <div className="space-y-3">
              {letter.subject && (
                <div className="rounded-lg bg-muted px-3 py-2 text-sm">
                  <span className="text-xs font-semibold text-muted-foreground">{t("Тема:", "Subject:")} </span>
                  <span className="font-medium">{letter.subject}</span>
                </div>
              )}
              <textarea
                rows={9}
                className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-ring"
                value={letterBody}
                onChange={e => setLetterBody(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{letter.personalizationTip}</p>
                <Button variant="outline" size="sm" onClick={() => copyText("cover", letterBody)}>
                  <CopyIcon className="size-3.5" />
                  {copiedKey === "cover" ? t("Скопійовано!", "Copied!") : t("Копіювати текст", "Copy text")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
