"use client";

import { useState } from "react";
import { LoaderCircleIcon, SparklesIcon, TrendingUpIcon, CheckCircle2Icon, AlertTriangleIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  hrEnglishLevels,
  hrRoleFamilies,
  hrSeniorityLevels,
  hrWorkFormats,
  type HrCareerProfile,
  type HrCareerProfileInput,
  type HrRoleFamily,
  type HrSalaryBenchmark,
  type HrSkillsGapReport,
  type HrTargetSeniority,
} from "@/features/hr-agent/copilot-schemas";

const ROLE_FAMILY_LABELS: Record<HrRoleFamily, [string, string]> = {
  backend: ["Backend розробка", "Backend Engineering"],
  frontend: ["Frontend розробка", "Frontend Engineering"],
  fullstack: ["Fullstack розробка", "Fullstack Engineering"],
  mobile: ["Mobile (iOS / Android / Flutter)", "Mobile Engineering"],
  qa_manual: ["Manual QA", "Manual QA"],
  qa_automation: ["Automation QA / SDET", "Automation QA / SDET"],
  devops: ["DevOps / SRE / Cloud", "DevOps / SRE / Cloud"],
  data_ai: ["Data / Analytics / AI-ML", "Data / Analytics / AI-ML"],
  product: ["Product Management", "Product Management"],
  business_analysis: ["Business / Systems Analysis", "Business / Systems Analysis"],
  design: ["UI/UX та Product Design", "UI/UX & Product Design"],
  security: ["Cybersecurity / AppSec", "Cybersecurity / AppSec"],
  other: ["Інша IT-роль", "Other IT Role"],
};

