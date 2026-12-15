"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BriefcaseBusinessIcon,
  CalculatorIcon,
  ClipboardListIcon,
  CompassIcon,
  FilePenLineIcon,
  FileTextIcon,
  KanbanIcon,
  LoaderCircleIcon,
  MessageSquareTextIcon,
  MicIcon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import type { HrCareerProfile, HrMessageScenario, HrSalaryBenchmark } from "@/features/hr-agent/copilot-schemas";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";
import type { HrAgentContext } from "@/features/hr-agent/types";
import type { HrUserCase } from "@/features/hr-agent/cases";

import { TabStrategy } from "./copilot/tab-strategy";
import { TabTailoring } from "./copilot/tab-tailoring";
import { TabLinkedinScripts } from "./copilot/tab-linkedin-scripts";
import { TabCrmFunnel } from "./copilot/tab-crm-funnel";
import { TabInterview } from "./copilot/tab-interview";
import { TabOffers } from "./copilot/tab-offers";

const HrTailorPanel = dynamic(() => import("./hr-tailor-panel").then(m => m.HrTailorPanel));

type CopilotTab = "strategy" | "tailoring" | "linkedin" | "crm" | "interview" | "offers";

export function HrAgentWorkspace({
  initialVacancyId = "",
  invalidLink = false,
}: {
  initialVacancyId?: string;
  invalidLink?: boolean;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [activeTab, setActiveTab] = useState<CopilotTab>(initialVacancyId ? "tailoring" : "strategy");
  const [context, setContext] = useState<HrAgentContext | null>(null);
  const [profile, setProfile] = useState<HrCareerProfile | null>(null);
  const [salaryBenchmark, setSalaryBenchmark] = useState<HrSalaryBenchmark | null>(null);
  const [cases, setCases] = useState<HrUserCase[]>([]);

  const [loading, setLoading] = useState(true);
  const [contextError, setContextError] = useState("");
  const [builderId, setBuilderId] = useState("");
  const [selectedVacancyId, setSelectedVacancyId] = useState(initialVacancyId);
  const [usePasteJob, setUsePasteJob] = useState(false);
  const [pastedJobText, setPastedJobText] = useState("");
  const [draftLanguage, setDraftLanguage] = useState<HrAgentLanguage>(language === "en" ? "en" : "uk");
  const [showBuilderTailor, setShowBuilderTailor] = useState(false);
  const [scriptPrefill, setScriptPrefill] = useState<HrMessageScenario | undefined>(undefined);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setContextError("");
    try {
      const query = new URLSearchParams({ language });
      if (builderId) query.set("resumeBuilderDocumentId", builderId);
      if (selectedVacancyId) query.set("selectedVacancyId", selectedVacancyId);

      const [ctxRes, profRes, casesRes] = await Promise.all([
        fetch(`/api/hr-agent?${query}`, { cache: "no-store" }),
        fetch(`/api/hr-agent/profile?language=${language}`, { cache: "no-store" }),
        fetch(`/api/hr-agent/cases?language=${language}`, { cache: "no-store" }),
      ]);

      const ctxData = await ctxRes.json().catch(() => ({}));
      if (!ctxRes.ok || !Array.isArray(ctxData.vacancies)) {
        throw new Error(ctxData.error || t("Не вдалося завантажити дані HR Agent.", "Failed to load HR Agent context."));
      }
      setContext(ctxData);

      const profData = await profRes.json().catch(() => ({}));
      if (profRes.ok) {
        setProfile(profData.profile ?? null);
        setSalaryBenchmark(profData.salaryBenchmark ?? null);
      }

      const casesData = await casesRes.json().catch(() => ({}));
      if (casesRes.ok && Array.isArray(casesData.cases)) {
        setCases(casesData.cases);
      }
    } catch (e) {
      setContextError(e instanceof Error ? e.message : t("Помилка завантаження.", "Load error."));
    } finally {
      setLoading(false);
    }
  }, [builderId, language, selectedVacancyId]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const resume = context?.resume ?? null;
  const selectedJob = !usePasteJob ? context?.vacancies.find(v => v.id === selectedVacancyId) : undefined;
  const effectiveExternalText = usePasteJob ? pastedJobText.trim() : "";
  const hasJob = Boolean(selectedJob || effectiveExternalText.length >= 40);
  const aiConfigured = Boolean(context?.ai.configured);
  const aiProviders = context?.ai.providers ?? [];

  const tabs: Array<{ id: CopilotTab; num: string; uk: string; en: string; Icon: typeof CompassIcon }> = [
    { id: "strategy", num: "1", uk: "Стратегія і Ринок", en: "Strategy & Market", Icon: CompassIcon },
    { id: "tailoring", num: "2", uk: "Резюме і Листи", en: "Tailoring & Letters", Icon: FilePenLineIcon },
    { id: "linkedin", num: "3", uk: "LinkedIn і Скрипти", en: "LinkedIn & Scripts", Icon: MessageSquareTextIcon },
    { id: "crm", num: "4", uk: "Воронка (CRM)", en: "Funnel CRM", Icon: KanbanIcon },
    { id: "interview", num: "5", uk: "Інтерв’ю та STAR", en: "Interview & STAR", Icon: MicIcon },
    { id: "offers", num: "6", uk: "Офери і Торг", en: "Offers & Negotiation", Icon: CalculatorIcon },
  ];

  async function saveChecklist(next: Record<string, boolean>) {
    if (!profile) {
      await fetch(`/api/hr-agent/profile?language=${language}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetRole: "",
          roleFamily: "fullstack",
          targetSeniority: "middle",
          salaryCurrency: "USD",
          englishLevel: "B2",
          workFormat: "remote",
          valueProposition: "",
          linkedinChecklistState: next,
        }),
      }).catch(() => {});
      return;
    }
    setProfile({ ...profile, linkedinChecklistState: next });
    await fetch(`/api/hr-agent/profile?language=${language}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...profile, linkedinChecklistState: next }),
    }).catch(() => {});
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-5 pb-10" data-native-i18n>
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <SparklesIcon className="size-6 text-primary" />
            {t("HR Agent — персональний IT кар’єрний помічник", "HR Agent — Personal IT Career Copilot")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Повний цикл пошуку роботи в IT: аудит профілю, матчинг резюме, LinkedIn і скрипти, CRM-воронка, підготовка до співбесід і переговори про офер.",
              "End-to-end IT job search assistant: strategy & salaries, resume matching & letters, LinkedIn & scripts, Kanban CRM, mock interviews, and offer negotiation.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              aiConfigured
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
            }`}
          >
            <span className={`size-2 rounded-full ${aiConfigured ? "bg-emerald-500" : "bg-amber-500"}`} />
            {aiConfigured
              ? aiProviders.length === 2
                ? t("AI активний: OpenAI + Gemini резерв", "AI ready: OpenAI + Gemini fallback")
                : `AI: ${aiProviders[0]?.toUpperCase() ?? "ON"}`
              : t("AI не налаштовано (додайте OpenAI або Gemini ключ)", "AI not configured (add OpenAI or Gemini key)")}
          </span>
          <Button size="sm" variant="outline" disabled={loading} onClick={() => void loadWorkspace()}>
            <RefreshCwIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Оновити", "Refresh")}
          </Button>
        </div>
      </header>

      {/* Persistent Context Bar */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="grid gap-3 md:grid-cols-12">
          {/* Resume Picker */}
          <div className="space-y-1 md:col-span-4">
            <label htmlFor="hr-ctx-resume" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <FileTextIcon className="size-3.5" />
              {t("Активне резюме", "Active Resume")}
            </label>
            <select
              id="hr-ctx-resume"
              value={builderId}
              disabled={loading}
              onChange={e => setBuilderId(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
            >
              <option value="">
                {resume && !builderId
                  ? `${t("Активне", "Active")}: ${resume.title}`
                  : t("Автовибір активного резюме", "Auto-select active resume")}
              </option>
              {context?.builderResumes.map(item => (
                <option key={item.id} value={item.id}>
                  {t("Конструктор", "Builder")}: {item.title}
                </option>
              ))}
            </select>
            {!loading && !resume && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {t("Резюме не знайдено.", "No resume found.")}{" "}
                <Link href="/resume" className="underline">{t("Завантажити", "Upload")}</Link> /{" "}
                <Link href="/resume-builder" className="underline">{t("Конструктор", "Builder")}</Link>
              </p>
            )}
          </div>

          {/* Target Vacancy Picker */}
          <div className="space-y-1 md:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="hr-ctx-job" className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <BriefcaseBusinessIcon className="size-3.5" />
                {t("Цільова вакансія", "Target Vacancy")}
              </label>
              <button
                type="button"
                onClick={() => setUsePasteJob(v => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <ClipboardListIcon className="size-3.5" />
                {usePasteJob ? t("Обрати зі списку", "Pick from list") : t("Вставити текст вакансії", "Paste JD text")}
              </button>
            </div>
            {!usePasteJob ? (
              <select
                id="hr-ctx-job"
                value={selectedVacancyId}
                disabled={loading}
                onChange={e => setSelectedVacancyId(e.target.value)}
                className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                <option value="">{t("— Оберіть вакансію або натисніть «Вставити текст» —", "— Choose a vacancy or click Paste JD —")}</option>
                {context?.vacancies.map(job => (
                  <option key={job.id} value={job.id}>
                    {job.title} · {job.companyName}
                  </option>
                ))}
              </select>
            ) : (
              <textarea
                rows={3}
                value={pastedJobText}
                onChange={e => setPastedJobText(e.target.value)}
                placeholder={t("Вставте повний опис будь-якої IT-вакансії (від 40 символів)…", "Paste full description of any IT vacancy (40+ chars)…")}
                className="w-full rounded-lg border border-input bg-background p-2.5 text-xs leading-5"
              />
            )}
            {invalidLink && (
              <p className="text-xs text-muted-foreground">{t("Посилання на вакансію застаріло — оберіть іншу зі списку.", "Linked job is unavailable — pick another below.")}</p>
            )}
          </div>

          {/* Draft Language */}
          <div className="space-y-1 md:col-span-2">
            <label htmlFor="hr-ctx-lang" className="text-xs font-semibold text-muted-foreground">
              {t("Мова чернеток", "Draft Language")}
            </label>
            <select
              id="hr-ctx-lang"
              value={draftLanguage}
              onChange={e => setDraftLanguage(e.target.value as HrAgentLanguage)}
              className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
            >
              <option value="uk">Українська</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
      </section>

      {contextError && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {contextError}
        </div>
      )}

      {/* 6-Stage Navigation Tabs */}
      <nav aria-label={t("Етапи HR Agent", "HR Agent Stages")} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {tabs.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:bg-muted/60"
              }`}
            >
              <tab.Icon className="size-4 shrink-0" />
              <span className="truncate">{tab.num}. {t(tab.uk, tab.en)}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      {loading && !context ? (
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-8 text-sm text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin" />
          {t("Завантажуємо робочий простір HR Agent…", "Loading HR Agent workspace…")}
        </div>
      ) : (
        <main className="min-w-0">
          {activeTab === "strategy" && (
            <TabStrategy
              profile={profile}
              salaryBenchmark={salaryBenchmark}
              hasResume={Boolean(resume?.text.trim())}
              resumeId={resume?.source === "uploaded" ? resume.id : undefined}
              resumeBuilderDocumentId={resume?.source === "builder" ? resume.builderDocumentId ?? undefined : undefined}
              aiConfigured={aiConfigured}
              onProfileUpdated={(nextProfile, nextBench) => {
                setProfile(nextProfile);
                setSalaryBenchmark(nextBench);
              }}
            />
          )}

          {activeTab === "tailoring" && (
            <div className="space-y-5">
              <TabTailoring
                hasResume={Boolean(resume?.text.trim())}
                hasJob={hasJob}
                resumeId={resume?.source === "uploaded" ? resume.id : undefined}
                resumeBuilderDocumentId={resume?.source === "builder" ? resume.builderDocumentId ?? undefined : undefined}
                selectedVacancyId={selectedJob?.id}
                externalVacancyText={effectiveExternalText || undefined}
                vacancyTitle={selectedJob?.title}
                companyName={selectedJob?.companyName}
                draftLanguage={draftLanguage}
                aiConfigured={aiConfigured}
                onOpenBuilderTailor={() => setShowBuilderTailor(v => !v)}
              />
              {showBuilderTailor && resume && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <h3 className="mb-3 text-sm font-semibold">{t("Зберегти окрему версію резюме в Конструкторі", "Save a Separate Tailored Copy in Resume Builder")}</h3>
                  <HrTailorPanel
                    input={{
                      selectedVacancyId: selectedJob?.id,
                      externalVacancyText: selectedJob ? undefined : effectiveExternalText || undefined,
                      resumeId: resume.source === "uploaded" ? resume.id : undefined,
                      resumeBuilderDocumentId: resume.source === "builder" ? resume.builderDocumentId ?? undefined : undefined,
                      language,
                    }}
                    sourceKey={JSON.stringify([resume.id, selectedJob?.id ?? effectiveExternalText, language])}
                    ready={hasJob && Boolean(resume)}
                    loading={loading}
                    aiConfigured={aiConfigured}
                    cases={cases}
                    draftLanguage={draftLanguage}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === "linkedin" && (
            <TabLinkedinScripts
              profile={profile}
              hasResume={Boolean(resume?.text.trim())}
              resumeId={resume?.source === "uploaded" ? resume.id : undefined}
              resumeBuilderDocumentId={resume?.source === "builder" ? resume.builderDocumentId ?? undefined : undefined}
              selectedVacancyId={selectedJob?.id}
              externalVacancyText={effectiveExternalText || undefined}
              vacancyTitle={selectedJob?.title}
              companyName={selectedJob?.companyName}
              draftLanguage={draftLanguage}
              aiConfigured={aiConfigured}
              initialScenario={scriptPrefill}
              onChecklistChange={next => void saveChecklist(next)}
            />
          )}

          {activeTab === "crm" && (
            <TabCrmFunnel
              onJumpToScript={(scenario, vacancyId) => {
                setSelectedVacancyId(vacancyId);
                setUsePasteJob(false);
                setScriptPrefill(scenario);
                setActiveTab("linkedin");
              }}
            />
          )}

          {activeTab === "interview" && (
            <TabInterview
              hasJob={hasJob}
              resumeId={resume?.source === "uploaded" ? resume.id : undefined}
              resumeBuilderDocumentId={resume?.source === "builder" ? resume.builderDocumentId ?? undefined : undefined}
              selectedVacancyId={selectedJob?.id}
              externalVacancyText={effectiveExternalText || undefined}
              vacancyTitle={selectedJob?.title}
              companyName={selectedJob?.companyName}
              aiConfigured={aiConfigured}
            />
          )}

          {activeTab === "offers" && <TabOffers aiConfigured={aiConfigured} />}
        </main>
      )}
    </div>
  );
}
