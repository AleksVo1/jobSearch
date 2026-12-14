"use client";

import Link from "next/link";
import { HrRecruitingWorkspace } from "@/components/hr-agent/hr-recruiting-workspace";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRightIcon, CompassIcon, CopyIcon, InfoIcon, LoaderCircleIcon, UploadIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { hrAgentTranslator, type HrAgentLanguage } from "@/features/hr-agent/i18n";
import { formatExperienceBullets } from "@/features/hr-agent/text";
import { normalizeLinkedInUrl, type LinkedInProfileImport } from "@/features/hr-agent/linkedin";
import type { HrAgentContext, HrAgentResult } from "@/features/hr-agent/types";

const fieldClass = "grid min-w-0 gap-2 text-sm font-medium text-foreground";

async function requestJson(url: string, options?: RequestInit, language: HrAgentLanguage = "uk") {
  const t = hrAgentTranslator(language);
  const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}language=${language}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || t("Не вдалося виконати запит."));
  return data;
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

export function HrAgentWorkspace() {
  const { language } = useLanguage();
  const t = useMemo(() => hrAgentTranslator(language), [language]);
  const tabs = [t("Аудит LinkedIn та резюме"), t("Підбір вакансій"), t("Шляхи отримання роботи"), t("Підготовка до інтерв’ю")];
  const initialized = useRef(false);
  const pdfInput = useRef<HTMLInputElement>(null);
  const [contextLanguage, setContextLanguage] = useState<HrAgentLanguage | null>(null);
  const [resumeBuilderDocumentId, setResumeBuilderDocumentId] = useState("");
  const [contextSelection, setContextSelection] = useState("");
  const [loadedContext, setContext] = useState<HrAgentContext | null>(null);
  const context = contextSelection === resumeBuilderDocumentId ? loadedContext : null;
  const contextUrl = resumeBuilderDocumentId ? `/api/hr-agent?resumeBuilderDocumentId=${encodeURIComponent(resumeBuilderDocumentId)}` : "/api/hr-agent";
  const [analysis, setAnalysis] = useState<{ language: HrAgentLanguage; resumeBuilderDocumentId: string; value: HrAgentResult } | null>(null);
  const result = analysis?.language === language && analysis.resumeBuilderDocumentId === resumeBuilderDocumentId ? analysis.value : null;
  const setResult = (value: HrAgentResult | null) => setAnalysis(value ? { language, resumeBuilderDocumentId, value } : null);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [linkedinText, setLinkedinText] = useState("");
  const [linkedinImport, setLinkedinImport] = useState<LinkedInProfileImport | null>(null);
  const [linkedinLoading, setLinkedinLoading] = useState(false);
  const [linkedinAttempt, setLinkedinAttempt] = useState(0);
  const normalizedLinkedinUrl = normalizeLinkedInUrl(linkedinUrl);
  const [vacancyId, setVacancyId] = useState("");
  const [externalText, setExternalText] = useState("");
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<{ language: HrAgentLanguage; error: string; notice: string } | null>(null);
  const error = messages?.language === language ? messages.error : "";
  const notice = messages?.language === language ? messages.notice : "";
  const setError = useCallback((message: string) => setMessages(previous => ({ language, error: message, notice: previous?.language === language ? previous.notice : "" })), [language]);
  const setNotice = useCallback((message: string) => setMessages(previous => ({ language, notice: message, error: previous?.language === language ? previous.error : "" })), [language]);
  const [useAi, setUseAi] = useState(true);
  const [draftLanguage, setDraftLanguage] = useState<HrAgentLanguage>("en");

  const contextKey = JSON.stringify([contextUrl, language]);
  const contextScope = useRef<{ key: string; controller: AbortController | null } | null>(null);
  const load = useCallback(async (showLoading = true) => {
    const scope = contextScope.current;
    // An old action (for example, an ATS check completing after a locale
    // change) must not start a fresh request for an abandoned selection.
    if (!scope || scope.key !== contextKey) return false;
    scope.controller?.abort();
    const controller = new AbortController();
    scope.controller = controller;
    const isCurrent = () => contextScope.current === scope && scope.controller === controller && !controller.signal.aborted;
    if (showLoading) { setLoading(true); setError(""); }

    try {
      const data = await requestJson(contextUrl, { signal: controller.signal }, language);
      if (!isCurrent()) return false;
      setContext(data);
      setContextSelection(resumeBuilderDocumentId);
      setContextLanguage(language);
      if (!initialized.current) {
        setLinkedinUrl(data.resume?.linkedinUrl || "");
        initialized.current = true;
      }
      setError(""); setNotice("");
      return true;
    } catch (e) {
      if (isCurrent()) setError(e instanceof Error ? e.message : t("Не вдалося завантажити дані."));
      return false;
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [contextKey, contextUrl, language, resumeBuilderDocumentId, setError, setNotice, t]);

  useEffect(() => {
    const scope = { key: contextKey, controller: null as AbortController | null };
    contextScope.current = scope;
    void Promise.resolve().then(() => {
      if (contextScope.current === scope) return load(false);
    });
    return () => {
      scope.controller?.abort();
      if (contextScope.current === scope) contextScope.current = null;
    };
  }, [contextKey, load]);

  useEffect(() => {
    if (!normalizedLinkedinUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLinkedinLoading(true);
      requestJson("/api/hr-agent/linkedin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: normalizedLinkedinUrl }), signal: controller.signal })
        .then((data: LinkedInProfileImport) => {
          if (controller.signal.aborted) return;
          setLinkedinImport(data);
          if (data.text) { setLinkedinText(data.text); setAnalysis(null); }
        })
        .catch(() => {
          if (!controller.signal.aborted) setLinkedinImport({ url: normalizedLinkedinUrl, status: "unavailable", reason: "network_error", text: "", fields: [], fetchedAt: null, cached: false });
        })
        .finally(() => { if (!controller.signal.aborted) setLinkedinLoading(false); });
    }, 650);
    return () => { clearTimeout(timer); controller.abort(); };
  // Status codes are language-independent; a language switch must not overwrite PDF or pasted data.
  }, [normalizedLinkedinUrl, linkedinAttempt]);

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
    if (!vacancyId && externalText.trim() && (/^https?:\/\/\S+$/i.test(externalText.trim()) || externalText.trim().length < 40)) { setError(t("Виберіть вакансію зі списку або вставте її повний опис нижче. Самого посилання недостатньо.")); return; }
    setBusy(true); setError(""); setNotice(""); setResult(null);
    try {
      const data = await requestJson("/api/hr-agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ linkedinUrl: normalizedLinkedinUrl || linkedinUrl, linkedinText, selectedVacancyId: vacancyId || undefined, externalVacancyText: vacancyId ? undefined : externalText, resumeId: context.resume.source === "uploaded" ? context.resume.id : undefined, resumeBuilderDocumentId: context.resume.source === "builder" ? context.resume.builderDocumentId || undefined : undefined, useAi: useAi && context.ai?.configured !== false, language, draftLanguage }) }, language);
      if (!data.resume || data.resume.id !== context.resume.id || data.resume.source !== context.resume.source) throw new Error(t("Результат належить іншому резюме. Оновіть дані та повторіть аналіз."));
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : t("Помилка аналізу.")); }
    finally { setBusy(false); }
  }

  async function save(body: { linkedinUrl?: string; summary?: string }) {
    setBusy(true); setError(""); setNotice("");
    try { await requestJson("/api/hr-agent/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, documentId: context?.resume?.builderDocumentId || undefined }) }, language); setNotice(t("Збережено нову версію в конструкторі резюме.")); }
    catch (e) { setError(e instanceof Error ? e.message : t("Помилка збереження.")); }
    finally { setBusy(false); }
  }

  async function importPdf(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { const form = new FormData(); form.append("file", file); const data = await requestJson("/api/hr-agent/import-pdf", { method: "POST", body: form }, language); setLinkedinText(data.text); setNotice(t("Текст PDF імпортовано. Перевірте його перед аналізом.")); }
    catch (e) { setError(e instanceof Error ? e.message : t("Помилка імпорту PDF.")); }
    finally { setBusy(false); }
  }

  async function track(id: string, notes = result?.tailored.coverLetter) {
    if (context?.appliedVacancyIds.includes(id)) { setNotice(t("Ця вакансія вже є у трекері.")); return; }
    setBusy(true); setError("");
    try { await requestJson("/api/applications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ vacancyId: id, applicationDate: new Date().toISOString(), notes: notes?.slice(0, 4000) || null }) }, language); setContext(previous => previous ? { ...previous, appliedVacancyIds: [...previous.appliedVacancyIds, id] } : previous); setNotice(t("Відгук додано до трекера. Лист надсилається роботодавцю вручну.")); }
    catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося додати відгук.")); }
    finally { setBusy(false); }
  }

  const warnings = [...new Set([...(contextLanguage === language ? context?.warnings ?? [] : []), ...(result?.warnings ?? [])])];
  const metrics = result?.metrics;
  const kpis = [
    [t("Оцінка LinkedIn"), metrics?.linkedinScore, "/ 100", t("Наскільки заповнені отримані розділи профілю.")],
    [t("Узгодженість із резюме"), metrics?.consistency, "%", t("Частка навичок LinkedIn, які також є у вашому резюме.")],
    [t("Збіг із вакансією"), metrics?.targetMatch, "%", t("Частка розпізнаних навичок вакансії, знайдених у резюме.")],
    [t("Топ-збіги в базі"), metrics?.topMatches, "", t("Кількість вакансій зі збігом навичок від 60%.")],
  ] as const;

  return <div data-native-i18n className="flex min-w-0 flex-col gap-6">
    <section className="border-b border-border pb-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary"><CompassIcon className="size-4" />{t("Кар’єрний робочий простір")}</div>
      <h1 className="text-2xl font-semibold tracking-tight">{t("HR Агент")}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t("Проаналізуйте вимоги вакансії та підготуйте аргументовану відповідь на основі підтвердженого досвіду.")}</p>
    </section>
    <section aria-label={t("Почніть із цих трьох кроків")} className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm text-foreground">
      <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-primary">{t("Почніть із цих трьох кроків")}</h2>
      <ol className="grid gap-2.5 md:grid-cols-3"><li className="rounded-xl bg-card p-3 leading-5">{t("1. Перевірте вибране резюме у блоці 02. LinkedIn можна додати окремо.")}</li><li className="rounded-xl bg-card p-3 leading-5">{t("2. Оберіть вакансію або вставте її повний опис у блоці 03.")}</li><li className="rounded-xl bg-card p-3 leading-5">{t("3. Відкрийте Рентген, перевірте резюме в аудиті, додайте кейс і підготуйте відповідь роботодавцю.")}</li></ol>
    </section>
    {loading || (contextSelection !== resumeBuilderDocumentId && !error) ? <p role="status" className="flex items-center gap-2"><LoaderCircleIcon className="size-4 animate-spin" />{t("Завантаження джерел…")}</p> : !context ? <Button onClick={() => { void load(); }}>{t("Завантажити повторно")}</Button> : null}
    {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-red-800 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-success p-4 text-sm text-success-foreground">{notice}</p>}
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 [&>*]:min-w-0 xl:grid-cols-3">
      <Card><CardHeader><CardTitle>01 · LinkedIn</CardTitle></CardHeader><CardContent className="space-y-4">
        <label className={fieldClass}>{t("Посилання на ваш профіль LinkedIn")}<Input type="url" placeholder="https://www.linkedin.com/in/your-name" value={linkedinUrl} maxLength={500} disabled={busy} onChange={e => { setLinkedinUrl(e.target.value); setLinkedinText(""); setLinkedinImport(null); setLinkedinLoading(false); setResult(null); }} /></label>
        <p className="text-sm leading-6 text-muted-foreground">{t("Скопіюйте адресу зі сторінки свого профілю. Після вставлення завантаження почнеться автоматично.")}</p>
        {linkedinUrl && !normalizedLinkedinUrl && <p className="text-sm text-warning-foreground">{t("Вкажіть HTTPS-посилання linkedin.com/in/…")}</p>}
        {linkedinLoading && <p role="status" className="flex items-center gap-2 text-sm text-primary"><LoaderCircleIcon className="size-4 animate-spin" />{t("Завантажуємо профіль LinkedIn…")}</p>}
        {linkedinImport && linkedinImport.url === normalizedLinkedinUrl && <div role="status" className={`space-y-2 rounded-xl p-3 text-sm ${linkedinImport.text ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}`}>
          <p>{linkedinImport.status === "imported" ? t("Дані профілю отримано. Можна перейти до вибору вакансії.") : linkedinImport.status === "partial" ? t("LinkedIn відкрив лише частину профілю. Оцінка стосується тільки отриманих розділів.") : linkedinImport.reason === "busy" ? t("Зараз завантажується кілька профілів. Повторіть спробу за кілька секунд.") : linkedinImport.reason === "rate_limited" ? t("LinkedIn тимчасово обмежив запити. Спробуйте пізніше або завантажте PDF профілю.") : linkedinImport.reason === "login_required" ? t("LinkedIn не дозволив прочитати профіль. Перевірте публічну видимість або імпортуйте PDF профілю.") : linkedinImport.reason === "timeout" ? t("Запит до LinkedIn перевищив час очікування. Повторіть спробу або імпортуйте PDF.") : t("Не вдалося завантажити профіль LinkedIn. Спробуйте оновити його або використайте PDF.")}</p>
          {linkedinImport.fields.length > 0 && <p>{t("Отримано розділи:")} {linkedinImport.fields.map(field => t(({ name: "Ім’я", headline: "Заголовок профілю", about: "Про себе", experience: "Досвід роботи", skills: "Навички", description: "Публічний опис" } as Record<string, string>)[field] || field)).join(", ")}</p>}
          {linkedinImport.fetchedAt && <p className="text-xs">{t("Перевірено:")} {new Date(linkedinImport.fetchedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")}</p>}
          {!linkedinImport.text && <a href="https://www.linkedin.com/public-profile/settings" target="_blank" rel="noreferrer" className="inline-block underline">{t("Перевірити публічну видимість")}</a>}
        </div>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || linkedinLoading || !normalizedLinkedinUrl} onClick={() => setLinkedinAttempt(value => value + 1)}>{t("Оновити дані LinkedIn")}</Button>{normalizedLinkedinUrl && <a href={normalizedLinkedinUrl} target="_blank" rel="noreferrer" className="self-center text-sm text-primary underline">{t("Відкрити мій LinkedIn")}</a>}</div>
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
      </CardContent></Card>
      <Card><CardHeader><CardTitle>{t("02 · Ваше резюме")}</CardTitle></CardHeader><CardContent className="space-y-4">
        {(loadedContext?.builderResumes?.length ?? 0) > 0 && <>
          <label className={fieldClass}>{t("Резюме для цього аналізу")}<select aria-label={t("Резюме для цього аналізу")} value={resumeBuilderDocumentId} disabled={busy || loading} onChange={event => { setResumeBuilderDocumentId(event.target.value); setAnalysis(null); setError(""); setNotice(""); }} className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-3 pe-8 text-sm text-foreground dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground">
            <option value="">{t("Активне резюме — автоматичний вибір")}</option>
            {loadedContext?.builderResumes.map(draft => <option key={draft.id} value={draft.id}>{t("Конструктор: {p0}", { p0: draft.title })}</option>)}
          </select></label>
          <p className="text-xs leading-5 text-muted-foreground">{t("Вибір діє лише в HR Agent. Активний файл у «Моє резюме» та активна чернетка конструктора не змінюються.")}</p>
        </>}

        <div className="rounded-xl bg-primary/10 p-4"><p className="break-words font-medium text-foreground">{context?.resume?.title || (contextSelection !== resumeBuilderDocumentId && !error ? t("Завантаження джерел…") : t("Резюме ще не підключене"))}</p>
          {context?.resume && <p className="mt-2 text-xs text-muted-foreground">{t("Джерело резюме:")} {context.resume.source === "uploaded" ? t("Активний файл із розділу «Моє резюме»") : t("Поточна версія конструктора")}</p>}
          <p className="mt-3 text-sm text-muted-foreground">{t("ATS-бал:")} <span className="text-2xl font-semibold text-primary">{context?.resume?.atsScore == null ? "—" : `${context.resume.atsScore}/100`}</span></p>
          {context?.resume?.ats?.checkedAt && <p className="mt-2 text-xs text-muted-foreground">{t("Перевірено:")} {new Date(context.resume.ats.checkedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")}{context.resume.ats.mode === "live" ? ` · ${t("Оцінка поточної версії")}` : ""}</p>}
        </div>
        {!context?.resume ? <p className="text-sm leading-6 text-muted-foreground">{t("Завантажте PDF, DOCX або TXT у розділі «Моє резюме». Дані з нього з’являться тут автоматично.")}</p> : <>
          <p className="text-sm leading-6 text-muted-foreground">{context.resume.atsState === "ready" ? t("Використовуємо саме це резюме та його ATS-звіт. Результати іншої чернетки не підмішуються.") : context.resume.atsState === "stale" ? t("Резюме змінилося після ATS-перевірки. Потрібна нова перевірка — старий бал не використовуємо.") : context.resume.atsState === "failed" ? t("Не вдалося прочитати ATS-звіт. Оновіть дані або повторіть перевірку.") : t("ATS ще не перевіряв це резюме. Натисніть кнопку нижче, щоб отримати оцінку.")}</p>
          {context.resume.ats && <>
            <div><h3 className="mb-2 text-sm font-medium">{t("Знайдені в резюме навички")}</h3><div className="flex flex-wrap gap-1.5">{context.resume.ats.detectedSkills.map(skill => <span key={skill} className="rounded-lg bg-muted px-2 py-1 text-xs text-foreground">{skill}</span>)}</div></div>
            <p className="text-sm text-muted-foreground">{t("Зауважень ATS: {p0}", { p0: context.resume.ats.issues.length })}</p>
            <Link href={context.resume.source === "uploaded" ? "/resume" : "/resume-builder"} className="inline-block text-sm font-medium text-primary underline">{t("Відкрити повний ATS-звіт")}</Link>
          </>}
          {context.resume.atsState !== "ready" && <Button disabled={busy || loading} onClick={refreshAts}>{t("Перевірити ATS зараз")}</Button>}
        </>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={loading || busy} onClick={() => { void load(); }}>{t("Оновити дані резюме")}</Button><Link href="/resume" className={buttonVariants({ variant: "outline" })}>{t("Моє резюме")}</Link></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>{t("03 · Цільова вакансія")}</CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="text-sm leading-6 text-muted-foreground">{t("Оберіть посаду, на яку хочете податися. Тоді покажемо потрібні навички, чернетку листа й теми для підготовки.")}</p>
        <label className={fieldClass}>{t("Вакансія з бази")}<select value={vacancyId} disabled={busy || loading} onChange={e => { setVacancyId(e.target.value); setResult(null); }} className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-3 pe-8 text-sm text-foreground dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"><option value="">{t("Вставити зовнішню вакансію")}</option>{context?.vacancies.map(v => <option key={v.id} value={v.id}>{v.title} · {v.companyName} ({v.source === "manual" ? t("Додано вручну") : v.source})</option>)}</select></label>
        {!vacancyId && <label className={fieldClass}>{t("Опис зовнішньої вакансії")}<textarea className="w-full min-w-0 rounded-lg border border-input bg-background p-3 text-sm font-normal text-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25 disabled:opacity-50" rows={6} maxLength={20000} value={externalText} disabled={busy} onChange={e => { setExternalText(e.target.value); setResult(null); }} placeholder={t("Приклад: QA Engineer, назва компанії, обов’язки, вимоги до SQL/API, рівень англійської…")} /></label>}
        <Link href="/vacancies" className="text-sm text-primary hover:underline">{t("Переглянути всі вакансії →")}</Link>
      </CardContent></Card>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="min-w-0 max-w-prose">
        <label htmlFor="hr-draft-language" className="block text-sm font-medium text-foreground">{t("Мова самопрезентації, листа та чернеток")}</label>
        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t("Мова порад і кнопок не змінюється. Назви інструментів зберігаються в оригіналі.")}</p>
      </div>
      <select id="hr-draft-language" value={draftLanguage} disabled={busy} onChange={event => { setDraftLanguage(event.target.value as HrAgentLanguage); setResult(null); }} className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-input bg-background px-3 pe-8 text-sm text-foreground dark:[color-scheme:dark] focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:w-44">
        <option value="en">English</option><option value="uk">Українська</option>
      </select>
    </div>
    <HrRecruitingWorkspace resume={context?.resume || null} selectedVacancyId={vacancyId || undefined} externalVacancyText={vacancyId ? undefined : externalText} draftLanguage={draftLanguage} aiConfigured={context?.ai?.configured === true} loading={loading || contextLanguage !== language || contextSelection !== resumeBuilderDocumentId} onRecorded={() => { void load(); }} />
    <details className="space-y-5 rounded-2xl border border-border bg-card p-4">
      <summary className="cursor-pointer font-semibold text-foreground">{t("Додаткові інструменти: LinkedIn, огляд навичок і самопрезентація")}</summary>
      <div className="mt-5 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-4"><label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={useAi && context?.ai?.configured !== false} disabled={busy || context?.ai?.configured === false} onChange={e => { setUseAi(e.target.checked); setResult(null); }} />{t("AI-адаптація та пояснення (резюме й текст профілю буде передано AI)")}</label><Button disabled={busy || linkedinLoading || loading || !context || contextLanguage !== language} onClick={analyze} className="bg-primary text-primary-foreground hover:bg-primary">{busy && <LoaderCircleIcon className="animate-spin" />}{busy ? t("Аналізуємо ваше резюме й вимоги вакансії…") : useAi && context?.ai?.configured ? t("Запустити AI-аналіз") : t("Показати рекомендації")}</Button></div>
    {context?.ai && <p role="status" className={`rounded-xl p-3 text-sm ${context.ai.configured ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}`}>{context.ai.configured ? t("AI налаштовано. Модель: {p0}. Запуск — кнопкою вище.", { p0: context.ai.model || "OpenAI" }) : t("На цьому сервері AI ще не налаштовано. Додайте ключ OpenAI в налаштуваннях проєкту; базовий аналіз доступний без AI.")}</p>}
    <p className="text-sm leading-6 text-muted-foreground">{t("Без AI отримаєте збіг навичок і конкретні наступні кроки. Увімкніть AI, якщо потрібні додаткові пояснення й адаптація текстів.")}</p>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map(([label, value, suffix, help]) => <Card key={label}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-3 text-2xl font-semibold">{value == null ? "—" : `${value}${suffix}`}</p><p className="mt-1 text-xs text-muted-foreground">{value == null ? t("Недостатньо даних") : help}</p></CardContent></Card>)}</div>
    {result && (result.funnel.considered ?? result.funnel.total) >= 10 && result.funnel.responseRate !== null && result.funnel.responseRate <= 10 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-foreground/35 bg-warning p-4 text-sm text-warning-foreground">
      <p>{t("Відповідей лише {p0} із {p1} ({p2}%). Перший пріоритет — перевірити релевантність вакансій і покращити перше повідомлення рекрутеру.", { p0: result.funnel.replied, p1: result.funnel.considered ?? result.funnel.total, p2: result.funnel.responseRate })}</p>
      <Button variant="outline" onClick={() => setTab(2)}>{t("Покращити перше повідомлення")}</Button>
    </div>}
    {warnings.length > 0 && <details className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground" data-testid="hr-analysis-notes">
      <summary className="flex cursor-pointer items-center gap-2 font-medium"><InfoIcon className="size-4 shrink-0" />{t("Орієнтовна оцінка за наданими даними")} ({warnings.length})</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5">{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>
    </details>}
    <div role="tablist" aria-label={t("Інструменти HR агента")} className="flex flex-wrap gap-2">{tabs.map((label, i) => <Button key={label} role="tab" className="h-auto min-h-10 min-w-0 max-w-full whitespace-normal text-left" id={`hr-tab-${i}`} aria-controls={`hr-panel-${i}`} aria-selected={tab === i} variant={tab === i ? "default" : "outline"} onClick={() => setTab(i)}>{label}{i === 1 && result && <span className="rounded-md bg-muted px-1.5 text-xs text-foreground">({result.metrics.topMatches})</span>}</Button>)}</div>
    <div role="tabpanel" id={`hr-panel-${tab}`} aria-labelledby={`hr-tab-${tab}`} className="space-y-4">
      {!result ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">{t("Додайте джерела та запустіть аналіз. Тут з’являться персональні рекомендації.")}</CardContent></Card> : <>
        <div className="text-xs text-muted-foreground">{t("Аналіз:")} {new Date(result.generatedAt).toLocaleString(language === "en" ? "en-GB" : "uk-UA")} · {result.ai.available ? t("AI-пояснення доступне") : t("Аналіз без AI")}</div>
        {result.resume && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{t("Резюме в цьому результаті:")} {result.resume.title}</p>}
        {result.ai.reason && <p role={result.ai.errorCode ? "alert" : "status"} className={`rounded-xl p-3 text-sm ${result.ai.errorCode ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground"}`}>{result.ai.reason}</p>}
        {tab === 0 && <>
          {result.audit.map((item, i) => <Card key={i}><CardHeader><CardTitle>{t(({ Headline: "Заголовок профілю", About: "Про себе", Experience: "Досвід роботи" } as Record<string, string>)[item.section] || item.section)}</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 md:grid-cols-2"><div className="min-w-0 rounded-xl bg-muted p-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">{t("ЗАРАЗ")}</p><p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{item.current || t("Не надано")}</p></div><DraftText title={t("Як покращити")} text={item.suggested} /></div><p className="text-sm text-muted-foreground">{item.reason}</p></CardContent></Card>)}
          <DraftText title={t("Короткий профіль для резюме · перевірте перед застосуванням")} text={result.tailored.summary} emptyMessage={result.tailored.draftIssues?.summary} />
          <Button disabled={busy || !result.tailored.summary || !context?.resume?.builderDocumentId} onClick={() => save({ summary: result.tailored.summary })}>{t("Застосувати короткий профіль у конструкторі")}</Button>
          {!context?.resume?.builderDocumentId && <p className="text-sm leading-6 text-muted-foreground">{t("Це резюме завантажено файлом. Скопіюйте запропонований текст у свій документ або імпортуйте файл у конструктор, щоб редагувати його на сайті.")} <Link href="/resume-builder" className="text-primary underline">{t("Конструктор")}</Link></p>}
          {result.tailored.experienceBullets.length > 0 && <DraftText title={t("Пункти досвіду · перенесіть до відповідної посади")} text={formatExperienceBullets(result.tailored.experienceBullets)} />}
        </>}
        {tab === 1 && <>
          <p className="text-sm text-muted-foreground">{t("Збіг навичок не є ймовірністю оферу. Ранжування охоплює завантажену вибірку вакансій.")}</p>
          {result.matches.length === 0 && <p className="text-sm text-muted-foreground">{t("Вакансій для порівняння немає.")}</p>}
          {result.matches.map(item => <Card key={item.vacancyId}><CardHeader><CardTitle>{item.title} · {item.companyName}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-xl font-semibold text-primary">{item.score == null ? t("Збіг не визначено") : t("{p0}% збіг", { p0: item.score })}</p><p className="text-sm">{item.reason}</p><p className="text-sm text-success-foreground">{t("Збігається:")} {item.matchedSkills.join(", ") || t("Не визначено")}</p><p className="text-sm text-warning-foreground">{t("Потребує перевірки:")} {item.missingSkills.join(", ") || t("Не визначено")}</p><div className="flex flex-wrap gap-2"><Link href={`/vacancies/${item.vacancyId}`} className={buttonVariants({ variant: "outline" })}>{t("Відкрити вакансію")}</Link><Button variant="outline" onClick={() => { setVacancyId(item.vacancyId); setResult(null); setNotice(t("Ціль змінено. Запустіть аналіз для адаптації листа.")); }}>{t("Обрати ціллю")}</Button></div></CardContent></Card>)}
          <DraftText title={t("Супровідний лист до цільової вакансії")} text={result.tailored.coverLetter} emptyMessage={result.tailored.draftIssues?.coverLetter} />
          {vacancyId && (context?.appliedVacancyIds.includes(vacancyId) ? <Link href="/applications" className="text-sm text-primary">{t("Вакансія вже у трекері →")}</Link> : <Button disabled={busy} onClick={() => track(vacancyId)}>{t("Я відгукнувся/відгукнулася · додати в трекер із листом")}</Button>)}
        </>}
        {tab === 2 && <>
          <Card><CardHeader><CardTitle>{t("Суміжні ролі")}</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{result.pathfinder.roles.map(role => <div key={role.title} className="rounded-xl bg-muted p-4"><h3 className="font-semibold">{role.title}</h3><p className="mt-2 text-sm text-primary">{t("Поріг входу:")} {role.entryBarrier}</p><p className="mt-2 text-sm text-muted-foreground">{role.reason}</p></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>{t("План виходу на компанію")}</CardTitle></CardHeader><CardContent><ol className="list-decimal space-y-3 pl-5 text-sm text-muted-foreground">{result.pathfinder.contacts.map((contact, i) => <li key={i}>{contact}</li>)}</ol></CardContent></Card>
          {result.pathfinder.recommendation && <p className="rounded-xl bg-primary/10 p-4 text-sm text-primary">{result.pathfinder.recommendation}</p>}
          <DraftText title={t("Перше повідомлення у LinkedIn")} text={result.pathfinder.outreach} actions={vacancyId ? (context?.appliedVacancyIds.includes(vacancyId) ? <Link href="/applications" className="text-sm text-primary underline">{t("Вакансія вже у трекері →")}</Link> : <Button variant="outline" size="sm" disabled={busy} onClick={() => track(vacancyId, result.pathfinder.outreach)}>{t("Додати вакансію в Трекер")}</Button>) : <Link href="/vacancies" className="text-sm text-primary underline">{t("Оберіть вакансію з бази для збереження в Трекер")}</Link>} />
          <Card><CardHeader><CardTitle>{t("Діагностика воронки")}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm">{t("Відгуків:")} {result.funnel.total} {t("· Відповідей:")} {result.funnel.replied} {t("· Оферів:")} {result.funnel.offers} {t("· Частка відповідей:")} {result.funnel.responseRate == null ? "—" : `${result.funnel.responseRate}%`}</p>{result.funnel.recommendations.map((text, i) => <p key={i} className="text-sm text-muted-foreground">{text}</p>)}<Link href="/applications" className="text-sm text-primary">{t("Перейти до трекера →")}</Link></CardContent></Card>
        </>}
        {tab === 3 && <>
          <Card><CardHeader><CardTitle>{t("Маршрут підготовки")}</CardTitle></CardHeader><CardContent className="space-y-3">{result.preparation.length ? result.preparation.map((item, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-4"><div><h3 className="font-semibold">{item.skill}</h3><p className="mt-1 text-sm text-muted-foreground">{item.reason}</p></div><Link href={item.href} className={buttonVariants({ variant: "outline" })}>{t("Тренувати тему")}<ArrowRightIcon /></Link></div>) : <p className="text-sm text-muted-foreground">{t("Недостатньо вимог вакансії для визначення прогалин.")}</p>}</CardContent></Card>
          <DraftText title={t("Самопрезентація для скринінгу")} text={result.tailored.elevatorPitch} emptyMessage={result.tailored.draftIssues?.elevatorPitch} />
        </>}
      </>}
    </div>
      </div>
    </details>
  </div>;
}
