"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { HrSubmissionPanel, type SavedTailoredCopy } from "./hr-submission-panel";
import { HrTailorPanel } from "./hr-tailor-panel";
import { HrResumeAuditPanel } from "./hr-resume-audit";
import { CopyIcon, LoaderCircleIcon, PlusIcon } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { caseCategories, type HrCaseInput, type HrUserCase } from "@/features/hr-agent/cases";
import type { HrJobXray, HrPrescreenAnswer } from "@/features/hr-agent/recruiting";
import type { HrAgentContext } from "@/features/hr-agent/types";
import type { HrAgentLanguage } from "@/features/hr-agent/i18n";

const fieldClass = "grid min-w-0 gap-2 text-sm font-medium text-foreground";
const textareaClass = "w-full min-w-0 rounded-lg border border-border bg-card p-3 text-sm font-normal leading-6 outline-none focus:border-ring focus:ring-2 focus:ring-ring/25 disabled:opacity-50";
const selectClass = "min-h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-3 pe-8 text-sm text-foreground dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const emptyCase: HrCaseInput = { title: "", category: "bug_prevention", situation: "", action: "", result: "", keywords: [] };
const categories: Record<HrCaseInput["category"], [string, string]> = {
  bug_prevention: ["Запобігання помилкам", "Bug prevention"], api_backend: ["API та бекенд", "API and backend"], mobile: ["Мобільні застосунки", "Mobile applications"],
  process_leadership: ["Процеси та лідерство", "Process and leadership"], test_automation: ["Автоматизація та інструменти", "Automation and tools"],
};

async function recruitingRequest(url: string, language: HrAgentLanguage, method = "GET", body?: unknown) {
  const response = await fetch(`${url}?language=${language}`, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || (language === "uk" ? "Не вдалося виконати запит. Повторіть спробу." : "The request failed. Please retry."));
  return data;
}

function EvidenceQuote({ text, label }: { text: string; label: string }) {
  return <blockquote className="mt-3 border-l-2 border-border pl-3 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]"><span className="font-semibold">{label}: </span>«{text}»</blockquote>;
}

function AnswerText({ title, text, language }: { title: string; text: string; language: HrAgentLanguage }) {
  const [notice, setNotice] = useState("");
  return <div className="min-w-0 space-y-3 rounded-xl border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">{title}</h4><Button variant="outline" size="sm" disabled={!text.trim()} onClick={async () => { try { await navigator.clipboard.writeText(text); setNotice(language === "uk" ? "Скопійовано" : "Copied"); } catch { setNotice(language === "uk" ? "Виділіть і скопіюйте текст вручну." : "Select and copy the text manually."); } }}><CopyIcon />{language === "uk" ? "Копіювати" : "Copy"}</Button></div><p className="whitespace-pre-wrap text-sm leading-7 text-foreground [overflow-wrap:anywhere]">{text}</p>{notice && <p role="status" className="text-xs text-muted-foreground">{notice}</p>}</div>;
}