const SENIORITY_LABELS: Record<HrTargetSeniority, [string, string]> = {
  junior: ["Junior", "Junior"],
  middle: ["Middle", "Middle"],
  senior: ["Senior", "Senior"],
  lead_staff: ["Lead / Staff / Head", "Lead / Staff / Head"],
};

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function TabStrategy({
  profile,
  salaryBenchmark,
  hasResume,
  resumeId,
  resumeBuilderDocumentId,
  aiConfigured,
  onProfileUpdated,
}: {
  profile: HrCareerProfile | null;
  salaryBenchmark: HrSalaryBenchmark | null;
  hasResume: boolean;
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  aiConfigured: boolean;
  onProfileUpdated: (profile: HrCareerProfile, benchmark: HrSalaryBenchmark) => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [form, setForm] = useState<HrCareerProfileInput>({
    targetRole: profile?.targetRole ?? "",
    roleFamily: profile?.roleFamily ?? "fullstack",
    targetSeniority: profile?.targetSeniority ?? "middle",
    targetSalaryMin: profile?.targetSalaryMin ?? null,
    targetSalaryMax: profile?.targetSalaryMax ?? null,
    salaryCurrency: profile?.salaryCurrency ?? "USD",
    englishLevel: profile?.englishLevel ?? "B2",
    workFormat: profile?.workFormat ?? "remote",
    valueProposition: profile?.valueProposition ?? "",
  });

  const [report, setReport] = useState<HrSkillsGapReport | null>(profile?.skillsGapSnapshot ?? null);
  const [benchmark, setBenchmark] = useState<HrSalaryBenchmark | null>(salaryBenchmark);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveProfile() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/hr-agent/profile?language=${language}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося зберегти профіль.", "Failed to save profile."));
      setBenchmark(data.salaryBenchmark);
      onProfileUpdated(data.profile, data.salaryBenchmark);
      setNotice(t("Кар’єрний профіль збережено й оновлено орієнтири зарплат.", "Career profile saved and salary bands updated."));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка збереження.", "Save error."));
    } finally {
      setSaving(false);
    }
  }

  async function runSkillsGap() {
    setAnalyzing(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/hr-agent/skills-gap?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile: form,
          resumeId,
          resumeBuilderDocumentId,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося виконати Skills Gap аудит.", "Skills Gap analysis failed."));
      setReport(data.report);
      setBenchmark(data.report.salaryBenchmark);
      if (data.report.valueProposition && !form.valueProposition.trim()) {
        setForm(prev => ({ ...prev, valueProposition: data.report.valueProposition }));
      }
      onProfileUpdated(data.profile, data.report.salaryBenchmark);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка аналізу.", "Analysis failed."));
    } finally {
      setAnalyzing(false);
    }
  }

  const activeBenchmark = report?.salaryBenchmark ?? benchmark;
  const salaryCheck = (() => {
    if (!activeBenchmark || (!form.targetSalaryMin && !form.targetSalaryMax)) return null;
    const expected = form.targetSalaryMax || form.targetSalaryMin || 0;
    if (form.salaryCurrency !== "USD") return null;
    if (expected < activeBenchmark.p25) {
      return {
        tone: "warning" as const,
        text: t(
          `Ваші очікування (\$${expected}) нижчі за 25-й перцентиль ринку (\$${activeBenchmark.p25}). Ви ризикуєте недооцінити свій досвід.`,
          `Your target (\$${expected}) is below the 25th market percentile (\$${activeBenchmark.p25}). You may be underpricing your experience.`,
        ),
      };
    }
    if (expected > activeBenchmark.p75 * 1.15) {
      return {
        tone: "warning" as const,
        text: t(
          `Ваші очікування (\$${expected}) суттєво вищі за 75-й перцентиль (\$${activeBenchmark.p75}). Для цієї вилки критичні сильна англійська (C1+) та вимірюваний бізнес-вплив.`,
          `Your target (\$${expected}) is well above the 75th percentile (\$${activeBenchmark.p75}). Reaching this band usually requires C1+ English and strong measurable impact.`,
        ),
      };
    }
    return {
      tone: "ok" as const,
      text: t(
        `Ваші очікування (\$${expected}) у реалістичному ринковому діапазоні (\$${activeBenchmark.p25}–\$${activeBenchmark.p75}/міс).`,
        `Your target (\$${expected}) sits cleanly inside the realistic market band (\$${activeBenchmark.p25}–\$${activeBenchmark.p75}/mo).`,
      ),
    };
  })();

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("Кар’єрний онбординг і позиціонування", "Career Onboarding & Positioning")}</CardTitle>
            <CardDescription>
              {t(
                "Ці налаштування автоматично підтягуються в усі інструменти HR Agent (матчинг, листи, інтерв’ю та переговори).",
                "These settings automatically feed all HR Agent tools (matching, cover letters, interviews, and negotiation).",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Цільова роль", "Target role")}
                <Input
                  value={form.targetRole}
                  onChange={e => setForm({ ...form, targetRole: e.target.value })}
                  placeholder={t("Напр. Senior Fullstack Engineer / Middle QA / Product Manager", "e.g. Senior Fullstack Engineer / Middle QA / Product Manager")}
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Напрямок в IT", "IT Specialty")}
                <select
                  className={selectClass}
                  value={form.roleFamily}
                  onChange={e => setForm({ ...form, roleFamily: e.target.value as HrRoleFamily })}
                >
                  {hrRoleFamilies.map(rf => (
                    <option key={rf} value={rf}>{t(...ROLE_FAMILY_LABELS[rf])}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Цільовий рівень", "Target seniority")}
                <select
                  className={selectClass}
                  value={form.targetSeniority}
                  onChange={e => setForm({ ...form, targetSeniority: e.target.value as HrTargetSeniority })}
                >
                  {hrSeniorityLevels.map(level => (
                    <option key={level} value={level}>{t(...SENIORITY_LABELS[level])}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Рівень англійської", "English level")}
                <select
                  className={selectClass}
                  value={form.englishLevel}
                  onChange={e => setForm({ ...form, englishLevel: e.target.value as typeof form.englishLevel })}
                >
                  {hrEnglishLevels.map(lvl => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Бажана зарплата від (USD/міс)", "Target salary min (USD/mo)")}
                <Input
                  type="number"
                  min={0}
                  value={form.targetSalaryMin ?? ""}
                  onChange={e => setForm({ ...form, targetSalaryMin: e.target.value ? Number(e.target.value) : null })}
                  placeholder="2500"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Бажана зарплата до (USD/міс)", "Target salary max (USD/mo)")}
                <Input
                  type="number"
                  min={0}
                  value={form.targetSalaryMax ?? ""}
                  onChange={e => setForm({ ...form, targetSalaryMax: e.target.value ? Number(e.target.value) : null })}
                  placeholder="3500"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Формат роботи", "Work format")}
                <select
                  className={selectClass}
                  value={form.workFormat}
                  onChange={e => setForm({ ...form, workFormat: e.target.value as typeof form.workFormat })}
                >
                  {hrWorkFormats.map(wf => (
                    <option key={wf} value={wf}>
                      {wf === "remote" ? t("Віддалено (Remote)", "Remote") : wf === "hybrid" ? t("Гібрид", "Hybrid") : wf === "office" ? t("Офіс", "Office") : t("Будь-який", "Any")}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="grid gap-1.5 text-sm font-medium">
              {t("Value Proposition (яку бізнес-проблему ви вирішуєте)", "Value Proposition (what business problem you solve)")}
              <textarea
                rows={3}
                className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-ring"
                value={form.valueProposition}
                onChange={e => setForm({ ...form, valueProposition: e.target.value })}
                placeholder={t(
                  "Залиште порожнім і натисніть «Запустити Skills Gap аудит» — AI сформулює вашу ціннісну пропозицію на базі резюме.",
                  "Leave blank and click Run Skills Gap Audit — AI will craft your Value Proposition grounded in your resume.",
                )}
              />
            </label>

            {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {notice && <p role="status" className="rounded-lg bg-muted p-3 text-sm text-foreground">{notice}</p>}

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={saving || analyzing} onClick={saveProfile}>
                {saving && <LoaderCircleIcon className="animate-spin" />}
                {t("Зберегти профіль", "Save profile")}
              </Button>
              <Button disabled={analyzing || !hasResume || !aiConfigured} onClick={runSkillsGap}>
                {analyzing ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
                {analyzing ? t("Аналізуємо прогалини та стратегію…", "Running Skills Gap audit…") : t("Запустити Skills Gap аудит (AI)", "Run Skills Gap Audit (AI)")}
              </Button>
            </div>
            {!hasResume && (
              <p className="text-xs text-muted-foreground">
                {t("Для Skills Gap аудиту потрібне активне резюме (завантажене або створене в Конструкторі).", "An active resume (uploaded or Builder draft) is needed for the Skills Gap audit.")}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUpIcon className="size-4 text-primary" />
              {t("Аналітика зарплат (2026)", "Salary Analytics (2026)")}
            </CardTitle>
            <CardDescription>{t("Орієнтири ринку USD/міс для обраної ролі та англійської", "USD/month market bands for selected role & English")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeBenchmark ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted p-3">
                    <p className="text-xs text-muted-foreground">P25</p>
                    <p className="mt-1 text-base font-semibold">${activeBenchmark.p25.toLocaleString()}</p>
                  </div>
                  <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                    <p className="text-xs text-primary">{t("Медіана", "Median")}</p>
                    <p className="mt-1 text-base font-bold text-primary">${activeBenchmark.median.toLocaleString()}</p>
                  </div>
                  <div className="rounded-lg bg-muted p-3">
                    <p className="text-xs text-muted-foreground">P75</p>
                    <p className="mt-1 text-base font-semibold">${activeBenchmark.p75.toLocaleString()}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-3 text-sm">
                  <p className="text-xs text-muted-foreground">
                    {t(`З поправкою на англійську (${form.englishLevel})`, `Adjusted for English (${form.englishLevel})`)}
                  </p>
                  <p className="mt-1 text-xl font-bold text-foreground">
                    ${activeBenchmark.englishAdjustedMedian.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">/ {t("міс", "mo")}</span>
                  </p>
                </div>

                {activeBenchmark.liveSampleCount > 0 && activeBenchmark.liveMedian && (
                  <div className="rounded-lg bg-muted/70 p-3 text-xs text-muted-foreground">
                    {t(
                      `У вашій базі вакансій (${activeBenchmark.liveSampleCount} із зарплатою): медіана \$${activeBenchmark.liveMedian} (діапазон \$${activeBenchmark.liveMin}–\$${activeBenchmark.liveMax}).`,
                      `In your synced jobs (${activeBenchmark.liveSampleCount} with salary): median \$${activeBenchmark.liveMedian} (range \$${activeBenchmark.liveMin}–\$${activeBenchmark.liveMax}).`,
                    )}
                  </div>
                )}

                {salaryCheck && (
                  <div className={`flex items-start gap-2 rounded-lg p-3 text-xs leading-5 ${salaryCheck.tone === "ok" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-800 dark:text-amber-200"}`}>
                    {salaryCheck.tone === "ok" ? <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" /> : <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />}
                    <span>{salaryCheck.text}</span>
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground">{activeBenchmark.sourceNote}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("Збережіть профіль, щоб побачити вилки зарплат.", "Save your profile to calculate salary bands.")}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {report && (
        <div className="space-y-4">
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle>{t("Ваша ціннісна пропозиція (Value Proposition)", "Your Value Proposition")}</CardTitle>
              <CardDescription>{report.provider.toUpperCase()} · {report.model}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm leading-7 text-foreground">{report.valueProposition}</p>
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Позиціонування в 1 фразі", "One-line positioning")}</p>
                <p className="mt-1">{report.positioningPitch}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("Карта прогалин (Skills Gap)", "Skills Gap Map")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.gaps.map((gap, idx) => (
                  <div key={idx} className="rounded-xl border border-border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{gap.skill}</span>
                      <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${gap.importance === "critical" ? "bg-destructive/15 text-destructive" : gap.importance === "high" ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>
                        {gap.importance === "critical" ? t("Критично", "Critical") : gap.importance === "high" ? t("Важливо", "High") : t("Буде плюсом", "Nice to have")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">{gap.whyItMatters}</p>
                    <p className="mt-1.5 text-xs font-medium text-foreground">{t("Крок:", "Action:")} {gap.actionStep}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>{t("Стратегія каналів пошуку", "Search Channel Strategy")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {report.channelStrategy.map((ch, idx) => (
                    <div key={idx} className="space-y-1 text-sm">
                      <div className="flex justify-between font-medium">
                        <span>{ch.channel}</span>
                        <span className="text-primary">{ch.sharePercent}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ch.sharePercent)}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground">{ch.tactics}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("Пріоритетний план на 2 тижні", "2-Week Priority Action Plan")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
                    {report.actionPlan2Weeks.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
