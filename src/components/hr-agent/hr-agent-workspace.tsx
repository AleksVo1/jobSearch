"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon, CompassIcon, CopyIcon, LoaderCircleIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { HrAgentContext, HrAgentResult } from "@/features/hr-agent/types";

const tabs = ["Аудит LinkedIn та резюме", "Підбір вакансій", "Шляхи отримання роботи", "Підготовка до інтерв’ю"];
const fieldClass = "grid gap-2 text-sm font-medium text-slate-700";

async function requestJson(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Не вдалося виконати запит.");
  return data;
}

function DraftText({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
    <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{title}</h3><Button variant="outline" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); } catch { setError(true); } }}><CopyIcon />{copied ? "Скопійовано" : "Копіювати"}</Button></div>
    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{text || "Недостатньо даних для підготовки тексту."}</p>
    {error && <p role="alert" className="text-sm text-red-700">Копіювання недоступне. Виділіть текст вручну.</p>}
  </div>;
}

export function HrAgentWorkspace() {
  const [context, setContext] = useState<HrAgentContext | null>(null);
  const [result, setResult] = useState<HrAgentResult | null>(null);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [linkedinText, setLinkedinText] = useState("");
  const [vacancyId, setVacancyId] = useState("");
  const [externalText, setExternalText] = useState("");
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [useAi, setUseAi] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try { const data = await requestJson("/api/hr-agent"); setContext(data); setLinkedinUrl(data.resume?.linkedinUrl || ""); }
    catch (e) { setError(e instanceof Error ? e.message : "Не вдалося завантажити дані."); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let cancelled = false;
    requestJson("/api/hr-agent").then(data => {
      if (!cancelled) { setContext(data); setLinkedinUrl(data.resume?.linkedinUrl || ""); }
    }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Не вдалося завантажити дані."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function analyze() {
    setBusy(true); setError(""); setNotice(""); setResult(null);
    try {
      const data = await requestJson("/api/hr-agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ linkedinUrl, linkedinText, selectedVacancyId: vacancyId || undefined, externalVacancyText: vacancyId ? undefined : externalText, useAi }) });
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Помилка аналізу."); }
    finally { setBusy(false); }
  }

  async function save(body: { linkedinUrl?: string; summary?: string }) {
    setBusy(true); setError(""); setNotice("");
    try { await requestJson("/api/hr-agent/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, documentId: context?.resume?.builderDocumentId || undefined }) }); setNotice("Збережено нову версію в конструкторі резюме."); }
    catch (e) { setError(e instanceof Error ? e.message : "Помилка збереження."); }
    finally { setBusy(false); }
  }

  async function importPdf(file?: File) {
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { const form = new FormData(); form.append("file", file); const data = await requestJson("/api/hr-agent/import-pdf", { method: "POST", body: form }); setLinkedinText(data.text); setNotice("Текст PDF імпортовано. Перевірте його перед аналізом."); }
    catch (e) { setError(e instanceof Error ? e.message : "Помилка імпорту PDF."); }
    finally { setBusy(false); }
  }

  async function track(id: string) {
    if (context?.appliedVacancyIds.includes(id)) { setNotice("Ця вакансія вже є у трекері."); return; }
    setBusy(true); setError("");
    try { await requestJson("/api/applications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ vacancyId: id, applicationDate: new Date().toISOString(), notes: result?.tailored.coverLetter?.slice(0, 4000) || null }) }); setContext(previous => previous ? { ...previous, appliedVacancyIds: [...previous.appliedVacancyIds, id] } : previous); setNotice("Відгук додано до трекера. Лист надсилається роботодавцю вручну."); }
    catch (e) { setError(e instanceof Error ? e.message : "Не вдалося додати відгук."); }
    finally { setBusy(false); }
  }

  const metrics = result?.metrics;
  const kpis = [
    ["Оцінка LinkedIn", metrics?.linkedinScore, "/ 100"],
    ["Узгодженість із резюме", metrics?.consistency, "%"],
    ["Збіг із вакансією", metrics?.targetMatch, "%"],
    ["Топ-збіги в базі", metrics?.topMatches, ""],
  ] as const;

  return <div className="flex min-w-0 flex-col gap-6">
    <section className="rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 p-6 text-white sm:p-8">
      <div className="mb-4 flex items-center gap-2 text-sm text-blue-200"><CompassIcon className="size-5" />КАР’ЄРНИЙ РОБОЧИЙ ПРОСТІР</div>
      <h1 className="text-3xl font-semibold">HR Агент</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100">Поєднайте резюме, LinkedIn і вакансії, щоб обрати наступний крок: покращити профіль, підготувати відгук або закрити прогалини в навичках.</p>
    </section>
    {loading ? <p role="status" className="flex items-center gap-2"><LoaderCircleIcon className="size-4 animate-spin" />Завантаження джерел…</p> : !context ? <Button onClick={load}>Завантажити повторно</Button> : null}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {context?.warnings.map((warning, i) => <p key={i} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>)}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    <div className="grid gap-4 xl:grid-cols-3">
      <Card><CardHeader><CardTitle>01 · LinkedIn</CardTitle></CardHeader><CardContent className="space-y-4">
        <label className={fieldClass}>Посилання на профіль<Input type="url" placeholder="https://www.linkedin.com/in/your-name" value={linkedinUrl} maxLength={500} disabled={busy} onChange={e => { setLinkedinUrl(e.target.value); setResult(null); }} /></label>
        <details open><summary className="cursor-pointer text-sm text-blue-700">Вставити текст / PDF профілю</summary><div className="mt-3 space-y-3"><label className={fieldClass}>Текст LinkedIn<textarea className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50" rows={6} maxLength={30000} placeholder="Headline, About, Experience, Skills…" value={linkedinText} disabled={busy} onChange={e => { setLinkedinText(e.target.value); setResult(null); }} /></label><label className={fieldClass}>Імпортувати PDF<input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e => { void importPdf(e.target.files?.[0]); e.target.value = ""; }} className="w-full text-xs" /></label></div></details>
        <p className="text-xs leading-5 text-slate-500">Посилання зберігається у конструкторі. Для аудиту потрібен текст або PDF: LinkedIn автоматично не завантажується.</p>
        <Button variant="outline" disabled={busy || loading || !linkedinUrl} onClick={() => save({ linkedinUrl })}>Зберегти LinkedIn</Button>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>02 · Ваше резюме</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="rounded-xl bg-blue-50 p-4"><p className="font-medium text-slate-900">{context?.resume?.title || "Резюме ще не підключене"}</p><p className="mt-2 text-sm text-slate-600">ATS-бал: {context?.resume?.atsScore ?? "не перевірено"}</p></div>
        <p className="text-sm leading-6 text-slate-500">Аналіз використовує резюме з платформи. Рекомендації не додають непідтверджений досвід.</p>
        <div className="flex flex-wrap gap-2"><Link href="/resume" className={buttonVariants({ variant: "outline" })}>Моє резюме</Link><Link href="/resume-builder" className={buttonVariants({ variant: "outline" })}>Конструктор<ArrowRightIcon /></Link></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>03 · Цільова вакансія</CardTitle></CardHeader><CardContent className="space-y-4">
        <label className={fieldClass}>Вакансія з бази<select value={vacancyId} disabled={busy || loading} onChange={e => { setVacancyId(e.target.value); setResult(null); }} className="h-10 w-full min-w-0 rounded-lg border bg-white px-2 text-sm"><option value="">Вставити зовнішню вакансію</option>{context?.vacancies.map(v => <option key={v.id} value={v.id}>{v.title} · {v.companyName} ({v.source})</option>)}</select></label>
        {!vacancyId && <label className={fieldClass}>Опис зовнішньої вакансії<textarea className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50" rows={6} maxLength={20000} value={externalText} disabled={busy} onChange={e => { setExternalText(e.target.value); setResult(null); }} placeholder="Посада, компанія, вимоги…" /></label>}
        <Link href="/vacancies" className="text-sm text-blue-700 hover:underline">Переглянути всі вакансії →</Link>
      </CardContent></Card>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-4"><label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={useAi} disabled={busy} onChange={e => { setUseAi(e.target.checked); setResult(null); }} />AI-адаптація та пояснення (резюме й текст профілю буде передано AI)</label><Button disabled={busy || loading || !context} onClick={analyze} className="bg-blue-600 text-white hover:bg-blue-700">{busy && <LoaderCircleIcon className="animate-spin" />}Проаналізувати профіль</Button></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map(([label, value, suffix]) => <Card key={label}><CardContent className="p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-3 text-2xl font-semibold">{value == null ? "—" : `${value}${suffix}`}</p><p className="mt-1 text-xs text-slate-500">{value == null ? "Недостатньо даних" : "Орієнтовна оцінка за наданими даними"}</p></CardContent></Card>)}</div>
    <div role="tablist" aria-label="Інструменти HR агента" className="flex flex-wrap gap-2">{tabs.map((label, i) => <Button key={label} role="tab" id={`hr-tab-${i}`} aria-controls={`hr-panel-${i}`} aria-selected={tab === i} variant={tab === i ? "default" : "outline"} onClick={() => setTab(i)}>{label}</Button>)}</div>
    <div role="tabpanel" id={`hr-panel-${tab}`} aria-labelledby={`hr-tab-${tab}`} className="space-y-4">
      {!result ? <Card><CardContent className="p-8 text-center text-sm text-slate-500">Додайте джерела та запустіть аналіз. Тут з’являться персональні рекомендації.</CardContent></Card> : <>
        <div className="text-xs text-slate-500">Аналіз: {new Date(result.generatedAt).toLocaleString("uk-UA")} · {result.ai.available ? "AI-пояснення доступне" : "Детермінований аналіз"}</div>
        {result.ai.reason && <p className="text-xs text-slate-500">{result.ai.reason}</p>}
        {result.warnings.map((warning, i) => <p key={i} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>)}
        {tab === 0 && <>
          {result.audit.map((item, i) => <Card key={i}><CardHeader><CardTitle>{item.section}</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 md:grid-cols-2"><div className="rounded-xl bg-slate-50 p-4"><p className="mb-2 text-xs font-semibold text-slate-500">ЗАРАЗ</p><p className="whitespace-pre-wrap text-sm">{item.current || "Не надано"}</p></div><DraftText title="Як покращити" text={item.suggested} /></div><p className="text-sm text-slate-500">{item.reason}</p></CardContent></Card>)}
          <DraftText title="Summary для резюме · перевірте перед застосуванням" text={result.tailored.summary} />
          <Button disabled={busy || !result.tailored.summary || !context?.resume?.builderDocumentId} onClick={() => save({ summary: result.tailored.summary })}>Застосувати Summary в конструкторі</Button>
          {result.tailored.experienceBullets.length > 0 && <DraftText title="Пункти досвіду · перенесіть до відповідної посади" text={result.tailored.experienceBullets.join("\n")} />}
        </>}
        {tab === 1 && <>
          <p className="text-sm text-slate-500">Збіг навичок не є ймовірністю оферу. Ранжування охоплює завантажену вибірку вакансій.</p>
          {result.matches.length === 0 && <p className="text-sm text-slate-500">Вакансій для порівняння немає.</p>}
          {result.matches.map(item => <Card key={item.vacancyId}><CardHeader><CardTitle>{item.title} · {item.companyName}</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-xl font-semibold text-blue-700">{item.score == null ? "Збіг не визначено" : `${item.score}% збіг`}</p><p className="text-sm">{item.reason}</p><p className="text-sm text-emerald-700">Збігається: {item.matchedSkills.join(", ") || "Не визначено"}</p><p className="text-sm text-amber-800">Потребує перевірки: {item.missingSkills.join(", ") || "Не визначено"}</p><div className="flex flex-wrap gap-2"><Link href={`/vacancies/${item.vacancyId}`} className={buttonVariants({ variant: "outline" })}>Відкрити вакансію</Link><Button variant="outline" onClick={() => { setVacancyId(item.vacancyId); setResult(null); setNotice("Ціль змінено. Запустіть аналіз для адаптації листа."); }}>Обрати ціллю</Button></div></CardContent></Card>)}
          <DraftText title="Супровідний лист до цільової вакансії" text={result.tailored.coverLetter} />
          {vacancyId && (context?.appliedVacancyIds.includes(vacancyId) ? <Link href="/applications" className="text-sm text-blue-700">Вакансія вже у трекері →</Link> : <Button disabled={busy} onClick={() => track(vacancyId)}>Я відгукнувся/відгукнулася · додати в трекер із листом</Button>)}
        </>}
        {tab === 2 && <>
          <Card><CardHeader><CardTitle>Суміжні ролі</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{result.pathfinder.roles.map(role => <div key={role.title} className="rounded-xl bg-slate-50 p-4"><h3 className="font-semibold">{role.title}</h3><p className="mt-2 text-sm text-blue-700">Поріг входу: {role.entryBarrier}</p><p className="mt-2 text-sm text-slate-600">{role.reason}</p></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>План виходу на компанію</CardTitle></CardHeader><CardContent><ol className="list-decimal space-y-3 pl-5 text-sm text-slate-600">{result.pathfinder.contacts.map((contact, i) => <li key={i}>{contact}</li>)}</ol></CardContent></Card>
          <DraftText title="Перше повідомлення у LinkedIn" text={result.pathfinder.outreach} />
          <Card><CardHeader><CardTitle>Діагностика воронки</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm">Відгуків: {result.funnel.total} · Відповідей: {result.funnel.replied} · Оферів: {result.funnel.offers} · Частка відповідей: {result.funnel.responseRate == null ? "—" : `${result.funnel.responseRate}%`}</p>{result.funnel.recommendations.map((text, i) => <p key={i} className="text-sm text-slate-600">{text}</p>)}<Link href="/applications" className="text-sm text-blue-700">Перейти до трекера →</Link></CardContent></Card>
        </>}
        {tab === 3 && <>
          <Card><CardHeader><CardTitle>Маршрут підготовки</CardTitle></CardHeader><CardContent className="space-y-3">{result.preparation.length ? result.preparation.map((item, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4"><div><h3 className="font-semibold">{item.skill}</h3><p className="mt-1 text-sm text-slate-500">{item.reason}</p></div><Link href={item.href} className={buttonVariants({ variant: "outline" })}>Тренувати тему<ArrowRightIcon /></Link></div>) : <p className="text-sm text-slate-500">Недостатньо вимог вакансії для визначення прогалин.</p>}</CardContent></Card>
          <DraftText title="Самопрезентація для скринінгу" text={result.tailored.elevatorPitch} />
        </>}
      </>}
    </div>
  </div>;
}
