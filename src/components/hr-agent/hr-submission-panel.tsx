"use client";

import { HrPromptError, hrResponse, matchesReceipt, validReview } from "./hr-response";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { HrAgentContext } from "@/features/hr-agent/types";
import type { HrPrescreenAnswer } from "@/features/hr-agent/recruiting";
import type { HrSubmissionContext } from "@/features/hr-agent/submissions";
export interface SavedTailoredCopy { documentId: string; versionId: string }
const area = "w-full min-w-0 rounded-lg border bg-card p-3 text-sm font-normal leading-6";
export function HrSubmissionPanel({ visit, resume, selectedVacancyId, externalVacancyText, language, tailored, answer, onRecorded }: { visit: number; resume: HrAgentContext["resume"]; selectedVacancyId?: string; externalVacancyText?: string; language: "uk" | "en"; tailored: SavedTailoredCopy | null; answer: HrPrescreenAnswer | null; onRecorded?: () => void }) {
  const t = (uk: string, en: string) => language === "en" ? en : uk;
  const [useTailored, setUseTailored] = useState(false);
  const [title, setTitle] = useState(externalVacancyText?.split(/\r?\n/).find(value => value.trim())?.slice(0, 200) ?? "");
  const [company, setCompany] = useState(""); const [url, setUrl] = useState("");
  const [sentAt, setSentAt] = useState("");
  const [answers, setAnswers] = useState<{ question: string; answer: string }[]>([]);
  // Confirmation belongs to this visit, even if the user returns without
  // changing the form. Their hand-entered answers survive navigation.
  const [confirmedVisit, setConfirmedVisit] = useState<number | null>(null);
  const confirmed = confirmedVisit === visit;
  const setConfirmed = (checked: boolean) => setConfirmedVisit(checked ? visit : null);
  const [busy, setBusy] = useState(false);
  const [contextState, setContext] = useState<{ key: string; context: HrSubmissionContext } | null>(null);
  const [errorState, setErrorState] = useState<{ language: string; text: string } | null>(null);
  const error = errorState?.language === language ? errorState.text : "";
  const setError = (text: string) => setErrorState({ language, text });
  const [saved, setSaved] = useState<{ key: string; href: string } | null>(null);
  const requestId = useRef<{ key: string; id: string } | null>(null);
  const selection = { ...(selectedVacancyId ? { selectedVacancyId } : { externalVacancy: { title: title.trim(), companyName: company.trim(), description: externalVacancyText?.trim() || "", ...(url.trim() ? { url: url.trim() } : {}) } }), ...(useTailored && tailored ? { resumeBuilderDocumentId: tailored.documentId, resumeBuilderVersionId: tailored.versionId } : resume?.source === "uploaded" ? { resumeId: resume.id } : { resumeBuilderDocumentId: resume?.builderDocumentId || resume?.id }), language };
  const { language: _language, ...semanticSelection } = selection; void _language;
  const sourceKey = JSON.stringify(semanticSelection);
  const context = contextState?.key === sourceKey ? contextState.context : null;
  const saveKey = JSON.stringify([sourceKey, context?.reviewHash, answers, sentAt]);
  const ready = !!resume && (!!selectedVacancyId || title.trim().length >= 2 && !!company.trim() && (externalVacancyText?.trim().length ?? 0) >= 40);
  const unconfirmed = t("Не вдалося підтвердити збереження. Перевірте трекер перед повторною спробою.", "Save not confirmed. Check the tracker before trying again.");
  async function request(path: string, body: unknown) {
    const response = await fetch(`/api/hr-agent/submissions${path}?language=${language}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store",
    });
    if (response.status === 409 || response.status === 404) {
      setConfirmed(false); setContext(null); requestId.current = null;
    }
    if (!path && response.status >= 500) throw new HrPromptError(unconfirmed);
    return hrResponse(response, language, path ? t("Повторіть перевірку.", "Please retry the review.") : unconfirmed);
  }
  async function load() {
    if (busy || !ready) return;
    setBusy(true); setError(""); setContext(null); setConfirmed(false); setSaved(null);
    try {
      const { context } = await request("/context", selection);
      if (!validReview(context) || context?.resume?.id !== (useTailored && tailored ? tailored.documentId : resume?.id)
        || (useTailored && tailored && context.resume.versionId !== tailored.versionId)
        || context.vacancy?.id !== (selectedVacancyId ?? null) || !context.reviewHash) {
        throw new HrPromptError(t("Джерела не збігаються. Перевірте їх повторно.", "The sources don’t match. Review them again."));
      }
      setContext({ key: sourceKey, context });
    } catch (error) {
      setError(error instanceof HrPromptError ? error.message : t("Повторіть перевірку.", "Please retry the review."));
    } finally { setBusy(false); }
  }
  async function save() {
    if (busy || !context || !confirmed || !sentAt || saved?.key === saveKey) return;
    setBusy(true); setError("");
    try {
      if (requestId.current?.key !== saveKey) requestId.current = { key: saveKey, id: crypto.randomUUID() };
      const timestamp = new Date(sentAt).toISOString();
      const data = await request("", { ...selection, requestId: requestId.current.id, reviewHash: context.reviewHash, sentAt: timestamp, confirmed: true, answers });
      if (!matchesReceipt(data, context, timestamp, answers)) throw new HrPromptError(unconfirmed);
      setSaved({ key: saveKey, href: data.href }); setConfirmed(false); onRecorded?.();
    } catch (error) {
      setError(error instanceof HrPromptError ? error.message : unconfirmed);
    } finally { setBusy(false); }
  }
  function updateAnswer(index: number, field: "question" | "answer", value: string) { setAnswers(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item)); setConfirmed(false); }
  return <div className="space-y-4" data-native-i18n data-testid="hr-submission-panel">
    <p className="text-sm leading-6 text-muted-foreground">{t("Після відправки на сайті роботодавця зафіксуйте, яке резюме й відповіді ви надіслали. Тут зберігаємо знімок для трекера; повідомлення роботодавцю не надсилається.", "After submitting on the employer’s site, record the resume and answers you sent. This saves a snapshot in your tracker; it does not message the employer.")}</p>
    {!selectedVacancyId && <div className="grid gap-3 rounded-xl border bg-card p-4"><label className="grid gap-2 text-sm">{t("Назва зовнішньої вакансії", "External job title")}<Input maxLength={200} value={title} disabled={busy} onChange={e => { setTitle(e.target.value); setConfirmed(false); }} /></label><label className="grid gap-2 text-sm">{t("Компанія", "Company")}<Input maxLength={200} value={company} disabled={busy} onChange={e => { setCompany(e.target.value); setConfirmed(false); }} /></label><label className="grid gap-2 text-sm">{t("Посилання на вакансію — необов’язково", "Job link — optional")}<Input type="url" maxLength={1000} value={url} disabled={busy} onChange={e => { setUrl(e.target.value); setConfirmed(false); }} /></label><p className="text-xs text-muted-foreground">{t("Використаємо вставлений опис вакансії. У трекері вакансія буде позначена як додана вручну.", "Uses the job description you pasted. The tracker will label the job as manually added.")}</p></div>}
    {tailored && <label className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm leading-6"><input type="checkbox" checked={useTailored} disabled={busy} onChange={e => { setUseTailored(e.target.checked); setConfirmed(false); }} className="mt-1" /><span>{t("Використати адаптовану копію, щойно збережену для цієї вакансії", "Use the tailored copy just saved for this job")}<span className="block text-xs text-muted-foreground">{t("Зафіксуємо саме збережений ID версії, навіть якщо копію згодом редагуватимуть.", "Records the exact saved version ID, even if the copy is edited later.")}</span></span></label>}
    <Button variant="outline" disabled={busy || !ready} onClick={load}>{t("Перевірити резюме для знімка", "Review the resume to archive")}</Button>
    {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-red-800 dark:text-red-300">{error}</p>}
    {context && <div className="space-y-3 rounded-xl border bg-card p-4"><h2 className="font-semibold">{context.resume.title}</h2><p className="text-sm">{context.vacancy.title} · {context.vacancy.companyName}</p><p className="text-xs leading-6 text-muted-foreground">{context.resume.versionId ? `${t("Версія", "Version")}: ${context.resume.versionId}` : t("Завантажений файл: збережемо витягнутий текст і посилання на оригінал.", "Uploaded file: stores its extracted text and a link to the original.")}</p><details><summary className="cursor-pointer text-sm font-medium">{t("Переглянути текст цієї версії", "Review this version’s text")}</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{context.resume.text}</pre></details><p className="text-xs leading-6 text-muted-foreground">{t("Знімок збереже дані версії, а не бінарну копію експортованого PDF. Пізніші зміни оригіналу не перепишуть архів.", "The snapshot stores version data, not a binary copy of the exported PDF. Later source edits will not overwrite the archive.")}</p></div>}
    <label className="grid gap-2 text-sm font-medium">{t("Коли ви фактично відправили відгук", "When you actually submitted")}<Input type="datetime-local" required value={sentAt} disabled={busy} onChange={e => { setSentAt(e.target.value); setConfirmed(false); }} /></label>
    <div className="space-y-3"><h3 className="font-semibold">{t("Фінальні відповіді — що саме надіслали", "Final answers — what you actually sent")}</h3><p className="text-xs leading-6 text-muted-foreground">{t("Можна вставити власний фінальний текст. Архів не переписує й не перекладає ваші відповіді.", "You can paste your own final wording. The archive does not rewrite or translate answers.")}</p><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={busy || answers.length >= 5} onClick={() => { setAnswers(items => [...items, { question: "", answer: "" }]); setConfirmed(false); }}>{t("Додати питання й відповідь", "Add a question and answer")}</Button>{answer?.status === "ready" && <><Button variant="outline" size="sm" disabled={busy || answers.length >= 5} onClick={() => { setAnswers(items => [...items, { question: answer.question, answer: answer.shortAnswer }]); setConfirmed(false); }}>{t("Взяти коротку з пре-скринінгу", "Use the short pre-screening answer")}</Button><Button variant="outline" size="sm" disabled={busy || answers.length >= 5} onClick={() => { setAnswers(items => [...items, { question: answer.question, answer: answer.longAnswer }]); setConfirmed(false); }}>{t("Взяти розгорнуту з пре-скринінгу", "Use the detailed pre-screening answer")}</Button></>}</div>{answers.map((item, i) => <div key={i} className="space-y-3 rounded-xl border bg-card p-4"><label className="grid gap-2 text-sm">{t("Питання", "Question")} {i + 1}<textarea className={area} rows={2} maxLength={3000} disabled={busy} value={item.question} onChange={e => updateAnswer(i, "question", e.target.value)} /></label><label className="grid gap-2 text-sm">{t("Надіслана відповідь", "Sent answer")}<textarea className={area} rows={4} maxLength={6000} disabled={busy} value={item.answer} onChange={e => updateAnswer(i, "answer", e.target.value)} /></label><Button variant="ghost" size="sm" disabled={busy} onClick={() => { setAnswers(items => items.filter((_, index) => index !== i)); setConfirmed(false); }}>{t("Прибрати цю відповідь", "Remove this answer")}</Button></div>)}</div>
    <label className="flex items-start gap-3 rounded-xl border border-info-foreground/25 bg-info p-4 text-sm leading-6"><input type="checkbox" className="mt-1" checked={confirmed && !!context} disabled={busy || !context || !sentAt} onChange={e => setConfirmed(e.target.checked)} /><span>{t("Підтверджую: я вже надіслав саме цю версію резюме та наведені фінальні відповіді.", "I confirm I already sent this resume version and these final answers.")}</span></label>
    <Button disabled={busy || !context || !confirmed || !sentAt || answers.some(item => item.question.trim().length < 3 || !item.answer.trim()) || saved?.key === saveKey} onClick={save}>{busy ? t("Зберігаємо…", "Saving…") : t("Зберегти знімок відгуку в трекері", "Save the submission snapshot in tracker")}</Button>
    {saved?.key === saveKey && <p role="status" className="rounded-xl bg-success p-4 text-sm font-medium text-success-foreground">{t("Знімок збережено. Попередні статуси й нотатки відгуку збережені.", "Snapshot saved. Existing application statuses and notes are preserved.")} <Link className="underline" href={saved.href}>{t("Відкрити картку відгуку", "Open the application workspace")}</Link></p>}
  </div>;
}
