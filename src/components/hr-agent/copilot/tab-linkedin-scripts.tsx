"use client";

import { useRef, useState } from "react";
import { CheckSquareIcon, CopyIcon, LoaderCircleIcon, MessageSquareTextIcon, SparklesIcon, UploadIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  HrAdaptiveMessageResult,
  HrCareerProfile,
  HrLinkedinAuditResult,
  HrMessageScenario,
  HrMessageTone,
} from "@/features/hr-agent/copilot-schemas";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";

const LINKEDIN_CHECKLIST: Array<{ id: string; uk: string; en: string }> = [
  { id: "headline", uk: "Headline містить точну цільову роль + 3–4 ключові технології", en: "Headline contains exact target role + 3–4 core technologies" },
  { id: "about", uk: "Розділ About починається з Value Proposition (яку проблему ви вирішуєте)", en: "About starts with a clear Value Proposition (problem you solve)" },
  { id: "experience", uk: "Досвід містить досягнення у форматі XYZ/STAR, а не просто перелік обов’язків", en: "Experience bullets show XYZ/STAR impact rather than passive duties" },
  { id: "skills", uk: "У Top Skills закріплено 5–10 навичок із цільових вакансій", en: "Top Skills pins 5–10 recurring skills from target job postings" },
  { id: "opentowork", uk: "Увімкнено «Open to Work (Recruiters only)» із точними локаціями та ролями", en: "Open to Work (Recruiters only) enabled with exact roles & remote/locations" },
  { id: "consistency", uk: "Дати, назви посад і ключовий стек збігаються з вашим активним резюме", en: "Dates, titles, and core stack match your active resume" },
];

const OUTREACH_SCENARIOS: Array<{ id: HrMessageScenario; uk: string; en: string; descUk: string; descEn: string }> = [
  { id: "recruiter_first_touch", uk: "Перший контакт рекрутеру", en: "Recruiter First Touch", descUk: "Короткий вихід на рекрутера після або замість стандартного відгуку", descEn: "Crisp outreach to a recruiter alongside or instead of a cold apply" },
  { id: "hiring_manager_direct", uk: "Лист Hiring Manager напряму", en: "Hiring Manager Direct", descUk: "Пряме звернення до тімліда / CTO / Head of Department про цінність", descEn: "Peer-to-peer message to the Team Lead / Head of Engineering" },
  { id: "referral_request", uk: "Запит на реферал", en: "Referral Request", descUk: "Ввічливе прохання порекомендувати всередині цільової компанії", descEn: "Polite low-pressure referral request to an employee" },
  { id: "follow_up_5_days", uk: "Follow-up через 5 днів", en: "5-Day Follow-up", descUk: "Коректне нагадування після тиші рекрутера", descEn: "Polite nudge after 5 business days of silence" },
  { id: "post_interview_follow_up", uk: "Follow-up після співбесіди", en: "Post-Interview Follow-up", descUk: "Подяка за розмову + закріплення ключового аргументу", descEn: "Thank-you note reinforcing fit and next steps" },
  { id: "rejection_feedback", uk: "Відповідь на відмову (запит фідбеку)", en: "Rejection Feedback Request", descUk: "Екологічний запит на фідбек для корекції стратегії", descEn: "Graceful reply asking for constructive feedback" },
];

