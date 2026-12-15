"use client";

import { HrPromptError, hrResponse } from "./hr-response";

import Link from "next/link";
import { useState } from "react";
import { CopyIcon, LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HrUserCase } from "@/features/hr-agent/cases";
import type { HrTailorContext, HrTailorContextInput, HrTailorPreview } from "@/features/hr-agent/tailoring";

export function HrTailorPanel({ input, sourceKey, ready, loading, aiConfigured, cases, draftLanguage, onSaved, onTrack }: { input: HrTailorContextInput; sourceKey: string; ready: boolean; loading: boolean; aiConfigured: boolean; cases: HrUserCase[]; draftLanguage: "uk" | "en"; onSaved?: (saved: { documentId: string; versionId: string }) => void; onTrack?: () => void; }) {
  const t = (uk: string, en: string) => input.language === "en" ? en : uk;
  const [sourceState, setSource] = useState<{ key: string; context: HrTailorContext } | null>(null);
  const source = sourceState?.key === sourceKey ? sourceState.context : null;
  const [experienceId, setExperienceId] = useState("");
  const [indices, setIndices] = useState<number[]>([]);
  const [includeSummary, setIncludeSummary] = useState(true);
  const [caseLinks, setCaseLinks] = useState<Record<number, { caseId: string; confirmed: boolean }>>({});
  const [busy, setBusy] = useState<"load" | "generate" | "save" | null>(null);
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  const [notice, setNotice] = useState<{ key: string; text: string } | null>(null);
  const [previewState, setPreview] = useState<{ key: string; preview: HrTailorPreview } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [savedState, setSaved] = useState<{ key: string; href: string } | null>(null);
  const configKey = JSON.stringify([sourceKey, source?.sourceHash, experienceId, indices, includeSummary, draftLanguage, caseLinks]);
  const preview = previewState?.key === configKey ? previewState.preview : null;
  const saved = savedState?.key === configKey ? savedState : null;
  const job = source?.jobs.find(item => item.id === experienceId);
  const disabled = !!busy || loading;
  async function request(path: string, body: unknown) {
    const response = await fetch(`/api/hr-agent/tailor${path}?language=${input.language}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    return hrResponse(response, input.language, path === "/apply" ?
      t("Збереження не підтверджено. Перевірте чернетки перед повторною спробою.", "Save not confirmed. Check your drafts before trying again.") :
      t("Не вдалося виконати запит.", "The request failed."));
  }
  function fail(error: unknown, saving = false) {
    setError({ key: sourceKey, text: error instanceof HrPromptError ? error.message : saving ?
      t("Збереження не підтверджено. Перевірте чернетки перед повторною спробою.", "Save not confirmed. Check your drafts before trying again.") :
      t("Спробуйте ще раз.", "Please retry.") });
  }
  async function load() {
    setBusy("load"); setError(null); setPreview(null); setSaved(null); setNotice(null);
    try {
      const { context } = await request("/context", input);
      if (input.resumeId && context.resume.id !== input.resumeId || input.resumeBuilderDocumentId && context.resume.id !== input.resumeBuilderDocumentId) throw new HrPromptError(t("Завантажено інше резюме. Оновіть джерела.", "A different resume was loaded. Refresh the sources."));
      setSource({ key: sourceKey, context }); setExperienceId(context.jobs.find((item: HrTailorContext["jobs"][number]) => item.bullets.length)?.id || ""); setIndices([]); setCaseLinks({}); setSelected([]);
    } catch (error) { setSource(null); fail(error); } finally { setBusy(null); }
  }
  async function generate() {
    if (!source || !job) return;
    setBusy("generate"); setError(null); setPreview(null); setSaved(null); setSelected([]); setNotice(null);
    try {
      const { preview } = await request("", { ...input, sourceHash: source.sourceHash, draftLanguage, experienceId, bulletIndices: indices, includeSummary, caseLinks: indices.filter(index => caseLinks[index]?.caseId).map(index => ({ bulletIndex: index, ...caseLinks[index] })) });
      if (preview.sourceHash !== source.sourceHash || preview.source.resume.id !== source.resume.id) throw new HrPromptError(t("Результат не відповідає вибраним джерелам. Повторіть завантаження.", "The result does not match the selected sources. Reload them."));
      setPreview({ key: configKey, preview });
    } catch (error) { fail(error); } finally { setBusy(null); }
  }
  async function save() {
    if (!preview) return;
    setBusy("save"); setError(null);
    try { const { saved } = await request("/apply", { previewId: preview.id, itemIds: selected, language: input.language }); setSaved({ key: configKey, href: saved.href }); onSaved?.({ documentId: saved.documentId, versionId: saved.versionId }); }
    catch (error) { fail(error, true); } finally { setBusy(null); }
  }
  return <div className="space-y-4" data-testid="hr-tailor-panel">
    <p className="text-sm leading-6 text-muted-foreground">{t("Адаптуйте короткий профіль і до трьох пунктів однієї посади під вимоги вакансії. Спочатку перевірте «до / після», потім позначте зміни для окремої копії резюме.", "Tailor your summary and up to three bullets from one role to this job. Review before and after, then select changes for a separate resume copy.")}</p>
    {!ready && <p className="text-sm text-warning-foreground">{t("Оберіть резюме та вакансію.", "Choose a resume and a job.")}</p>}
    <Button variant="outline" disabled={disabled || !ready} onClick={load}>{busy === "load" && <LoaderCircleIcon className="animate-spin" />}{source ? t("Оновити вихідні пункти", "Reload source bullets") : t("Завантажити пункти для адаптації", "Load bullets to tailor")}</Button>
    {error?.key === sourceKey && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm leading-6 text-red-800 dark:text-red-300">{error.text}</p>}
    {notice?.key === sourceKey && <p role="status" className="text-sm text-muted-foreground">{notice.text}</p>}
    {source && <>
      <p className="text-xs leading-6 text-muted-foreground">{source.resume.title} · {source.vacancy.title}</p>
      {!source.canSave && <div className="space-y-2 rounded-xl border border-warning-foreground/25 bg-warning p-4 text-sm leading-6 text-warning-foreground"><p>{t("Для PDF доступні пропозиції та копіювання. Перед збереженням версії імпортуйте PDF у конструктор, перевірте компанії, посади та дати й виберіть цю чернетку на першому кроці. Рядки PDF не переносимо до випадкової посади.", "PDF suggestions can be reviewed and copied. To save a version, import the PDF into Resume Builder, review companies, roles and dates, then select that draft in the first step. PDF lines are not assigned to an arbitrary role.")}</p><Link className="font-semibold underline" href="/resume-builder">{t("Відкрити конструктор для імпорту PDF", "Open Resume Builder to import the PDF")}</Link></div>}
      <label className="grid gap-2 text-sm font-medium">{t("Посада й компанія для цих змін", "Role and company for these changes")}<select disabled={disabled} value={experienceId} onChange={event => { setExperienceId(event.target.value); setIndices([]); setCaseLinks({}); setSelected([]); }} className="h-10 w-full min-w-0 rounded-lg border bg-card px-2 text-sm">{source.jobs.filter(item => item.bullets.length).map(item => <option key={item.id} value={item.id}>{item.position || t("Розпізнані пункти PDF — перевірте роль", "Recognized PDF bullets — verify the role")} {item.company && `· ${item.company}`} {item.startDate && `· ${item.startDate} — ${item.isCurrent ? t("дотепер", "Present") : item.endDate}`}</option>)}</select></label>
      {!source.jobs.some(item => item.bullets.length) && <p className="text-sm text-warning-foreground">{t("Пункти досвіду не знайдено. Додайте або перевірте їх у конструкторі.", "No experience bullets were found. Add or review them in Resume Builder.")}</p>}
      <p className="text-xs leading-6 text-muted-foreground">{t("Перевірте, що обрали потрібну посаду. Її назва, компанія, дати та порядок інших пунктів не змінюються.", "Verify the selected role. Its title, company, dates and the order of other bullets are preserved.")}</p>
      <fieldset className="space-y-3"><legend className="mb-2 text-sm font-semibold">{t("Які пункти адаптувати? Від 1 до 3", "Which bullets should change? Select 1–3")}</legend>{job?.bullets.map((text, index) => <div key={index} className="space-y-3 rounded-xl border bg-card p-4"><label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1" checked={indices.includes(index)} disabled={disabled || !text.trim() || !indices.includes(index) && indices.length >= 3} onChange={event => { setIndices(values => event.target.checked ? [...values, index] : values.filter(value => value !== index)); setSelected([]); }} /><span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</span></label>
        {indices.includes(index) && source.canSave && <div className="space-y-2 border-t pt-3"><label className="grid gap-2 text-xs font-medium">{t("Додати факти з вашого кейсу — необов’язково", "Add facts from a case — optional")}<select className="h-10 w-full min-w-0 rounded-lg border bg-card px-2 text-sm" value={caseLinks[index]?.caseId || ""} disabled={disabled} onChange={event => { setCaseLinks(values => ({ ...values, [index]: { caseId: event.target.value, confirmed: false } })); setSelected([]); }}><option value="">{t("Лише оригінальний пункт", "Original bullet only")}</option>{cases.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>{caseLinks[index]?.caseId && <label className="flex items-start gap-2 text-xs leading-6"><input type="checkbox" className="mt-1" disabled={disabled} checked={caseLinks[index].confirmed} onChange={event => { setCaseLinks(values => ({ ...values, [index]: { ...values[index], confirmed: event.target.checked } })); setSelected([]); }} /><span>{t("Підтверджую: цей кейс відбувся саме на вибраній посаді в цій компанії, і це мої особисті дії.", "I confirm this case happened in this role at this company, and these were my own actions.")}</span></label>}</div>}
      </div>)}</fieldset>
      <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1" disabled={disabled} checked={includeSummary} onChange={event => { setIncludeSummary(event.target.checked); setSelected([]); }} /><span>{t("Також адаптувати короткий профіль «Про себе»", "Also tailor the summary")}</span></label>
      <p className="text-sm font-medium">{t("Мова запропонованих змін", "Language of suggested changes")}: {draftLanguage === "uk" ? "Українська" : "English"} · <span className="font-normal text-muted-foreground">{t("змінюється над робочим простором", "change it above this workspace")}</span></p>
      <p className="text-xs leading-6 text-muted-foreground">{t("Мова застосовується лише до запропонованих змін. Інші секції не перекладаються. AI отримає опис вакансії, факти вибраного резюме й явно прив’язаних кейсів.", "The language applies only to suggested changes. Other sections are not translated. AI receives the job description, selected resume facts and explicitly linked cases.")}</p>
      {!aiConfigured && <p className="text-sm text-warning-foreground">{t("AI на цьому сервері не налаштовано. Перегляд вихідних пунктів доступний; для генерації потрібен налаштований AI.", "AI is not configured on this server. Source bullets are available; generating suggestions requires configured AI.")}</p>}
      <Button onClick={generate} disabled={disabled || !aiConfigured || indices.length === 0 || indices.some(index => caseLinks[index]?.caseId && !caseLinks[index].confirmed)}>{busy === "generate" && <LoaderCircleIcon className="animate-spin" />}{t("Підготувати порівняння «до / після»", "Prepare before and after")}</Button>
    </>}
    {preview && <div className="space-y-4">
      {!preview.items.length && <p role="status" className="text-sm">{t("Нових формулювань не запропоновано: текст залишився без змін.", "No new wording was suggested; the text is unchanged.")}</p>}
      {preview.items.map(item => <article key={item.id} className="space-y-3 rounded-xl border bg-card p-4"><h3 className="font-semibold">{item.kind === "summary" ? t("Про себе", "Summary") : t(`Пункт досвіду ${item.bulletIndex! + 1}`, `Experience bullet ${item.bulletIndex! + 1}`)}</h3><div className="grid min-w-0 gap-3 lg:grid-cols-2"><div className="min-w-0 rounded-lg bg-muted p-3"><h4 className="text-xs font-semibold text-muted-foreground">{t("До", "Before")}</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]">{item.before || t("Порожньо", "Empty")}</p></div><div className="min-w-0 rounded-lg bg-info p-3"><h4 className="text-xs font-semibold text-primary">{t("Після", "After")}</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]">{item.after}</p></div></div><details className="text-xs leading-6"><summary className="cursor-pointer font-semibold">{t("Перевірити джерела фактів", "Check fact sources")}</summary>{item.evidence.map(source => <blockquote key={source.id} className="mt-2 whitespace-pre-wrap border-l-2 pl-3 [overflow-wrap:anywhere]">{source.caseId ? cases.find(item => item.id === source.caseId)?.title || t("Кейс", "Case") : t("Вибране резюме", "Selected resume")}: {source.quote}</blockquote>)}</details><div className="flex flex-wrap gap-3"><Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(item.after); setNotice({ key: sourceKey, text: t("Скопійовано.", "Copied.") }); } catch { setNotice({ key: sourceKey, text: t("Виділіть текст і скопіюйте вручну.", "Select the text and copy it manually.") }); } }}><CopyIcon />{t("Копіювати", "Copy")}</Button>{preview.source.canSave && <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={disabled || !!saved} checked={selected.includes(item.id)} onChange={event => setSelected(values => event.target.checked ? [...values, item.id] : values.filter(value => value !== item.id))} />{t("Перевірено — включити в копію", "Reviewed — include in copy")}</label>}</div></article>)}
      {preview.source.canSave && <div className="space-y-3 rounded-xl border border-info-foreground/25 bg-info p-4"><p className="text-sm leading-6">{t("Збережемо лише позначені зміни в окрему чернетку для цієї вакансії. Вихідна чернетка та активний PDF залишаться без змін.", "Only checked changes are saved in a separate draft for this job. The source draft and active PDF remain unchanged.")}</p><Button disabled={disabled || !selected.length || !!saved} onClick={save}>{busy === "save" && <LoaderCircleIcon className="animate-spin" />}{t("Зберегти окрему версію для компанії", "Save a separate version for this company")}</Button>{saved && <p role="status" className="text-sm font-medium text-success-foreground">{t("Окрему чернетку збережено.", "A separate draft has been saved.")} <Link className="underline" href={saved.href}>{t("Відкрити цю копію", "Open this copy")}</Link>{onTrack && <Button className="mt-3" variant="outline" onClick={onTrack}>{t("Зафіксувати відправлений відгук", "Record the submitted application")}</Button>}</p>}</div>}
      <p className="text-xs leading-6 text-muted-foreground">{t("Перегляд діє 30 хвилин. Перевірте зміст і власну роль перед застосуванням; перевірка джерел не замінює вашу перевірку фактів.", "The preview lasts 30 minutes. Check the meaning and your contribution before applying it; source checks do not replace your fact review.")}</p>
    </div>}
  </div>;
}
