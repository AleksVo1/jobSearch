"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/providers/language-provider";
import { ApplicationActionButton } from "./application-action-button";
import { ArrowLeftIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { getApplicationWorkspace } from "@/server/services/application-workspace-service";
import { applicationMilestoneStages, isMatchingApplicationMilestoneReceipt, type ApplicationMilestoneStage } from "@/features/applications/pipeline";
type Workspace = Awaited<ReturnType<typeof getApplicationWorkspace>>;
const milestoneErrorCodes = new Set(["invalid_input", "too_large", "not_found", "conflict", "invalid_date", "source_unavailable"]);
const statuses: Record<string, [string, string]> = { no_response: ["Без відповіді", "No response"], recruiter_replied: ["Інше оновлення", "Other update"], screening: ["Скринінг", "Screening"], interview_scheduled: ["Співбесіду заплановано", "Interview scheduled"], test_task: ["Тестове завдання", "Test task"], offer: ["Офер", "Offer"], rejected: ["Відмова", "Rejected"], withdrawn: ["Відкликано", "Withdrawn"] };
function localDate() { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19); }
export function ApplicationWorkspace({ applicationId }: { applicationId: string }) {
  const { language } = useLanguage(); const router = useRouter(); const t = (uk: string, en: string) => language === "en" ? en : uk;
  const [state, setState] = useState<{ applicationId: string; language: string; data: Workspace } | null>(null); const data = state?.language === language && state.applicationId === applicationId ? state.data : null;
  const [error, setError] = useState<{ language: string; text: string } | null>(null); const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<ApplicationMilestoneStage | "">("");
  const [occurredAt, setOccurredAt] = useState(localDate);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedStage, setSavedStage] = useState<ApplicationMilestoneStage | null>(null);
  const request = useRef<{ key: string; id: string } | null>(null); const loadId = useRef(0);
  const load = useCallback(() => {
    const id = ++loadId.current;
    return fetch(`/api/applications/${applicationId}/workspace?language=${language}`, { cache: "no-store" }).then(async response => {
      const payload = await response.json(); if (!response.ok) throw Error(payload.error || "Unavailable"); return payload;
    }).then(payload => { if (id === loadId.current) { setError(null); setState({ applicationId, language, data: payload.workspace }); } }).catch(error => { if (id === loadId.current) { setState(null); setError({ language, text: error instanceof Error ? error.message : "Unavailable" }); } }).finally(() => { if (id === loadId.current) setLoading(false); });
  }, [applicationId, language]);
  useEffect(() => { void load(); }, [load]);
  const milestoneLabel = (value: string) => value === "screening" ? t("HR-скринінг відбувся", "HR screening completed") : value === "technical" ? t("Технічна співбесіда відбулася", "Technical interview completed") : value === "test_task" ? t("Тестове завдання виконано", "Test task completed") : t("Офер отримано", "Offer received");
  async function milestone() {
    if (!stage || !confirmed || !occurredAt || saving) return;
    setSaving(true);
    setSavedStage(null);
    setError(null);
    const unconfirmed = t(
      "Не вдалося підтвердити збереження. Перевірте історію й повторіть спробу за потреби.",
      "Could not confirm the save. Check the history and try again if needed.",
    );
    try {
      const eventTime = new Date(occurredAt).toISOString();
      const key = JSON.stringify([applicationId, stage, occurredAt]);
      if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
      const response = await fetch(`/api/applications/${applicationId}/milestones?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestId: request.current.id, stage, occurredAt: eventTime, confirmed: true, language }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const text = milestoneErrorCodes.has(payload?.code) && typeof payload.error === "string"
          ? payload.error : unconfirmed;
        setError({ language, text });
        return;
      }
      if (!isMatchingApplicationMilestoneReceipt(payload?.event, { applicationId, stage, occurredAt: eventTime })) {
        setError({ language, text: unconfirmed });
        return;
      }
      setStage("");
      setConfirmed(false);
      setSavedStage(stage);
      await load();
    } catch {
      setError({ language, text: unconfirmed });
    } finally {
      setSaving(false);
    }
  }
  return <div className="space-y-5" data-native-i18n data-testid="application-workspace"><Link href="/applications" className={buttonVariants({ variant: "outline", size: "sm" })}><ArrowLeftIcon data-icon="inline-start" />{t("До всіх відгуків", "All applications")}</Link>
    {(loading || !data && error?.language !== language) && <p role="status">{t("Завантаження картки…", "Loading workspace…")}</p>}
    {error?.language === language && <div role="alert" className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-400/40 dark:bg-rose-950/45 dark:text-rose-200"><p>{error.text}</p><Button variant="outline" onClick={() => { setLoading(true); void load(); }}>{t("Повторити завантаження", "Reload")}</Button></div>}
    {data && <><header className="space-y-3 rounded-2xl border border-border bg-card p-5 text-card-foreground"><h1 className="text-2xl font-semibold">{data.vacancy.title} · {data.vacancy.companyName}</h1><div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><p>{t("Поточний статус", "Current status")}: <strong>{t(...statuses[data.application.responseStatus])}</strong></p>{data.application.nextFollowUpAt ? <p className="text-muted-foreground">{t("Наступний follow-up", "Next follow-up")}: {new Date(data.application.nextFollowUpAt).toLocaleDateString(language === "uk" ? "uk-UA" : "en-GB")}</p> : null}</div><ApplicationActionButton vacancyId={data.application.vacancyId} application={data.application} triggerLabel={t("Редагувати відгук", "Edit application")} onChanged={kind => kind === "removed" ? router.push("/applications") : void load()} /><p className="text-xs leading-6 text-muted-foreground">{t("Поточний статус редагується окремо від історії завершених етапів. План підготовки оновиться після зміни статусу.", "Current status is edited separately from completed-stage history. Preparation updates when the status changes.")}</p></header>
      <section data-testid="application-completed-stages" className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-5">
        <h2 className="text-xl font-semibold">{t("Завершені етапи", "Completed stages")}</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {t(
            "Запишіть HR-скринінг, технічну співбесіду й виконане тестове окремо. Якщо ви лише отримали завдання, залиште статус «Тестове завдання» й не позначайте його як виконане. Вкажіть фактичні дату й час не раніше подачі.",
            "Record an HR screening, a technical interview and a completed test task as separate events. If you only received a task, keep the Test task status and do not mark it complete. Use the actual date and time, on or after submission.",
          )}
        </p>
        <form noValidate onSubmit={event => { event.preventDefault(); void milestone(); }} className="space-y-4">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-2 text-sm">
              {t("Завершений етап", "Completed stage")}
              <select
                name="stage" value={stage} disabled={saving}
                onChange={event => {
                  const value = applicationMilestoneStages.find(stage => stage === event.target.value);
                  setStage(value ?? "");
                  setConfirmed(false);
                  setSavedStage(null);
                }}
                className="min-h-11 min-w-0 rounded-lg border border-input bg-background px-3 text-foreground"
              >
                <option value="" disabled>{t("Виберіть етап", "Select a stage")}</option>
                {applicationMilestoneStages.map(value => <option key={value} value={value}>{milestoneLabel(value)}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-2 text-sm">
              {t("Коли відбулася подія", "When it happened")}
              <Input type="datetime-local" name="occurredAt" step="1" value={occurredAt} disabled={saving} onChange={event => {
                setOccurredAt(event.target.value);
                setConfirmed(false);
                setSavedStage(null);
              }} className="min-w-0" />
            </label>
          </div>
          <label className="flex items-start gap-3 text-sm leading-6">
            <input type="checkbox" className="mt-1" checked={confirmed} disabled={saving || !stage || !occurredAt}
              onChange={event => { setConfirmed(event.target.checked); setSavedStage(null); }} />
            <span>{t("Підтверджую, що подія вже відбулася в зазначений час.", "I confirm the event already happened at the stated time.")}</span>
          </label>
          <Button type="submit" disabled={saving || !stage || !confirmed || !occurredAt}>
            {saving ? t("Зберігаємо…", "Saving…") : t("Записати завершений етап", "Record completed stage")}
          </Button>
          {savedStage && <p role="status" className="text-sm">{t("Збережено:", "Saved:")} {milestoneLabel(savedStage)}</p>}
        </form>
        <details className="rounded-xl border border-border p-3">
          <summary className="cursor-pointer text-sm font-medium">{t("Історія зафіксованих подій", "Recorded event history")}</summary>
          <ol className="mt-3 space-y-2 text-sm leading-6">
            {data.history.map(event => <li key={event.id}>{new Date(event.occurredAt).toLocaleString(language === "uk" ? "uk-UA" : "en-GB")} · {event.kind === "milestone" ? milestoneLabel(event.stage!) : event.kind === "baseline" ? t("Початок спостереження старого відгуку; попередні етапи невідомі", "Observation began for an older application; earlier stages unknown") : event.kind === "created" ? t("Відгук додано до трекера", "Application added to tracker") : `${t("Зміна статусу", "Status change")}: ${event.toStatus ? t(...statuses[event.toStatus]) : "—"}`}</li>)}
          </ol>
          {!data.history.length && <p className="mt-2 text-sm text-muted-foreground">{t("Історії ще немає.", "No history recorded yet.")}</p>}
        </details>
      </section>
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 text-card-foreground"><h2 className="text-xl font-semibold">{t("Що ви надіслали — останні 10 знімків", "What you submitted — latest 10 snapshots")}</h2>{!data.snapshots.length && <p className="text-sm leading-6 text-muted-foreground">{t("Для цього старого відгуку знімка немає. Поточне резюме не підставляємо як нібито надіслане. У HR Агенті після перевірки виберіть «Записати відгук у трекер».", "This older application has no snapshot. The current resume is not substituted as if it had been sent. In HR Agent, run a review and choose “Record an application”.")}</p>}{data.snapshots.map((snapshot, index) => <details key={snapshot.id} open={index === 0} className="rounded-xl border border-border p-4"><summary className="cursor-pointer text-sm font-semibold">{new Date(snapshot.sentAt).toLocaleString(language === "uk" ? "uk-UA" : "en-GB")} · {snapshot.resume.title}</summary><div className="mt-3 space-y-3"><p className="text-xs text-muted-foreground">{t("Незмінний знімок", "Immutable snapshot")}: {snapshot.id}{snapshot.resume.versionId && ` · ${t("Версія", "Version")}: ${snapshot.resume.versionId}`}</p><details><summary className="cursor-pointer text-sm font-medium">{t("Резюме на момент відправки", "Resume at submission")}</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{snapshot.resume.text}</pre></details>{snapshot.resume.fileUrl && <a href={snapshot.resume.fileUrl} target="_blank" rel="noreferrer" className="text-sm text-primary underline">{t("Відкрити оригінальний файл", "Open the original file")}</a>}<p className="text-xs leading-6 text-muted-foreground">{t("Архів зберігає текст і дані версії. Посилання на початковий файл може стати недоступним після його видалення.", "The archive preserves text and version data. The original file link can become unavailable if that file is deleted.")}</p><details><summary className="cursor-pointer text-sm font-medium">{t("Опис вакансії під час відправки", "Job description at submission")}</summary><pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{snapshot.vacancy.description}</pre></details>{snapshot.answers.map((item, i) => <article key={i} className="rounded-xl bg-muted p-4 text-foreground"><h3 className="text-sm font-semibold [overflow-wrap:anywhere]">{item.question}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]">{item.answer}</p></article>)}{!snapshot.answers.length && <p className="text-sm text-muted-foreground">{t("Відповіді не були додані до цього знімка.", "No answers were added to this snapshot.")}</p>}</div></details>)}</section>
      <section className="space-y-4 rounded-2xl border border-border bg-muted/40 p-5 text-card-foreground"><h2 className="text-xl font-semibold">{t("Підготовка до співбесіди", "Interview prep mode")}</h2>{!data.prep && <p className="text-sm leading-6 text-muted-foreground">{t("План автоматично з’явиться для статусів «Скринінг», «Співбесіду заплановано» або «Тестове завдання». Змініть статус через редагування відгуку, коли отримаєте відповідне запрошення.", "The plan appears automatically for Screening, Interview scheduled or Test task. Update the application status when the corresponding invitation arrives.")}</p>}{data.prep && <><p className="text-xs leading-6 text-muted-foreground">{t("План за поточним описом вакансії та вашими кейсами. Працює без AI. Це питання для практики, а не відома програма співбесіди компанії.", "Uses the current job description and your cases. Works without AI. These are practice questions, not the company’s known interview agenda.")}</p><h3 className="font-semibold">{t("План на вечір перед розмовою", "Evening preparation checklist")}</h3><ul className="list-disc space-y-2 pl-5 text-sm leading-6">{data.prep.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul><div className="grid gap-3 sm:grid-cols-2">{data.prep.topics.map(item => <article key={item.key} className="rounded-xl border border-border bg-card p-4 text-card-foreground"><Link className="text-sm font-semibold text-primary underline" href={item.knowledgeHref}>{item.label}</Link><blockquote className="mt-2 text-xs leading-6 text-muted-foreground [overflow-wrap:anywhere]">{item.jobEvidence}</blockquote></article>)}</div>{!!data.prep.sqlExercises.length && <div className="space-y-2"><h3 className="font-semibold">{t("Конкретні вправи SQL", "Selected SQL exercises")}</h3>{data.prep.sqlExercises.map(item => <div key={item.id} className="rounded-xl border border-border bg-card p-3 text-card-foreground"><Link href={item.href} className="text-sm font-medium text-primary underline">{item.title}</Link><p className="mt-1 text-xs leading-6 text-muted-foreground">{item.reason}</p></div>)}</div>}<h3 className="font-semibold">{t("П’ять технічних питань для практики", "Five technical practice questions")}</h3><ol className="list-decimal space-y-3 pl-5">{data.prep.technicalQuestions.map((item, i) => <li key={i} className="text-sm leading-6">{item.question}<blockquote className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{item.jobEvidence}</blockquote></li>)}</ol><h3 className="font-semibold">{t("Три поведінкові питання", "Three behavioral questions")}</h3>{data.prep.behavioralQuestions.map((item, i) => <article key={i} className="space-y-2 rounded-xl border border-border bg-card p-4 text-card-foreground"><h4 className="text-sm font-medium">{item.question}</h4>{item.caseHints.map(hint => <details key={hint.id}><summary className="cursor-pointer text-xs font-medium">{t("Можливий реальний приклад", "A possible real example")}: {hint.title}</summary><p className="mt-2 whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{t("Ваша дія", "Your action")}: {hint.action}</p><p className="mt-2 whitespace-pre-wrap text-xs leading-6 [overflow-wrap:anywhere]">{t("Результат", "Outcome")}: {hint.result}</p></details>)}{!item.caseHints.length && <p className="text-xs leading-6 text-muted-foreground">{t("Відповідного збереженого кейсу не знайдено. Підготуйте власний правдивий приклад; досвід не вигадується.", "No suitable saved case was found. Prepare a truthful example; experience is not invented.")}</p>}</article>)}{data.prep.warnings.map((warning, i) => <p key={i} className="text-xs leading-6 text-amber-700 dark:text-amber-300">{warning}</p>)}</>}</section>
    </>}
  </div>;
}