export function TabLinkedinScripts({
  profile,
  hasResume,
  resumeId,
  resumeBuilderDocumentId,
  selectedVacancyId,
  externalVacancyText,
  vacancyTitle,
  companyName,
  draftLanguage,
  aiConfigured,
  initialScenario,
  onChecklistChange,
}: {
  profile: HrCareerProfile | null;
  hasResume: boolean;
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  selectedVacancyId?: string;
  externalVacancyText?: string;
  vacancyTitle?: string;
  companyName?: string;
  draftLanguage: HrAgentLanguage;
  aiConfigured: boolean;
  initialScenario?: HrMessageScenario;
  onChecklistChange: (next: Record<string, boolean>) => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const fileRef = useRef<HTMLInputElement>(null);
  const [checklist, setChecklist] = useState<Record<string, boolean>>(profile?.linkedinChecklistState ?? {});
  const [linkedinText, setLinkedinText] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [auditBusy, setAuditBusy] = useState(false);
  const [audit, setAudit] = useState<HrLinkedinAuditResult | null>(null);

  const [scenario, setScenario] = useState<HrMessageScenario>(initialScenario ?? "recruiter_first_touch");
  const [tone, setTone] = useState<HrMessageTone>("short_linkedin");
  const [recipientName, setRecipientName] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [scriptBusy, setScriptBusy] = useState(false);
  const [script, setScript] = useState<HrAdaptiveMessageResult | null>(null);
  const [scriptText, setScriptText] = useState("");

  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  function toggleCheck(id: string) {
    const next = { ...checklist, [id]: !checklist[id] };
    setChecklist(next);
    onChecklistChange(next);
  }

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore
    }
  }

  async function handlePdfUpload(file?: File) {
    if (!file) return;
    setPdfBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/hr-agent/import-pdf?language=${language}`, { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося прочитати PDF.", "Could not extract PDF text."));
      setLinkedinText(data.text || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка імпорту PDF.", "PDF import error."));
    } finally {
      setPdfBusy(false);
    }
  }

  async function runLinkedinAudit() {
    setAuditBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/linkedin-audit?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          linkedinText,
          targetRole: profile?.targetRole || vacancyTitle || "",
          resumeId,
          resumeBuilderDocumentId,
          draftLanguage,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Помилка аудиту LinkedIn.", "LinkedIn audit failed."));
      setAudit(data.audit);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка аудиту.", "Audit failed."));
    } finally {
      setAuditBusy(false);
    }
  }

  async function generateScript() {
    setScriptBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/cover-letter?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scenario,
          tone,
          resumeId,
          resumeBuilderDocumentId,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          externalVacancyTitle: vacancyTitle,
          externalCompanyName: companyName,
          recipientName,
          extraNotes,
          draftLanguage,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося згенерувати скрипт.", "Script generation failed."));
      setScript(data.message);
      setScriptText(data.message.body);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка генерації.", "Generation error."));
    } finally {
      setScriptBusy(false);
    }
  }

  const completedChecks = LINKEDIN_CHECKLIST.filter(item => checklist[item.id]).length;

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {/* 1. LinkedIn Audit & Checklist */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquareIcon className="size-4 text-primary" />
              {t("Чекліст-аудит LinkedIn", "LinkedIn Recruiter Checklist")} ({completedChecks}/{LINKEDIN_CHECKLIST.length})
            </CardTitle>
            <CardDescription>
              {t(
                "4 зони, які індексує LinkedIn Recruiter у 2026: Headline, About, Experience та Top Skills.",
                "The 4 primary zones indexed by LinkedIn Recruiter in 2026: Headline, About, Experience, and Top Skills.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {LINKEDIN_CHECKLIST.map(item => (
              <label key={item.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-2.5 text-sm hover:bg-muted/40">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={Boolean(checklist[item.id])}
                  onChange={() => toggleCheck(item.id)}
                />
                <span className={checklist[item.id] ? "line-through text-muted-foreground" : "text-foreground"}>
                  {t(item.uk, item.en)}
                </span>
              </label>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("AI-аудит профілю через PDF (надійно без блокувань)", "AI Profile Audit via PDF")}</CardTitle>
            <CardDescription>
              {t(
                "У LinkedIn відкрийте свій профіль → «Більше / More» → «Зберегти в PDF / Save to PDF» і завантажте файл тут.",
                "In LinkedIn open your profile → More → Save to PDF, then upload it here.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) void handlePdfUpload(file);
                e.target.value = "";
              }}
            />
            <Button type="button" variant="outline" className="w-full" disabled={pdfBusy} onClick={() => fileRef.current?.click()}>
              {pdfBusy ? <LoaderCircleIcon className="animate-spin" /> : <UploadIcon />}
              {pdfBusy ? t("Читаємо PDF…", "Reading PDF…") : t("Завантажити PDF профілю LinkedIn", "Upload LinkedIn Profile PDF")}
            </Button>
            <textarea
              rows={5}
              className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6"
              value={linkedinText}
              onChange={e => setLinkedinText(e.target.value)}
              placeholder={t("Або вставте текст Headline, About та Experience вручну…", "Or paste your Headline, About, and Experience manually…")}
            />
            <Button disabled={auditBusy || !aiConfigured || linkedinText.trim().length < 20} onClick={runLinkedinAudit}>
              {auditBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
              {auditBusy ? t("Аудуємо профіль…", "Auditing profile…") : t("Згенерувати Headline, About і аудит", "Generate Headlines, About & Audit")}
            </Button>
          </CardContent>
        </Card>
      </div>

      {audit && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>{t("Результати аудиту LinkedIn", "LinkedIn Audit Results")} · {audit.overallScore}/100</CardTitle>
            <CardDescription>{audit.consistencyNote}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Готові варіанти Headline", "Ready-to-paste Headlines")}</h4>
              {audit.headlineVariants.map((h, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-3 text-sm">
                  <div>
                    <span className="text-xs font-semibold text-primary">{h.style}: </span>
                    <span>{h.text}</span>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => copy(`hl-${i}`, h.text)}>
                    <CopyIcon className="size-3.5" />
                    {copiedKey === `hl-${i}` ? t("Скопійовано", "Copied") : t("Копіювати", "Copy")}
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Готові варіанти About", "Ready-to-paste About")}</h4>
              <div className="grid gap-3 md:grid-cols-2">
                {audit.aboutVariants.map((a, i) => (
                  <div key={i} className="space-y-2 rounded-xl border border-border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-primary">{a.style}</span>
                      <Button size="sm" variant="ghost" onClick={() => copy(`ab-${i}`, a.text)}>
                        <CopyIcon className="size-3.5" />
                        {copiedKey === `ab-${i}` ? t("Скопійовано", "Copied") : t("Копіювати", "Copy")}
                      </Button>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{a.text}</p>
                  </div>
                ))}
              </div>
            </div>

            {audit.topSkillsToPin.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Топ-навички для закріплення", "Top Skills to Pin")}</h4>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {audit.topSkillsToPin.map(skill => (
                    <span key={skill} className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{skill}</span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-2 md:grid-cols-2">
              {audit.sectionAudits.map((sec, idx) => (
                <div key={idx} className="rounded-lg border border-border p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{sec.section}</span>
                    <span className={sec.status === "strong" ? "text-emerald-600" : sec.status === "needs_work" ? "text-amber-600" : "text-destructive"}>{sec.status}</span>
                  </div>
                  <p className="mt-1 leading-5 text-muted-foreground">{sec.recommendation}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2. Communication Scripts Library */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquareTextIcon className="size-4 text-primary" />
            {t("Бібліотека скриптів нетворкінгу та комунікації", "Networking & Outreach Scripts Library")}
          </CardTitle>
          <CardDescription>
            {t(
              "Оберіть сценарій — AI персоналізує повідомлення під вашу обрану вакансію та реальний досвід.",
              "Pick a scenario — AI personalizes the script to your selected vacancy and real background.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {OUTREACH_SCENARIOS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScenario(item.id)}
                className={`rounded-xl border p-3 text-left transition ${scenario === item.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50"}`}
              >
                <p className="text-sm font-semibold">{t(item.uk, item.en)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t(item.descUk, item.descEn)}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-xs font-medium">
              {t("Ім’я адресата (необов’язково)", "Recipient name (optional)")}
              <Input value={recipientName} onChange={e => setRecipientName(e.target.value)} placeholder={t("Напр. Олена / Alex", "e.g. Olena / Alex")} />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Тон повідомлення", "Tone")}
              <select
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                value={tone}
                onChange={e => setTone(e.target.value as HrMessageTone)}
              >
                <option value="short_linkedin">{t("Короткий LinkedIn DM", "Short LinkedIn DM")}</option>
                <option value="startup">{t("Живий / Стартап", "Startup / Direct")}</option>
                <option value="formal">{t("Формальний Email", "Formal Email")}</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium">
              {t("Контекст (де познайомились / що обговорювали)", "Extra context (optional)")}
              <Input value={extraNotes} onChange={e => setExtraNotes(e.target.value)} placeholder={t("Напр. бачив пост у LinkedIn", "e.g. saw your LinkedIn post")} />
            </label>
          </div>

          <Button disabled={scriptBusy || !hasResume || !aiConfigured} onClick={generateScript}>
            {scriptBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
            {scriptBusy ? t("Генеруємо скрипт…", "Generating script…") : t("Згенерувати персоналізований скрипт", "Generate Personalized Script")}
          </Button>

          {script && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              {script.subject && <p className="text-xs"><strong>{t("Тема:", "Subject:")}</strong> {script.subject}</p>}
              <textarea
                rows={7}
                className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6"
                value={scriptText}
                onChange={e => setScriptText(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{script.personalizationTip}</p>
                <Button size="sm" variant="outline" onClick={() => copy("script", scriptText)}>
                  <CopyIcon className="size-3.5" />
                  {copiedKey === "script" ? t("Скопійовано!", "Copied!") : t("Копіювати", "Copy")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
