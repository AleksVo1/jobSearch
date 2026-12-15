"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangleIcon, BookOpenIcon, CheckCircle2Icon, ClipboardListIcon, LoaderCircleIcon, MessageCircleIcon, PlusIcon, SendIcon, SparklesIcon, Trash2Icon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { caseCategoryLabels, universalCaseCategories, type HrCaseCategory, type HrUserCase } from "@/features/hr-agent/cases";
import type {
  HrInterviewPrepSheet,
  HrMockInterviewSession,
  HrMockInterviewType,
} from "@/features/hr-agent/copilot-schemas";

export function TabInterview({
  hasJob,
  resumeId,
  resumeBuilderDocumentId,
  selectedVacancyId,
  externalVacancyText,
  vacancyTitle,
  companyName,
  aiConfigured,
}: {
  hasJob: boolean;
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  selectedVacancyId?: string;
  externalVacancyText?: string;
  vacancyTitle?: string;
  companyName?: string;
  aiConfigured: boolean;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [subTab, setSubTab] = useState<"prep" | "mock" | "cases">("prep");
  const [error, setError] = useState("");

  // Prep Sheet
  const [sheet, setSheet] = useState<HrInterviewPrepSheet | null>(null);
  const [prepBusy, setPrepBusy] = useState(false);

  // Mock Interview (Text Mode + 5-axis STAR Rubric)
  const [mockType, setMockType] = useState<HrMockInterviewType>("behavioral_star");
  const [sessions, setSessions] = useState<HrMockInterviewSession[]>([]);
  const [activeSession, setActiveSession] = useState<HrMockInterviewSession | null>(null);
  const [mockBusy, setMockBusy] = useState(false);
  const [answerDraft, setAnswerDraft] = useState("");

  // Universal STAR Case Bank
  const [cases, setCases] = useState<HrUserCase[]>([]);
  const [caseFormOpen, setCaseFormOpen] = useState(false);
  const [caseBusy, setCaseBusy] = useState(false);
  const [caseTitle, setCaseTitle] = useState("");
  const [caseCategory, setCaseCategory] = useState<HrCaseCategory>("delivery_architecture");
  const [caseSituation, setCaseSituation] = useState("");
  const [caseAction, setCaseAction] = useState("");
  const [caseResult, setCaseResult] = useState("");
  const [caseKeywords, setCaseKeywords] = useState("");

  useEffect(() => {
    fetch(`/api/hr-agent/mock-interview?language=${language}`, { cache: "no-store" })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data.sessions)) {
          setSessions(data.sessions);
          if (data.sessions[0] && !activeSession) setActiveSession(data.sessions[0]);
        }
      })
      .catch(() => {});

    fetch(`/api/hr-agent/cases?language=${language}`, { cache: "no-store" })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data.cases)) setCases(data.cases);
      })
      .catch(() => {});
  }, [language]);

  async function generatePrepSheet() {
    setPrepBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/interview-prep?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          resumeId,
          resumeBuilderDocumentId,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          externalVacancyTitle: vacancyTitle,
          externalCompanyName: companyName,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося згенерувати картку підготовки.", "Failed to generate Prep Sheet."));
      setSheet(data.sheet);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка генерації.", "Generation error."));
    } finally {
      setPrepBusy(false);
    }
  }

  async function startMock() {
    setMockBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/mock-interview?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          interviewType: mockType,
          resumeId,
          resumeBuilderDocumentId,
          selectedVacancyId,
          externalVacancyText: selectedVacancyId ? undefined : externalVacancyText,
          externalVacancyTitle: vacancyTitle,
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося запустити симуляцію.", "Could not start mock interview."));
      setActiveSession(data.session);
      setSessions(prev => [data.session, ...prev]);
      setAnswerDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка запуску.", "Start error."));
    } finally {
      setMockBusy(false);
    }
  }

  async function submitTurn(turnIndex: number) {
    if (!activeSession || answerDraft.trim().length < 10) return;
    setMockBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/mock-interview/${activeSession.id}/turn?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          turnIndex,
          answer: answerDraft.trim(),
          inputMode: "text",
          language,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося оцінити відповідь.", "Could not evaluate answer."));
      setActiveSession(data.session);
      setSessions(prev => prev.map(s => (s.id === data.session.id ? data.session : s)));
      setAnswerDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка оцінювання.", "Evaluation error."));
    } finally {
      setMockBusy(false);
    }
  }

  async function saveCase(e: FormEvent) {
    e.preventDefault();
    setCaseBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/cases?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: caseTitle,
          category: caseCategory,
          situation: caseSituation,
          action: caseAction,
          result: caseResult,
          keywords: caseKeywords.split(",").map(s => s.trim()).filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося зберегти кейс.", "Failed to save case."));
      setCases(prev => [data.case, ...prev]);
      setCaseFormOpen(false);
      setCaseTitle("");
      setCaseSituation("");
      setCaseAction("");
      setCaseResult("");
      setCaseKeywords("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Помилка збереження.", "Save error."));
    } finally {
      setCaseBusy(false);
    }
  }

  async function deleteCase(id: string) {
    setCaseBusy(true);
    try {
      await fetch(`/api/hr-agent/cases/${id}?language=${language}`, { method: "DELETE" });
      setCases(prev => prev.filter(c => c.id !== id));
    } finally {
      setCaseBusy(false);
    }
  }

  const nextUnansweredIndex = activeSession?.turns.findIndex(turn => !turn.answer) ?? -1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={subTab === "prep" ? "default" : "outline"} onClick={() => setSubTab("prep")}>
          <ClipboardListIcon className="size-4" />
          {t("Картка підготовки (Prep Sheet)", "Interview Prep Sheet")}
        </Button>
        <Button size="sm" variant={subTab === "mock" ? "default" : "outline"} onClick={() => setSubTab("mock")}>
          <MessageCircleIcon className="size-4" />
          {t("AI Mock Interview (STAR-оцінка)", "AI Mock Interview (STAR Rubric)")}
        </Button>
        <Button size="sm" variant={subTab === "cases" ? "default" : "outline"} onClick={() => setSubTab("cases")}>
          <BookOpenIcon className="size-4" />
          {t(`Банк кейсів STAR (${cases.length})`, `STAR Case Bank (${cases.length})`)}
        </Button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {/* Sub-tab 1: Prep Sheet */}
      {subTab === "prep" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{t("Картка підготовки до інтерв’ю під вакансію", "Role-Specific Interview Prep Sheet")}</CardTitle>
                  <CardDescription>
                    {t(
                      "90-секундна самопрезентація, Топ-10 імовірних питань (з прив’язкою до ваших кейсів), «червоні прапорці» резюме та 5 сильних питань інтерв’юеру.",
                      "90-second pitch, Top-10 probable questions (linked to your cases), resume red flags, and 5 sharp questions to ask.",
                    )}
                  </CardDescription>
                </div>
                <Button disabled={prepBusy || !hasJob || !aiConfigured} onClick={generatePrepSheet}>
                  {prepBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
                  {prepBusy ? t("Готуємо картку…", "Generating Prep Sheet…") : t("Згенерувати Prep Sheet", "Generate Prep Sheet")}
                </Button>
              </div>
            </CardHeader>
            {!hasJob && (
              <CardContent>
                <p className="text-sm text-muted-foreground">{t("Оберіть вакансію або вставте опис у верхній панелі.", "Select a job or paste a JD in the top bar.")}</p>
              </CardContent>
            )}
          </Card>

          {sheet && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="border-primary/30">
                  <CardHeader><CardTitle className="text-base">{t("Самопрезентація на 90 секунд («Розкажіть про себе»)", "90-Second Pitch (Tell Me About Yourself)")}</CardTitle></CardHeader>
                  <CardContent><p className="whitespace-pre-wrap text-sm leading-7">{sheet.pitch90Seconds}</p></CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">{t("Бриф по компанії перед розмовою", "Pre-Interview Company Brief")}</CardTitle></CardHeader>
                  <CardContent className="space-y-2.5 text-sm">
                    <p><strong>{t("Продукт і модель:", "Product & Model:")}</strong> {sheet.companyBrief.productAndModel}</p>
                    <p><strong>{t("Фокус команди:", "Team Focus:")}</strong> {sheet.companyBrief.likelyTeamFocus}</p>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">{t("Що перевірити перед дзвінком:", "Check before the call:")}</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                        {sheet.companyBrief.thingsToResearch.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {sheet.resumeRedFlags.length > 0 && (
                <Card className="border-amber-500/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <AlertTriangleIcon className="size-4 text-amber-500" />
                      {t("Складні питання та «червоні прапорці» у резюме", "Resume Red Flags & Tough Questions")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2">
                    {sheet.resumeRedFlags.map((rf, idx) => (
                      <div key={idx} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-5">
                        <p className="font-semibold text-foreground">{rf.flag}</p>
                        <p className="mt-1 italic text-muted-foreground">«{rf.likelyQuestion}»</p>
                        <p className="mt-1.5 text-foreground"><strong>{t("Як відповісти:", "How to handle:")}</strong> {rf.howToAnswer}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle className="text-base">{t("Топ імовірних питань на співбесіді", "Top Probable Interview Questions")}</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {sheet.topQuestions.map((q, idx) => (
                    <div key={idx} className="rounded-xl border border-border p-3.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">{idx + 1}. {q.question}</p>
                        <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{q.category}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground"><strong>{t("Що перевіряють:", "What they test:")}</strong> {q.whatInterviewerTests}</p>
                      <p className="mt-1 text-xs text-foreground"><strong>{t("Вектор відповіді:", "Answer angle:")}</strong> {q.answerAngle}</p>
                      {q.matchedCaseTitle && (
                        <p className="mt-1.5 text-xs font-medium text-primary">
                          {t("Рекомендований кейс із Банку:", "Matched Case Bank story:")} {q.matchedCaseTitle}
                        </p>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">{t("5 сильних питань інтерв’юеру / Hiring Manager", "5 Smart Questions to Ask")}</CardTitle></CardHeader>
                <CardContent className="space-y-2.5">
                  {sheet.questionsToAsk.map((q, idx) => (
                    <div key={idx} className="rounded-lg bg-muted/60 p-3 text-sm">
                      <p className="font-medium">{q.question}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{q.whySmart}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Text AI Mock Interviewer */}
      {subTab === "mock" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("Текстовий AI Mock Interviewer (5-осьова STAR-рубрика)", "Text AI Mock Interviewer (5-Axis STAR Rubric)")}</CardTitle>
              <CardDescription>
                {t(
                  "Пройдіть 5 прогресивних питань під обрану роль. Кожна відповідь оцінюється за критеріями S / A / R / Чіткість / Без «води» + уточнююче питання.",
                  "Practice 5 role-tailored questions. Each answer is scored on S / A / R / Clarity / No-Fluff + a probing follow-up.",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              {([
                ["hr_screening", t("HR-скрінінг", "HR Screening")],
                ["behavioral_star", t("Поведінкове (STAR)", "Behavioral (STAR)")],
                ["technical", t("Технічне / Доменне", "Technical / Domain")],
              ] as const).map(([type, label]) => (
                <Button key={type} size="sm" variant={mockType === type ? "default" : "outline"} onClick={() => setMockType(type)}>
                  {label}
                </Button>
              ))}
              <Button disabled={mockBusy || !aiConfigured} onClick={startMock}>
                {mockBusy ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
                {t("Почати нову сесію", "Start New Session")}
              </Button>
            </CardContent>
          </Card>

          {activeSession && (
            <div className="space-y-4">
              {activeSession.summaryFeedback && (
                <Card className="border-emerald-500/30 bg-emerald-500/5">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CheckCircle2Icon className="size-4 text-emerald-600" />
                      {t("Підсумок співбесіди:", "Interview Readiness Summary:")} {activeSession.summaryFeedback.overallScore}/100
                    </CardTitle>
                    <CardDescription>{activeSession.summaryFeedback.readinessVerdict}</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-2 text-xs leading-5">
                    <div>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-300">{t("Сильні сторони", "Strengths")}</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">{activeSession.summaryFeedback.topStrengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-700 dark:text-amber-300">{t("Що покращити в першу чергу", "Priority Fixes")}</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">{activeSession.summaryFeedback.priorityFixes.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeSession.turns.map((turn, idx) => {
                const isCurrent = idx === nextUnansweredIndex;
                const isLocked = nextUnansweredIndex !== -1 && idx > nextUnansweredIndex;
                if (isLocked) return null;
                return (
                  <Card key={idx} className={isCurrent ? "border-primary/40" : ""}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        {t("Питання", "Question")} {idx + 1} / {activeSession.turns.length} · <span className="font-normal text-muted-foreground">{turn.category}</span>
                      </CardTitle>
                      <p className="text-base font-medium text-foreground">{turn.question}</p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {turn.answer ? (
                        <>
                          <div className="rounded-lg bg-muted p-3 text-sm">
                            <p className="text-xs font-semibold text-muted-foreground">{t("Ваша відповідь:", "Your answer:")}</p>
                            <p className="mt-1 whitespace-pre-wrap leading-6">{turn.answer}</p>
                          </div>
                          {turn.evaluation && (
                            <div className="space-y-3 rounded-xl border border-border p-3.5 text-xs">
                              <div className="grid grid-cols-5 gap-2 text-center">
                                {[
                                  ["S (Situation)", turn.evaluation.situationScore],
                                  ["T/A (Action)", turn.evaluation.actionScore],
                                  ["R (Result)", turn.evaluation.resultScore],
                                  [t("Чіткість", "Clarity"), turn.evaluation.clarityScore],
                                  [t("Без води", "No Fluff"), turn.evaluation.noFluffScore],
                                ].map(([lbl, score]) => (
                                  <div key={String(lbl)} className="rounded-lg bg-muted/60 p-2">
                                    <p className="text-[10px] text-muted-foreground">{lbl}</p>
                                    <p className="mt-0.5 text-base font-bold text-primary">{score}/5</p>
                                  </div>
                                ))}
                              </div>
                              <div className="grid gap-2 md:grid-cols-2">
                                <div>
                                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">{t("Вдалося:", "What worked:")}</p>
                                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">{turn.evaluation.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                                </div>
                                <div>
                                  <p className="font-semibold text-amber-700 dark:text-amber-400">{t("Покращити:", "To improve:")}</p>
                                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">{turn.evaluation.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                                </div>
                              </div>
                              <div className="rounded-lg bg-primary/5 p-2.5">
                                <p className="font-semibold text-primary">{t("Сильніша версія вашої відповіді:", "Tighter version of your answer:")}</p>
                                <p className="mt-1 leading-5 text-foreground">{turn.evaluation.strongerVersion}</p>
                              </div>
                              {turn.followUpQuestion && (
                                <p className="text-muted-foreground">
                                  <strong>{t("Ймовірне уточнююче питання (follow-up):", "Likely follow-up probe:")}</strong> {turn.followUpQuestion}
                                </p>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-3">
                          <textarea
                            rows={5}
                            className="w-full rounded-lg border border-input bg-background p-3 text-sm leading-6"
                            value={answerDraft}
                            onChange={e => setAnswerDraft(e.target.value)}
                            placeholder={t(
                              "Відповідайте як на реальній співбесіді: Ситуація → що саме зробили ВИ → який результат отримали…",
                              "Answer as in a real interview: Situation → what YOU personally did → observable Result…",
                            )}
                          />
                          <Button disabled={mockBusy || answerDraft.trim().length < 10} onClick={() => void submitTurn(idx)}>
                            {mockBusy ? <LoaderCircleIcon className="animate-spin" /> : <SendIcon />}
                            {mockBusy ? t("Оцінюємо за STAR…", "Scoring with STAR rubric…") : t("Надіслати відповідь на оцінку", "Submit Answer for STAR Score")}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {sessions.length > 1 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">{t("Попередні сесії", "Previous Sessions")}</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {sessions.slice(0, 6).map(s => (
                  <Button key={s.id} size="sm" variant={activeSession?.id === s.id ? "default" : "outline"} onClick={() => setActiveSession(s)}>
                    {s.roleTitle.slice(0, 28)} · {s.overallScore != null ? `${s.overallScore}/100` : t("у процесі", "active")}
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Sub-tab 3: Universal STAR Case Bank */}
      {subTab === "cases" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {t(
                "Реальні робочі історії STAR для будь-якої IT-ролі. Автоматично підтягуються в Interview Prep, Cover Letter і Bullet Rewriter.",
                "Real STAR stories for any IT role. Automatically reused in Interview Prep, Cover Letters, and Bullet Rewriter.",
              )}
            </p>
            <Button size="sm" onClick={() => setCaseFormOpen(v => !v)}>
              <PlusIcon />
              {t("Додати STAR-кейс", "Add STAR Case")}
            </Button>
          </div>

          {caseFormOpen && (
            <form onSubmit={saveCase} className="space-y-3 rounded-xl border border-border bg-card p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium">
                  {t("Коротка назва кейсу", "Case title")}
                  <Input required minLength={3} value={caseTitle} onChange={e => setCaseTitle(e.target.value)} placeholder={t("Напр. Оптимізація повільного API чекауту", "e.g. Optimized checkout API latency")} />
                </label>
                <label className="grid gap-1 text-xs font-medium">
                  {t("Категорія", "Category")}
                  <select className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={caseCategory} onChange={e => setCaseCategory(e.target.value as HrCaseCategory)}>
                    {universalCaseCategories.map(cat => (
                      <option key={cat} value={cat}>{t(...caseCategoryLabels[cat])}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="grid gap-1 text-xs font-medium">
                {t("Situation — контекст і проблема", "Situation — context & problem")}
                <textarea required minLength={10} rows={2} className="w-full rounded-lg border border-input bg-background p-2.5 text-sm" value={caseSituation} onChange={e => setCaseSituation(e.target.value)} />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Action — що особисто зробили ви", "Action — what you personally did")}
                <textarea required minLength={10} rows={3} className="w-full rounded-lg border border-input bg-background p-2.5 text-sm" value={caseAction} onChange={e => setCaseAction(e.target.value)} />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Result — результат (цифри або якісна зміна)", "Result — outcome (metrics or qualitative impact)")}
                <textarea required minLength={3} rows={2} className="w-full rounded-lg border border-input bg-background p-2.5 text-sm" value={caseResult} onChange={e => setCaseResult(e.target.value)} />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {t("Теги (через кому)", "Tags (comma-separated)")}
                <Input value={caseKeywords} onChange={e => setCaseKeywords(e.target.value)} placeholder="React, SQL, Architecture, Ownership" />
              </label>
              <div className="flex gap-2">
                <Button type="submit" disabled={caseBusy}>{caseBusy && <LoaderCircleIcon className="animate-spin" />}{t("Зберегти", "Save")}</Button>
                <Button type="button" variant="outline" onClick={() => setCaseFormOpen(false)}>{t("Скасувати", "Cancel")}</Button>
              </div>
            </form>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {cases.map(item => (
              <Card key={item.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">{item.title}</CardTitle>
                      <CardDescription className="text-xs">{t(...caseCategoryLabels[item.category])}</CardDescription>
                    </div>
                    <Button size="sm" variant="ghost" disabled={caseBusy} onClick={() => void deleteCase(item.id)}>
                      <Trash2Icon className="size-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs leading-5 text-muted-foreground">
                  <p><strong className="text-foreground">S:</strong> {item.situation}</p>
                  <p><strong className="text-foreground">A:</strong> {item.action}</p>
                  <p><strong className="text-foreground">R:</strong> {item.result}</p>
                  {item.keywords.length > 0 && <p className="pt-1 text-primary">{item.keywords.join(" · ")}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
