"use client";

import { HrPromptError, hrResponse } from "./hr-response";

import Link from "next/link";
import type { HrScreen } from "@/features/hr-agent/review-flow";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRightIcon, CopyIcon, LoaderCircleIcon, UploadIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { hrAgentTranslator, type HrAgentLanguage } from "@/features/hr-agent/i18n";
import { descriptionError } from "@/features/hr-agent/review-flow";
import { formatExperienceBullets } from "@/features/hr-agent/text";
import { normalizeLinkedInUrl, type LinkedInProfileImport } from "@/features/hr-agent/linkedin";
import type { HrAgentContext, HrAgentResult } from "@/features/hr-agent/types";

const fieldClass = "grid min-w-0 gap-2 text-sm font-medium text-foreground";

async function requestJson(url: string, options?: RequestInit, language: HrAgentLanguage = "uk") {
  const t = hrAgentTranslator(language);
  const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}language=${language}`, options);
  return hrResponse(response, language, t("Не вдалося виконати запит."));
}

function DraftText({ title, text, actions, emptyMessage }: { title: string; text: string; actions?: ReactNode; emptyMessage?: string }) {
  const { language } = useLanguage();
  const t = hrAgentTranslator(language);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  return <div className="min-w-0 space-y-2 rounded-xl border border-border bg-muted p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{title}</h3><div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" disabled={!text.trim()} onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); } catch { setError(true); } }}><CopyIcon />{copied ? t("Скопійовано") : t("Копіювати")}</Button>{actions}</div></div>
    <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{text || emptyMessage || t("Недостатньо даних для підготовки тексту.")}</p>
    {error && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{t("Копіювання недоступне. Виділіть текст вручну.")}</p>}
  </div>;
}

export function HrAdditionalTools({ screen, context, loading, load, vacancyId, externalText, draftLanguage, scope, chooseJob }: {
  screen: HrScreen; context: HrAgentContext; loading: boolean; load: () => Promise<boolean>;
  vacancyId?: string; externalText: string; draftLanguage: HrAgentLanguage; scope: string; chooseJob: (id: string) => void;
}) {
  const { language } = useLanguage();
  const t = useMemo(() => hrAgentTranslator(language), [language]);
  const label = (uk: string, en: string) => language === "en" ? en : uk;
  const pdfInput = useRef<HTMLInputElement>(null);
  const [linkedinUrl, setLinkedinUrl] = useState(context.resume?.linkedinUrl ?? "");
  const [linkedinText, setLinkedinText] = useState("");
  const [linkedinImport, setLinkedinImport] = useState<LinkedInProfileImport | null>(null);
  const [linkedinLoading, setLinkedinLoading] = useState(false);
  const normalizedLinkedinUrl = normalizeLinkedInUrl(linkedinUrl);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<{ language: HrAgentLanguage; error: string; notice: string } | null>(null);
  const error = messages?.language === language ? messages.error : "";
  const notice = messages?.language === language ? messages.notice : "";
  const setError = useCallback((message: string) => setMessages(previous => ({ language, error: message, notice: previous?.language === language ? previous.notice : "" })), [language]);
  const setNotice = useCallback((message: string) => setMessages(previous => ({ language, notice: message, error: previous?.language === language ? previous.error : "" })), [language]);
  const [useAi, setUseAi] = useState(false);
  // A general report is never generated just to draft a cover letter. Data
  // entered for LinkedIn is excluded from other tools, even on the same job.
  const profile = screen === "linkedin";
  const reportKey = JSON.stringify([scope, language, draftLanguage, useAi, profile ? linkedinText : null]);
  const [analysis, setAnalysis] = useState<{ key: string; value: HrAgentResult } | null>(null);
  const result = analysis?.key === reportKey ? analysis.value : null;
  const setResult = (value: HrAgentResult | null) => setAnalysis(value ? { key: reportKey, value } : null);

  async function importProfile() {
    if (!normalizedLinkedinUrl || linkedinLoading || busy) return;
    setLinkedinLoading(true);
    setError(""); setNotice("");
    try {
      const data: LinkedInProfileImport = await requestJson("/api/hr-agent/linkedin", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: normalizedLinkedinUrl }),
      }, language);
      setLinkedinImport(data);
      if (data.text) { setLinkedinText(data.text); setAnalysis(null); }
    } catch (error) {
      if (error instanceof HrPromptError) setError(error.message);
      setLinkedinImport({ url: normalizedLinkedinUrl, status: "unavailable", reason: "network_error", text: "", fields: [], fetchedAt: null, cached: false });
    } finally { setLinkedinLoading(false); }
  }

  async function refreshAts() {
    if (!context?.resume) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (context.resume.source === "uploaded") await requestJson(`/api/resume/${context.resume.id}/ats-check`, { method: "POST" }, language);
      if (!await load()) return;
      setAnalysis(null);
      setNotice(t("ATS-звіт оновлено. HR Agent використовує результат для цього резюме."));
    } catch { setError(t("Не вдалося прочитати ATS-звіт. Оновіть дані або повторіть перевірку.")); }
    finally { setBusy(false); }
  }

  async function analyze() {
    if (!context?.resume?.text.trim()) { setError(t("Додайте резюме, щоб порівняти досвід із вакансіями.")); return; }
    if (!vacancyId && externalText.trim() && descriptionError(externalText)) { setError(label("Вставте повний опис від 40 до 20 000 символів, а не лише посилання.", "Paste the full description (40–20,000 characters), not just a link.")); return; }
    setBusy(true); setError(""); setNotice(""); setResult(null);
    try {
      const data = await requestJson("/api/hr-agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ linkedinText: profile ? linkedinText : undefined, selectedVacancyId: vacancyId || undefined, externalVacancyText: vacancyId ? undefined : externalText, resumeId: context.resume.source === "uploaded" ? context.resume.id : undefined, resumeBuilderDocumentId: context.resume.source === "builder" ? context.resume.builderDocumentId || undefined : undefined, useAi: useAi && context.ai?.configured !== false, language, draftLanguage }) }, language);
      if (!data.resume || data.resume.id !== context.resume.id || data.resume.source !== context.resume.source || data.resume.updatedAt !== context.resume.updatedAt) throw new HrPromptError(t("Результат належить іншому резюме. Оновіть дані та повторіть аналіз."));
      setResult(data);
    } catch (e) { setError(e instanceof HrPromptError ? e.message : t("Помилка аналізу.")); }
    finally { setBusy(false); }
  }

  async function save(body: { linkedinUrl?: string; summary?: string }) {
    setBusy(true); setError(""); setNotice("");
    try { await requestJson("/api/hr-agent/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, documentId: context?.resume?.builderDocumentId || undefined }) }, language); setNotice(t("Збережено нову версію в конструкторі резюме.")); }
    catch (e) { setError(e instanceof HrPromptError ? e.message : t("Помилка збереження.")); }
    finally { setBusy(false); }
  }

  async function importPdf(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { const form = new FormData(); form.append("file", file); const data = await requestJson("/api/hr-agent/import-pdf", { method: "POST", body: form }, language); setLinkedinText(data.text); setNotice(t("Текст PDF імпортовано. Перевірте його перед аналізом.")); }
    catch (e) { setError(e instanceof HrPromptError ? e.message : t("Помилка імпорту PDF.")); }
    finally { setBusy(false); }

  }

  const funnel = context.applications;
  return <div className="space-y-4">
    {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-red-800 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-success p-4 text-sm text-success-foreground">{notice}</p>}
    {screen === "ats" && <>
        <div className="rounded-xl bg-primary/10 p-4"><p className="break-words font-medium text-foreground">{context.resume?.title || t("Резюме ще не підключене")}</p>
          {context?.resume && <p className="mt-2 text-xs text-muted-foreground">{t("Джерело резюме:")} {context.resume.source === "uploaded" ? t("Активний файл із розділу «Моє резюме»") : t("Поточна версія конструктора")}</p>}
          <p className="mt-3 text-sm text-muted-foreground">{t("ATS-бал:")} <span className="text-2xl font-semibold text-primary">{context?.resume?.atsScore == null ? "—" : `${context.resume.atsScore}/100`}</span></p>
          {context?.resume?.ats?.checkedAt && <p className="mt-2 text-xs text-muted-foreground">{t("Перевірено:")} {new Date(context.resume.ats.checkedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")}{context.resume.ats.mode === "live" ? ` · ${t("Оцінка поточної версії")}` : ""}</p>}
        </div>
        {!context?.resume ? <p className="text-sm leading-6 text-muted-foreground">{t("Завантажте PDF, DOCX або TXT у розділі «Моє резюме». Дані з нього з’являться тут автоматично.")}</p> : <>
          <p className="text-sm leading-6 text-muted-foreground">{context.resume.atsState === "ready" ? t("Використовуємо саме це резюме та його ATS-звіт. Результати іншої чернетки не підмішуються.") : context.resume.atsState === "stale" ? t("Резюме змінилося після ATS-перевірки. Потрібна нова перевірка — старий бал не використовуємо.") : context.resume.atsState === "failed" ? t("Не вдалося прочитати ATS-звіт. Оновіть дані або повторіть перевірку.") : t("ATS ще не перевіряв це резюме. Натисніть кнопку нижче, щоб отримати оцінку.")}</p>
          {context.resume.ats && <>
            <div><h3 className="mb-2 text-sm font-medium">{t("Знайдені в резюме навички")}</h3><div className="flex flex-wrap gap-1.5">{context.resume.ats.detectedSkills.map(skill => <span key={skill} className="rounded-lg bg-muted px-2 py-1 text-xs text-foreground">{skill}</span>)}</div></div>
            <p className="text-sm text-muted-foreground">{t("Зауважень ATS: {p0}", { p0: context.resume.ats.issues.length })}</p>
            <Link prefetch={false} href={context.resume.source === "uploaded" ? "/resume" : "/resume-builder"} className="inline-block text-sm font-medium text-primary underline">{t("Відкрити повний ATS-звіт")}</Link>
          </>}
          {context.resume.atsState !== "ready" && <Button disabled={busy || loading} onClick={refreshAts}>{t("Перевірити ATS зараз")}</Button>}
        </>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={loading || busy} onClick={() => { void load(); }}>{t("Оновити дані резюме")}</Button><Link prefetch={false} href="/resume" className={buttonVariants({ variant: "outline" })}>{t("Моє резюме")}</Link></div>
    </>}
    {profile && <div className="space-y-4">
        <label className={fieldClass}>{t("Посилання на ваш профіль LinkedIn")}<Input type="url" placeholder="https://www.linkedin.com/in/your-name" value={linkedinUrl} maxLength={500} disabled={busy || linkedinLoading} onChange={e => { setLinkedinUrl(e.target.value); setLinkedinText(""); setLinkedinImport(null); setLinkedinLoading(false); setResult(null); }} /></label>
      <p className="text-sm text-muted-foreground">{label("Посилання не завантажується автоматично. Після натискання «Імпортувати профіль» сервіс спробує отримати загальнодоступні дані з LinkedIn.", "The link isn’t fetched automatically. Import profile requests publicly available data from LinkedIn.")}</p>
        {linkedinUrl && !normalizedLinkedinUrl && <p className="text-sm text-warning-foreground">{t("Вкажіть HTTPS-посилання linkedin.com/in/…")}</p>}
        {linkedinLoading && <p role="status" className="flex items-center gap-2 text-sm text-primary"><LoaderCircleIcon className="size-4 animate-spin" />{t("Завантажуємо профіль LinkedIn…")}</p>}
        {linkedinImport && linkedinImport.url === normalizedLinkedinUrl && <div role="status" className={`space-y-2 rounded-xl p-3 text-sm ${linkedinImport.text ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}`}>
          <p>{linkedinImport.status === "imported" ? t("Дані профілю отримано. Можна перейти до вибору вакансії.") : linkedinImport.status === "partial" ? t("LinkedIn відкрив лише частину профілю. Оцінка стосується тільки отриманих розділів.") : linkedinImport.reason === "busy" ? t("Зараз завантажується кілька профілів. Повторіть спробу за кілька секунд.") : linkedinImport.reason === "rate_limited" ? t("LinkedIn тимчасово обмежив запити. Спробуйте пізніше або завантажте PDF профілю.") : linkedinImport.reason === "login_required" ? t("LinkedIn не дозволив прочитати профіль. Перевірте публічну видимість або імпортуйте PDF профілю.") : linkedinImport.reason === "timeout" ? t("Запит до LinkedIn перевищив час очікування. Повторіть спробу або імпортуйте PDF.") : t("Не вдалося завантажити профіль LinkedIn. Спробуйте оновити його або використайте PDF.")}</p>
          {linkedinImport.fields.length > 0 && <p>{t("Отримано розділи:")} {linkedinImport.fields.map(field => t(({ name: "Ім’я", headline: "Заголовок профілю", about: "Про себе", experience: "Досвід роботи", skills: "Навички", description: "Публічний опис" } as Record<string, string>)[field] || field)).join(", ")}</p>}
          {linkedinImport.fetchedAt && <p className="text-xs">{t("Перевірено:")} {new Date(linkedinImport.fetchedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")}</p>}
          {!linkedinImport.text && <a href="https://www.linkedin.com/public-profile/settings" target="_blank" rel="noreferrer" className="inline-block underline">{t("Перевірити публічну видимість")}</a>}
        </div>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || linkedinLoading || !normalizedLinkedinUrl} onClick={() => void importProfile()}>{label("Імпортувати профіль", "Import profile")}</Button>{normalizedLinkedinUrl && <a href={normalizedLinkedinUrl} target="_blank" rel="noreferrer" className="self-center text-sm text-primary underline">{t("Відкрити мій LinkedIn")}</a>}</div>
        {linkedinImport?.text && <details><summary className="cursor-pointer text-sm text-primary">{t("Завантажені дані профілю")}</summary><p className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm text-foreground">{linkedinText}</p></details>}
        <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/10 p-3">
          <input ref={pdfInput} type="file" accept="application/pdf,.pdf" aria-label={t("Завантажити PDF профілю")} disabled={busy || linkedinLoading} onChange={e => { const file = e.target.files?.[0]; if (file) { setLinkedinImport(null); void importPdf(file); } e.target.value = ""; }} className="hidden" />
          <Button type="button" disabled={busy || linkedinLoading} onClick={() => pdfInput.current?.click()} className="h-auto min-h-11 w-full gap-2 whitespace-normal bg-primary px-3 py-3 text-primary-foreground hover:bg-primary"><UploadIcon aria-hidden="true" />{t("Завантажити PDF профілю")}</Button>
          <p className="text-xs leading-5 text-muted-foreground">{t("Оберіть PDF, збережений із LinkedIn. До 2,5 МБ. Текст профілю заповниться автоматично.")}</p>
        </div>
        <details><summary className="cursor-pointer text-sm text-primary">{t("Якщо автоматичне завантаження недоступне")}</summary><div className="mt-3 space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">{t("У LinkedIn відкрийте свій профіль → «Більше» → «Зберегти у PDF». Завантажте цей файл тут — переписувати профіль не потрібно.")}</p>
          <Button variant="outline" size="sm" disabled={busy || linkedinLoading || !!linkedinText.trim()} onClick={() => { setLinkedinText(t("Заголовок профілю\n[Ваша поточна або цільова посада]\n\nПро себе\n[2–3 речення про ваш реальний досвід і спеціалізацію]\n\nДосвід роботи\n[Посада, компанія, період роботи]\n- [Завдання, яке ви виконували]\n\nНавички\n[Навички та інструменти, якими ви володієте]")); setLinkedinImport(null); setAnalysis(null); }}>{t("Вставити шаблон")}</Button>
          <p className="text-xs leading-5 text-muted-foreground">{t("Замініть підказки у квадратних дужках власними даними. Шаблон доступний для порожнього поля й не перезаписує ваш текст.")}</p>
          <label className={fieldClass}>{t("Або вставте текст профілю")}<textarea className="w-full min-w-0 rounded-lg border border-input bg-background p-3 text-sm font-normal text-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground" rows={5} maxLength={30000} placeholder={t("Заголовок профілю, Про себе, Досвід роботи, Навички…")} value={linkedinText} disabled={busy || linkedinLoading} onChange={e => { setLinkedinImport(null); setLinkedinText(e.target.value); setResult(null); }} /></label>
          <p className="text-xs leading-5 text-muted-foreground">{t("Вставте заголовок, розділи «Про себе» та «Досвід роботи», якщо не можете завантажити PDF. Це резервний спосіб, а не обов’язковий крок.")}</p>
        </div></details>
        <Button variant="outline" disabled={busy || loading || !normalizedLinkedinUrl} onClick={() => save({ linkedinUrl: normalizedLinkedinUrl! })}>{t("Зберегти посилання для конструктора")}</Button>
        <p className="text-xs leading-5 text-muted-foreground">{t("Посилання буде збережено в контактах конструктора. Сам профіль у LinkedIn не зміниться.")}</p>
        <p className="text-xs leading-5 text-muted-foreground">{t("Аналізувати без LinkedIn теж можна: для підбору вакансій достатньо резюме.")}</p>
    </div>}
    {screen === "funnel" && <div className="space-y-3">
      <p className="text-sm">{t("Відгуків:")} {funnel.total} {t("· Відповідей:")} {funnel.replied} {t("· Оферів:")} {funnel.offers} {t("· Частка відповідей:")} {funnel.responseRate == null ? "—" : funnel.responseRate + "%"}</p>
      {funnel.recommendations.map((text, i) => <p key={i} className="text-sm text-muted-foreground">{text}</p>)}
      <Link prefetch={false} href="/applications" className="inline-flex items-center text-sm text-primary">{t("Перейти до трекера →")}</Link>
    </div>}
    {screen !== "ats" && screen !== "funnel" && <>
      <div className="space-y-3 rounded-xl border p-4">
        <p className="text-sm text-muted-foreground">{label(
          "Загальний огляд порівнює резюме з доступною вибіркою вакансій та враховує статистику відгуків. Поради й чернетки потрібно звіряти з оригіналом.",
          "The full report compares your resume with the available job sample and uses application statistics. Check advice and drafts against the original.",
        )}</p>
        {context.ai.configured ? <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={useAi} disabled={busy} onChange={event => { setUseAi(event.target.checked); setResult(null); }} />
          {profile ? label("Передати ШІ фрагменти резюме й профілю, цільову вакансію, навички та статистику відгуків для пояснень і чернеток.", "Send resume and profile excerpts, the target job, skills and application statistics to AI for explanations and drafts.")
            : label("Передати ШІ фрагменти резюме, цільову вакансію, навички та статистику відгуків для пояснень і чернеток.", "Send resume excerpts, the target job, skills and application statistics to AI for explanations and drafts.")}
        </label> : <p className="text-sm text-muted-foreground">{label("ШІ недоступний. Базовий огляд працює без нього.", "AI is unavailable. The basic review works without it.")}</p>}
        <Button disabled={busy || linkedinLoading || loading || !context.resume?.text.trim()} onClick={analyze}>
          {busy && <LoaderCircleIcon aria-hidden className="animate-spin" />}{useAi && context.ai.configured ? t("Запустити AI-аналіз") : label("Показати огляд без ШІ", "Show report without AI")}
        </Button>
      </div>
      {result && <>
        <div className="text-xs text-muted-foreground">{t("Аналіз:")} {new Date(result.generatedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")} · {result.ai.available ? t("AI-пояснення доступне") : t("Аналіз без AI")}</div>
        {result.resume && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{t("Резюме в цьому результаті:")} {result.resume.title}</p>}
        {result.ai.reason && <p role={result.ai.errorCode ? "alert" : "status"} className={`rounded-xl p-3 text-sm ${result.ai.errorCode ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground"}`}>{result.ai.reason}</p>}
        {profile && <>
          {result.audit.map((item, i) => <Card key={i}><CardHeader><CardTitle>{t(({ Headline: "Заголовок профілю", About: "Про себе", Experience: "Досвід роботи" } as Record<string, string>)[item.section] || item.section)}</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 md:grid-cols-2"><div className="min-w-0 rounded-xl bg-muted p-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">{t("ЗАРАЗ")}</p><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{item.current || t("Не надано")}</p></div><DraftText title={t("Як покращити")} text={item.suggested} /></div><p className="text-sm text-muted-foreground">{item.reason}</p></CardContent></Card>)}
          <DraftText title={t("Короткий профіль для резюме · перевірте перед застосуванням")} text={result.tailored.summary} emptyMessage={result.tailored.draftIssues?.summary} />
          <Button disabled={busy || !result.tailored.summary || !context?.resume?.builderDocumentId} onClick={() => save({ summary: result.tailored.summary })}>{t("Застосувати короткий профіль у конструкторі")}</Button>
          {!context?.resume?.builderDocumentId && <p className="text-sm leading-6 text-muted-foreground">{t("Це резюме завантажено файлом. Скопіюйте запропонований текст у свій документ або імпортуйте файл у конструктор, щоб редагувати його на сайті.")} <Link prefetch={false} href="/resume-builder" className="text-primary underline">{t("Конструктор")}</Link></p>}
          {result.tailored.experienceBullets.length > 0 && <DraftText title={t("Пункти досвіду · перенесіть до відповідної посади")} text={formatExperienceBullets(result.tailored.experienceBullets)} />}
        </>}
        {screen === "matches" && <>
          <p className="text-sm text-muted-foreground">{t("Збіг навичок не є ймовірністю оферу. Ранжування охоплює завантажену вибірку вакансій.")}</p>
          {result.matches.length === 0 && <p className="text-sm text-muted-foreground">{t("Вакансій для порівняння немає.")}</p>}
          {result.matches.map(item => <Card key={item.vacancyId}><CardHeader><CardTitle>{item.title} · {item.companyName}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-success-foreground">{label("Спільні слова:", "Shared terms:")} {item.matchedSkills.join(", ") || t("Не визначено")}</p><p className="text-sm text-warning-foreground">{t("Потребує перевірки:")} {item.missingSkills.join(", ") || t("Не визначено")}</p><div className="flex flex-wrap gap-2"><Link prefetch={false} href={`/vacancies/${item.vacancyId}`} className={buttonVariants({ variant: "outline" })}>{t("Відкрити вакансію")}</Link><Button variant="outline" onClick={() => { chooseJob(item.vacancyId); }}>{t("Обрати ціллю")}</Button></div></CardContent></Card>)}
        </>}
        {screen === "outreach" && <>
          <Card><CardHeader><CardTitle>{t("Суміжні ролі")}</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{result.pathfinder.roles.map(role => <div key={role.title} className="rounded-xl bg-muted p-4"><h3 className="font-semibold">{role.title}</h3><p className="mt-2 text-sm text-primary">{t("Поріг входу:")} {role.entryBarrier}</p><p className="mt-2 text-sm text-muted-foreground">{role.reason}</p></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>{t("План виходу на компанію")}</CardTitle></CardHeader><CardContent><ol className="list-decimal space-y-3 pl-5 text-sm text-muted-foreground">{result.pathfinder.contacts.map((contact, i) => <li key={i}>{contact}</li>)}</ol></CardContent></Card>
          {result.pathfinder.recommendation && <p className="rounded-xl bg-primary/10 p-4 text-sm text-primary">{result.pathfinder.recommendation}</p>}
          <DraftText title={label("Перше повідомлення у LinkedIn · звірте кожне твердження", "First LinkedIn message · verify each claim")} text={result.pathfinder.outreach} />
        </>}
        {screen === "pitch" && <>
          <Card><CardHeader><CardTitle>{t("Маршрут підготовки")}</CardTitle></CardHeader><CardContent className="space-y-3">{result.preparation.length ? result.preparation.map((item, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-4"><div><h3 className="font-semibold">{item.skill}</h3><p className="mt-1 text-sm text-muted-foreground">{item.reason}</p></div><Link prefetch={false} href={item.href} className={buttonVariants({ variant: "outline" })}>{t("Тренувати тему")}<ArrowRightIcon /></Link></div>) : <p className="text-sm text-muted-foreground">{t("Недостатньо вимог вакансії для визначення прогалин.")}</p>}</CardContent></Card>
          <DraftText title={t("Самопрезентація для скринінгу")} text={result.tailored.elevatorPitch} emptyMessage={result.tailored.draftIssues?.elevatorPitch} />
        </>}
        {result.warnings.map((warning, index) => <p key={index} className="text-xs text-muted-foreground">{warning}</p>)}
      </>}
    </>}
  </div>;
}