export function HrRecruitingWorkspace({ resume, selectedVacancyId, externalVacancyText, draftLanguage, aiConfigured, loading, onRecorded }: {
  resume: HrAgentContext["resume"]; selectedVacancyId?: string; externalVacancyText?: string; draftLanguage: HrAgentLanguage; aiConfigured: boolean; loading: boolean; onRecorded?: () => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "en" ? en : uk;
  const [savedCopy, setSavedCopy] = useState<{ key: string; value: SavedTailoredCopy } | null>(null);
  const copyKey = JSON.stringify([selectedVacancyId, selectedVacancyId ? "" : externalVacancyText?.trim(), resume?.id, resume?.source, resume?.updatedAt]);
  const [step, setStep] = useState(0);
  const [cases, setCases] = useState<HrUserCase[]>([]);
  const caseRevision = useRef(0);
  const caseRequestId = useRef(0);
  const [casesLoaded, setCasesLoaded] = useState(false);
  const [casesErrorState, setCasesErrorState] = useState<{ language: HrAgentLanguage; text: string } | null>(null);
  const casesError = casesErrorState?.language === language ? casesErrorState.text : "";
  const setCasesError = useCallback((text: string) => setCasesErrorState({ language, text }), [language]);
  const [form, setForm] = useState<HrCaseInput>({ ...emptyCase });
  const [keywords, setKeywords] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState<"xray" | "case" | "answer" | null>(null);
  const [errorState, setErrorState] = useState<{ language: HrAgentLanguage; text: string } | null>(null);
  const [noticeState, setNoticeState] = useState<{ language: HrAgentLanguage; text: string } | null>(null);
  const error = errorState?.language === language ? errorState.text : "";
  const notice = noticeState?.language === language ? noticeState.text : "";
  const setError = (text: string) => setErrorState({ language, text });
  const setNotice = (text: string) => setNoticeState({ language, text });
  const [analysisState, setAnalysis] = useState<{ key: string; value: HrJobXray } | null>(null);
  const [answerState, setAnswer] = useState<{ key: string; value: HrPrescreenAnswer } | null>(null);
  const sourceKey = JSON.stringify([selectedVacancyId, selectedVacancyId ? "" : externalVacancyText?.trim(), resume?.id, resume?.source, resume?.updatedAt, language]);
  const caseVersions = cases.map(item => [item.id, item.updatedAt]);
  const reviewsKey = JSON.stringify([sourceKey, caseVersions]);
  const answerKey = JSON.stringify([sourceKey, draftLanguage, question.trim(), selectedCaseIds, caseVersions]);
  const analysis = analysisState?.key === sourceKey ? analysisState.value : null;
  const answer = answerState?.key === answerKey ? answerState.value : null;
  const hasJob = !!selectedVacancyId || (externalVacancyText?.trim().length ?? 0) >= 40;
  const jobInput = { selectedVacancyId: selectedVacancyId || undefined, externalVacancyText: selectedVacancyId ? undefined : externalVacancyText?.trim(), resumeId: resume?.source === "uploaded" ? resume.id : undefined, resumeBuilderDocumentId: resume?.source === "builder" ? resume.builderDocumentId || undefined : undefined, language };

  useEffect(() => {
    let cancelled = false;
    const revision = caseRevision.current;
    const requestId = ++caseRequestId.current;
    recruitingRequest("/api/hr-agent/cases", language).then(data => {
      if (!cancelled && revision === caseRevision.current && requestId === caseRequestId.current) { setCases(data.cases); setSelectedCaseIds(ids => ids.filter(id => data.cases.some((item: HrUserCase) => item.id === id))); setCasesLoaded(true); setCasesError(""); }
    }).catch(error => { if (!cancelled && revision === caseRevision.current && requestId === caseRequestId.current) { setCasesError(error instanceof Error ? error.message : "Error"); setCasesLoaded(false); } });
    return () => { cancelled = true; };
  }, [language, setCasesError]);

  async function loadCases() {
    const revision = caseRevision.current;
    const requestId = ++caseRequestId.current;
    setCasesError("");
    try { const data = await recruitingRequest("/api/hr-agent/cases", language); if (revision === caseRevision.current && requestId === caseRequestId.current) { setCases(data.cases); setSelectedCaseIds(ids => ids.filter(id => data.cases.some((item: HrUserCase) => item.id === id))); setCasesLoaded(true); } }
    catch (error) { if (revision === caseRevision.current && requestId === caseRequestId.current) setCasesError(error instanceof Error ? error.message : t("Помилка завантаження кейсів.", "Could not load cases.")); }
  }
  async function analyze() {
    setBusy("xray"); setError(""); setNotice(""); setAnswer(null); setAnalysis(null);
    try {
      const data = await recruitingRequest("/api/hr-agent/xray", language, "POST", jobInput);
      if (resume && data.analysis.resume?.id !== resume.id) throw new Error(t("Результат стосується іншого резюме. Оновіть дані та повторіть аналіз.", "The result belongs to a different resume. Refresh the sources and analyze again."));
      setAnalysis({ key: sourceKey, value: data.analysis });
    }
    catch (error) { setError(error instanceof Error ? error.message : t("Помилка аналізу.", "Analysis failed.")); }
    finally { setBusy(null); }
  }
  function startCase(item?: HrUserCase) {
    setEditId(item?.id || null); setForm(item ? { title: item.title, category: item.category, situation: item.situation, action: item.action, result: item.result, keywords: item.keywords } : { ...emptyCase });
    setKeywords(item?.keywords.join(", ") || ""); setFormOpen(true); setError(""); setNotice("");
  }
  async function saveCase(event: FormEvent) {
    event.preventDefault(); setBusy("case"); setError(""); setNotice("");
    try {
      const data = await recruitingRequest(editId ? `/api/hr-agent/cases/${editId}` : "/api/hr-agent/cases", language, editId ? "PATCH" : "POST", { ...form, keywords: keywords.split(",").map(item => item.trim()).filter(Boolean) });
      caseRevision.current++; setCases(items => [data.case, ...items.filter(item => item.id !== data.case.id)]); setAnswer(null);
      await loadCases(); setFormOpen(false); setEditId(null); setNotice(t("Кейс збережено. Його можна використати для відповідей.", "Case saved. You can now use it in answers."));
    } catch (error) { setError(error instanceof Error ? error.message : t("Не вдалося зберегти кейс.", "Could not save the case.")); }
    finally { setBusy(null); }
  }
  async function removeCase(id: string) {
    setBusy("case"); setError(""); setNotice("");
    try { await recruitingRequest(`/api/hr-agent/cases/${id}`, language, "DELETE"); caseRevision.current++; setCases(items => items.filter(item => item.id !== id)); setAnswer(null); setSelectedCaseIds(ids => ids.filter(value => value !== id)); await loadCases(); setDeleteId(null); if (editId === id) setFormOpen(false); }
    catch (error) { setError(error instanceof Error ? error.message : t("Не вдалося видалити кейс.", "Could not delete the case.")); }
    finally { setBusy(null); }
  }
  async function generateAnswer() {
    setBusy("answer"); setError(""); setNotice(""); setAnswer(null);
    try { const data = await recruitingRequest("/api/hr-agent/prescreen", language, "POST", { ...jobInput, question: question.trim(), caseIds: selectedCaseIds, draftLanguage }); setAnswer({ key: answerKey, value: data.answer }); }
    catch (error) { setError(error instanceof Error ? error.message : t("Не вдалося підготувати відповідь.", "Could not prepare the answer.")); }
    finally { setBusy(null); }
  }

  return <section aria-label={t("Робота з вакансією", "Job workspace")} className="space-y-5 rounded-2xl border border-primary/30 bg-primary/10 p-4 sm:p-6">
    <header className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wider text-primary">{t("Від вимог до конкретної відповіді", "From requirements to a concrete answer")}</p><h2 className="text-xl font-semibold text-foreground">{t("Робота з вакансією", "Job workspace")}</h2><p className="max-w-prose text-sm leading-6 text-muted-foreground">{t("Використовуємо вакансію з блоку 03 і вибране резюме. Спочатку відділяємо вимоги від припущень, потім будуємо відповідь на вашому реальному кейсі.", "Uses the job in section 03 and your selected resume. Separate requirements from assumptions, then build an answer from your real experience.")}</p></header>
    <p className="max-w-prose text-xs leading-5 text-muted-foreground">{t("Рентген передає AI вакансію й вибране резюме. Для відповіді також передаються потрібні збережені кейси. Збереження історій працює без AI.", "Job X-Ray sends the job and selected resume to AI. Answer generation also sends the relevant saved cases. Saving stories works without AI.")}</p>
    <div role="tablist" aria-label={t("Кроки роботи з вакансією", "Job workspace steps")} className="flex flex-wrap gap-2">{[{ index: 0, label: t("1 · Рентген вакансії", "1 · Job X-Ray") }, { index: 3, label: t("2 · Аудит резюме", "2 · Resume audit") }, { index: 4, label: t("3 · Адаптація резюме", "3 · Resume tailoring") }, { index: 1, label: t("4 · Банк кейсів", "4 · Case bank") }, { index: 2, label: t("5 · Пре-скринінг", "5 · Pre-screening") }, { index: 5, label: t("6 · Відгук у трекер", "6 · Record submission") }].map(({ label, index }) => <Button key={index} role="tab" className="h-auto min-h-10 min-w-0 max-w-full whitespace-normal text-left" id={`recruiting-tab-${index}`} aria-controls={`recruiting-panel-${index}`} aria-selected={step === index} variant={step === index ? "default" : "outline"} onClick={() => { setStep(index); setError(""); setNotice(""); }}>{label}{index === 1 && casesLoaded ? ` (${cases.length})` : ""}</Button>)}</div>
    {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-red-800 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-success p-3 text-sm text-success-foreground">{notice}</p>}
    {casesError && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-warning p-3 text-sm text-warning-foreground"><p>{casesError}</p><Button variant="outline" size="sm" onClick={loadCases}>{t("Повторити завантаження кейсів", "Reload cases")}</Button></div>}
    <div role="tabpanel" id="recruiting-panel-3" aria-labelledby="recruiting-tab-3" hidden={step !== 3}>
      <HrResumeAuditPanel input={jobInput} sourceKey={reviewsKey} ready={hasJob && !!resume} loading={loading || !!busy} />
    </div>
    <div role="tabpanel" id="recruiting-panel-4" aria-labelledby="recruiting-tab-4" hidden={step !== 4}>
      <HrTailorPanel input={jobInput} sourceKey={reviewsKey} ready={hasJob && !!resume} loading={loading || !!busy} aiConfigured={aiConfigured} cases={cases} draftLanguage={draftLanguage} onSaved={value => setSavedCopy({ key: copyKey, value })} onTrack={() => setStep(5)} />
    </div>
    {step !== 3 && step !== 4 && step !== 5 && <div role="tabpanel" id={`recruiting-panel-${step}`} aria-labelledby={`recruiting-tab-${step}`} className="space-y-4">
      {step === 0 && <>
        {!aiConfigured && <p className="text-sm text-warning-foreground">{t("Для Рентгену потрібне налаштоване AI. Банк кейсів працює без AI.", "Job X-Ray requires configured AI. The case bank works without AI.")}</p>}
        {!hasJob && <p className="text-sm text-muted-foreground">{t("Оберіть вакансію з бази або вставте її повний опис (від 40 символів) у блоці 03.", "Select a saved job or paste its full description (at least 40 characters) in section 03.")}</p>}
        <Button disabled={!!busy || loading || !hasJob || !aiConfigured} onClick={analyze}>{busy === "xray" && <LoaderCircleIcon className="animate-spin" />}{busy === "xray" ? t("Розбираємо вимоги…", "Analyzing requirements…") : analysis ? t("Оновити Рентген", "Refresh X-Ray") : t("Розібрати вакансію", "Analyze job")}</Button>
        {analysis && <>
          {!!analysis.activeSkills?.length && <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Активні HR-скіли", "Active HR skills")}{analysis.detectedSeniority && analysis.detectedSeniority !== "unspecified" ? ` · ${analysis.detectedSeniority.replace("_", "/")}` : ""}</p><div className="mt-2 flex flex-wrap gap-2">{analysis.activeSkills.map(skill => <span key={skill.id} title={skill.reason} className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{skill.id} · {skill.title}</span>)}</div></div>}
          <div className="rounded-xl border border-primary/30 bg-card p-4"><p className="text-xs font-semibold uppercase text-primary">{t("Висновок для наступного кроку", "Next-step assessment")}</p><h3 className="mt-2 font-semibold">{analysis.verdict === "worth_reviewing" ? t("Варто розглянути відгук", "Worth reviewing for an application") : t("Потрібно уточнити вимоги", "Clarify requirements first")}</h3><p className="mt-2 text-sm leading-6 text-foreground">{analysis.summary}</p><p className="mt-3 text-xs text-muted-foreground">{t("Це план перевірки вимог, а не прогноз оферу чи рішення ATS.", "This is a requirements review plan, not an offer prediction or an ATS decision.")}</p></div>
          <Card><CardHeader><CardTitle>{t("Обов’язкові вимоги", "Mandatory requirements")}</CardTitle></CardHeader><CardContent className="grid gap-3 lg:grid-cols-2">{!analysis.knockoutFactors.length && <p className="max-w-prose text-sm text-muted-foreground lg:col-span-2">{t("Прямих умов автоматичного відсіву не підтверджено. Це не гарантує відсутності додаткових питань у формі.", "No explicit knockout conditions were confirmed. The application form may still contain additional questions.")}</p>}{analysis.knockoutFactors.map((item, i) => <div key={i} className="rounded-xl border bg-muted p-4"><p className="font-medium">{item.requirement}</p><p className={`mt-2 text-xs font-semibold ${item.candidateStatus === "supported" ? "text-success-foreground" : "text-warning-foreground"}`}>{item.candidateStatus === "supported" ? t("Є підтвердження у резюме", "Supported by the resume") : t("Відповідність не підтверджена — уточніть", "Not confirmed — clarify")}</p><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.note}</p><EvidenceQuote label={t("У вакансії", "Job source")} text={item.evidence} /></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>{t("Можливі потреби команди", "Possible team needs")}</CardTitle></CardHeader><CardContent className="grid gap-3 lg:grid-cols-2"><p className="max-w-prose text-xs leading-5 text-muted-foreground lg:col-span-2">{t("Гіпотези за формулюваннями вакансії. Причини відкриття позиції та поведінка попереднього працівника нам невідомі.", "Hypotheses based on the wording of the job. We do not know why the role opened or how a previous employee worked.")}</p>{analysis.hiddenPains.map((item, i) => <div key={i} className="rounded-xl bg-warning p-4"><p className="font-medium">{item.hypothesis}</p><p className="mt-2 text-sm leading-6">{t("Як перевірити на розмові", "How to verify in conversation")}: {item.verifyQuestion}</p><EvidenceQuote label={t("Підстава", "Evidence")} text={item.evidence} /></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>{t("Картка критеріїв", "Criteria scorecard")}</CardTitle></CardHeader><CardContent className="grid gap-3 lg:grid-cols-2"><p className="max-w-prose text-xs leading-5 text-muted-foreground lg:col-span-2">{t("Ваги — внутрішній пріоритет підготовки, а не справжня оцінка роботодавця. Відсутність згадки у резюме не означає відсутність досвіду.", "Weights are internal preparation priorities, not the employer’s actual scoring. An absent resume mention does not prove a lack of experience.")}</p>{analysis.criteria.map((item, i) => <div key={i} className="rounded-xl border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><h4 className="font-medium">{item.criterion}</h4><span className="rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">{item.priority === "must" ? t("Основне", "Must-have") : item.priority === "secondary" ? t("Додаткове", "Secondary") : t("Буде плюсом", "Nice-to-have")} · {item.weight}%</span></div><p className="mt-2 text-xs text-muted-foreground">{item.candidateStatus === "supported" ? t("Знайдено підтвердження", "Evidence found") : item.candidateStatus === "not_demonstrated" ? t("Не продемонстровано у резюме", "Not demonstrated in the resume") : t("Недостатньо даних", "Insufficient information")}</p><EvidenceQuote label={t("Вакансія", "Job")} text={item.evidence} />{item.candidateEvidence && <EvidenceQuote label={t("Резюме", "Resume")} text={item.candidateEvidence} />}</div>)}</CardContent></Card>
          {!!analysis.positioning.length && <Card><CardHeader><CardTitle>{t("На чому зробити акцент", "What to emphasize")}</CardTitle></CardHeader><CardContent className="grid gap-3 lg:grid-cols-2">{analysis.positioning.map((item, i) => <div key={i} className="rounded-xl bg-muted p-4"><p className="text-sm leading-6">{item.advice}</p><EvidenceQuote label={t("Вакансія", "Job")} text={item.vacancyEvidence} /><EvidenceQuote label={t("Резюме", "Resume")} text={item.resumeEvidence} /></div>)}</CardContent></Card>}
          {analysis.warnings.map((warning, i) => <p key={i} className="text-xs leading-5 text-warning-foreground">{warning}</p>)}
          <p className="text-xs text-muted-foreground">{t("Джерело резюме", "Resume source")}: {analysis.resume ? resume?.title : t("Не надано", "Not provided")} · {new Date(analysis.generatedAt).toLocaleString(language === "uk" ? "uk-UA" : "en-GB")}</p>
          <Button variant="outline" onClick={() => setStep(3)}>{t("Перевірити докази у резюме", "Check resume evidence")}</Button>
          <Button variant="outline" onClick={() => setStep(cases.length ? 2 : 1)}>{cases.length ? t("Перейти до відповіді", "Prepare an answer") : t("Додати реальний кейс", "Add a real case")}</Button>
        </>}
      </>}
      {step === 1 && <>
        <p className="text-sm leading-6 text-muted-foreground">{t("Збережіть робочу ситуацію, яку можете пояснити на співбесіді: що сталося, що особисто зробили, що змінилося. Цифри не обов’язкові. Не додавайте вигаданих результатів або конфіденційних даних.", "Save a work situation you can explain in an interview: what happened, what you personally did, and what changed. Numbers are optional. Do not add invented outcomes or confidential details.")}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!!busy || !casesLoaded} onClick={() => startCase()}><PlusIcon />{t("Новий кейс", "New case")}</Button><Button variant="ghost" disabled={!!busy} onClick={() => { setAnswer(null); void loadCases(); }}>{t("Оновити список", "Refresh list")}</Button></div>
        {!casesLoaded && !casesError && <p role="status" className="text-sm">{t("Завантаження кейсів…", "Loading cases…")}</p>}
        {casesLoaded && !cases.length && !formOpen && <div className="rounded-xl border border-dashed bg-card p-6 text-sm leading-6 text-muted-foreground">{t("Банк поки порожній. Почніть з однієї реальної історії — без неї агент не вигадуватиме приклад для відповіді.", "Your case bank is empty. Start with one real story. Without it, the agent will not invent an example for your answer.")}</div>}
        {formOpen && <form onSubmit={saveCase} className="space-y-4 rounded-xl border bg-card p-4"><h3 className="font-semibold">{editId ? t("Редагувати кейс", "Edit case") : t("Новий реальний кейс", "New real case")}</h3><div className="grid gap-4 md:grid-cols-2"><label className={fieldClass}>{t("Коротка назва", "Short title")}<Input required minLength={3} maxLength={160} value={form.title} disabled={!!busy} onChange={event => setForm({ ...form, title: event.target.value })} placeholder={t("Наприклад: перевірка розрахунків до появи API", "For example: checking calculations before the API was available")} /></label><label className={fieldClass}>{t("Категорія", "Category")}<select className={selectClass} value={form.category} disabled={!!busy} onChange={event => setForm({ ...form, category: event.target.value as HrCaseInput["category"] })}>{caseCategories.map(category => <option key={category} value={category}>{t(...categories[category])}</option>)}</select></label></div>
          <label className={fieldClass}>{t("Ситуація — контекст і проблема", "Situation — context and problem")}<textarea className={textareaClass} rows={3} required minLength={10} maxLength={5000} value={form.situation} disabled={!!busy} onChange={event => setForm({ ...form, situation: event.target.value })} placeholder={t("Що потрібно було перевірити? Яке обмеження або проблема виникли?", "What needed checking? What problem or constraint did you face?")} /></label>
          <label className={fieldClass}>{t("Дія — що саме зробили ви", "Action — what you personally did")}<textarea className={textareaClass} rows={4} required minLength={10} maxLength={5000} value={form.action} disabled={!!busy} onChange={event => setForm({ ...form, action: event.target.value })} placeholder={t("Опишіть власні кроки, перевірки та використані інструменти. Відділіть свою роботу від роботи команди.", "Describe your own steps, checks and tools. Separate your work from the team's contribution.")} /></label>
          <label className={fieldClass}>{t("Результат — що відбулося після ваших дій", "Result — what happened after your actions")}<textarea className={textareaClass} rows={3} required minLength={3} maxLength={3000} value={form.result} disabled={!!busy} onChange={event => setForm({ ...form, result: event.target.value })} placeholder={t("Вкажіть відомий результат. Якщо немає вимірювань, опишіть якісну зміну без вигаданих відсотків.", "State the known outcome. If you have no measurements, describe the qualitative change without invented percentages.")} /></label>
          <label className={fieldClass}>{t("Теги через кому — до 20", "Comma-separated tags — up to 20")}<Input maxLength={1200} value={keywords} disabled={!!busy} onChange={event => setKeywords(event.target.value)} placeholder="API, SQL, Postman" /></label>
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!!busy}>{busy === "case" && <LoaderCircleIcon className="animate-spin" />}{t("Зберегти кейс", "Save case")}</Button><Button type="button" variant="outline" disabled={!!busy} onClick={() => setFormOpen(false)}>{t("Скасувати", "Cancel")}</Button></div>
        </form>}
        {cases.map(item => <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold [overflow-wrap:anywhere]">{item.title}</h3><span className="text-xs text-muted-foreground">{t(...categories[item.category])}</span></div><dl className="grid gap-3 text-sm leading-6"><div><dt className="font-medium">{t("Ситуація", "Situation")}</dt><dd className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{item.situation}</dd></div><div><dt className="font-medium">{t("Мої дії", "My actions")}</dt><dd className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{item.action}</dd></div><div><dt className="font-medium">{t("Результат", "Result")}</dt><dd className="whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{item.result}</dd></div></dl>{!!item.keywords.length && <p className="text-xs text-primary [overflow-wrap:anywhere]">{item.keywords.join(" · ")}</p>}<div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" disabled={!!busy} onClick={() => startCase(item)}>{t("Редагувати", "Edit")}</Button>{deleteId === item.id ? <><span className="text-xs text-red-800 dark:text-red-300">{t("Видалити цей кейс?", "Delete this case?")}</span><Button variant="destructive" size="sm" disabled={!!busy} onClick={() => removeCase(item.id)}>{t("Так, видалити", "Yes, delete")}</Button><Button variant="outline" size="sm" onClick={() => setDeleteId(null)}>{t("Скасувати", "Cancel")}</Button></> : <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => setDeleteId(item.id)}>{t("Видалити", "Delete")}</Button>}</div></article>)}
      </>}
      {step === 2 && <>
        {!aiConfigured && <p role="status" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">{t("Генерація відповідей потребує налаштованого AI. На цьому сервері він недоступний; ви можете зберігати й редагувати кейси.", "Answer generation requires configured AI. It is unavailable on this server; you can still save and edit cases.")}</p>}
        <p className="text-sm leading-6 text-muted-foreground">{t("Вставте одне запитання з форми відгуку. Агент зіставить його з вимогами вакансії та використає лише збережені факти вашого кейсу.", "Paste one application question. The agent will connect it to the job requirements and use only the saved facts from your case.")}</p>
        <label className={fieldClass}>{t("Запитання роботодавця", "Employer's question")}<textarea className={textareaClass} rows={4} required minLength={3} maxLength={3000} value={question} disabled={!!busy} onChange={event => setQuestion(event.target.value)} placeholder={t("Вставте запитання з Djinni, DOU, LinkedIn або форми компанії…", "Paste a question from Djinni, DOU, LinkedIn or the company's application form…")} /></label>
        <fieldset className="space-y-3 rounded-xl border bg-card p-4"><legend className="px-1 text-sm font-semibold">{t("Який кейс використати? До 3", "Which case should support the answer? Up to 3")}</legend><p className="text-xs leading-5 text-muted-foreground">{t("Не позначайте кейси, якщо хочете автоматичний вибір серед ваших збережених історій. Без релевантного прикладу відповідь не вигадується.", "Leave unchecked to let the agent select from your saved stories. Without a relevant example, it will not invent an answer.")}</p>{cases.map(item => <label key={item.id} className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={selectedCaseIds.includes(item.id)} disabled={!!busy || (!selectedCaseIds.includes(item.id) && selectedCaseIds.length >= 3)} onChange={event => setSelectedCaseIds(ids => event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} className="mt-1" /><span className="min-w-0 [overflow-wrap:anywhere]">{item.title}<span className="block text-xs text-muted-foreground">{item.keywords.join(" · ")}</span></span></label>)}{!cases.length && <p className="text-sm text-warning-foreground">{t("Додайте хоча б один реальний кейс у кроці 4.", "Add at least one real case in step 4.")}</p>}</fieldset>
        <p className="text-xs text-muted-foreground">{t("Мова відповідей", "Answer language")}: {draftLanguage === "en" ? "English" : "Українська"} · {t("змінюється над цим блоком", "change it above this workspace")}</p>
        {(!analysis || analysisState?.key !== sourceKey) && <p className="text-xs text-muted-foreground">{t("Перед генерацією сервер використає актуальний Рентген цієї вакансії. Якщо він ще не готовий, аналіз буде виконано спочатку.", "The server uses this job's current X-Ray. If it is not ready, it will analyze the job first.")}</p>}
        <Button disabled={!!busy || loading || !hasJob || question.trim().length < 3 || !casesLoaded || (cases.length > 0 && !aiConfigured)} onClick={generateAnswer}>{busy === "answer" && <LoaderCircleIcon className="animate-spin" />}{busy === "answer" ? t("Готуємо відповідь за фактами…", "Preparing a grounded answer…") : t("Підготувати коротку й розгорнуту відповіді", "Prepare short and detailed answers")}</Button>
        {answer?.status === "needs_case" && <div role="status" className="space-y-3 rounded-xl bg-warning p-4"><p className="text-sm leading-6 text-warning-foreground">{answer.reason || t("Недостатньо підтверджених фактів. Додайте або уточніть реальний кейс.", "There are not enough supported facts. Add or refine a real case.")}</p><Button variant="outline" onClick={() => { setStep(1); startCase(); }}>{t("Додати кейс", "Add a case")}</Button></div>}
        {answer?.status === "ready" && <>
          <div className="grid min-w-0 gap-4 lg:grid-cols-2"><AnswerText title={t("Коротка відповідь", "Short answer")} text={answer.shortAnswer} language={language} /><AnswerText title={t("Розгорнута відповідь", "Detailed answer")} text={answer.longAnswer} language={language} /></div>
          <details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer text-sm font-semibold">{t("Звідки взято факти", "Where the facts came from")}</summary><div className="mt-3 space-y-3">{answer.evidence.map((item, i) => <div key={i}><p className="text-xs font-medium">{cases.find(value => value.id === item.caseId)?.title || t("Збережений кейс", "Saved case")} · {item.field === "situation" ? t("Ситуація", "Situation") : item.field === "action" ? t("Моя дія", "My action") : t("Результат", "Result")}</p><EvidenceQuote label={t("Оригінал", "Original")} text={item.quote} /></div>)}</div></details>
          <Button variant="outline" onClick={() => setStep(5)}>{t("Зафіксувати фінальну відповідь у трекері", "Record the final answer in tracker")}</Button>
          <p className="text-xs leading-5 text-muted-foreground">{t("Перевірте, що відповідь точно описує вашу роль. Збережені кейси та резюме автоматично не змінюються.", "Check that the answer accurately describes your own contribution. Saved cases and your resume are not changed automatically.")}</p>
        </>}
      </>}
    </div>}
    <div role="tabpanel" id="recruiting-panel-5" aria-labelledby="recruiting-tab-5" hidden={step !== 5}><HrSubmissionPanel key={copyKey} resume={resume} selectedVacancyId={selectedVacancyId} externalVacancyText={externalVacancyText} language={language} tailored={savedCopy?.key === copyKey ? savedCopy.value : null} answer={answer} onRecorded={onRecorded} /></div>
  </section>;
}
