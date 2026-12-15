"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircleIcon, ArrowUpRightIcon, ClockIcon, LoaderCircleIcon, RefreshCwIcon, SendIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationChannel, HrMessageScenario } from "@/features/hr-agent/copilot-schemas";

interface CrmApplication {
  id: string;
  vacancyId: string;
  title: string;
  companyName: string;
  source: string;
  workFormat: string;
  applicationDate: string;
  responseStatus: string;
  responseDate: string | null;
  notes: string | null;
  channel: string;
  nextFollowUpAt: string | null;
}

interface CrmPayload {
  summary: {
    total: number;
    active: number;
    replied: number;
    screenings: number;
    interviews: number;
    offers: number;
    rejected: number;
    replyRate: number | null;
    screeningRate: number | null;
    interviewRate: number | null;
    offerRate: number | null;
  };
  byChannel: Array<{
    channel: ApplicationChannel;
    total: number;
    replied: number;
    screenings: number;
    replyRate: number | null;
    screeningRate: number | null;
  }>;
  dueForFollowUp: Array<{
    id: string;
    vacancyId: string;
    title: string;
    companyName: string;
    daysSinceApplied: number;
  }>;
  diagnostics: Array<{ level: "info" | "warning" | "success"; title: string; action: string }>;
  applications: CrmApplication[];
}

const KANBAN_COLUMNS = [
  { id: "applied", statuses: ["no_response", "recruiter_replied"], uk: "Відгук / Очікування", en: "Applied / Waiting" },
  { id: "screening", statuses: ["screening"], uk: "HR-скрінінг", en: "HR Screening" },
  { id: "interview", statuses: ["interview_scheduled", "test_task"], uk: "Інтерв’ю / Тестове", en: "Interview / Test Task" },
  { id: "offer", statuses: ["offer"], uk: "Офер", en: "Offer" },
  { id: "rejected", statuses: ["rejected", "withdrawn"], uk: "Відмова / Закрито", en: "Rejected / Closed" },
] as const;

const CHANNEL_LABELS: Record<string, [string, string]> = {
  job_board: ["Джоб-борд", "Job board"],
  direct_outreach: ["Прямий outreach", "Direct outreach"],
  referral: ["Реферал", "Referral"],
  inbound: ["Вхідний контакт", "Inbound"],
};

const STATUS_OPTIONS = [
  { value: "no_response", uk: "Без відповіді", en: "No response" },
  { value: "recruiter_replied", uk: "Рекрутер відповів", en: "Recruiter replied" },
  { value: "screening", uk: "Скрінінг", en: "Screening" },
  { value: "interview_scheduled", uk: "Інтерв’ю", en: "Interview" },
  { value: "test_task", uk: "Тестове завдання", en: "Test task" },
  { value: "offer", uk: "Офер", en: "Offer" },
  { value: "rejected", uk: "Відмова", en: "Rejected" },
  { value: "withdrawn", uk: "Відкликано", en: "Withdrawn" },
] as const;

export function TabCrmFunnel({
  onJumpToScript,
}: {
  onJumpToScript: (scenario: HrMessageScenario, vacancyId: string) => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => (language === "uk" ? uk : en);

  const [crm, setCrm] = useState<CrmPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/hr-agent/crm?language=${language}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("Не вдалося завантажити воронку.", "Failed to load CRM funnel."));
      setCrm(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка завантаження.", "Load error."));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateApp(app: CrmApplication, patch: { responseStatus?: string; channel?: string; nextFollowUpAt?: string | null }) {
    setUpdatingId(app.id);
    setError("");
    try {
      const res = await fetch(`/api/applications?language=${language}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          vacancyId: app.vacancyId,
          applicationDate: app.applicationDate,
          responseStatus: patch.responseStatus ?? app.responseStatus,
          responseDate: app.responseDate,
          notes: app.notes,
          channel: patch.channel ?? app.channel,
          nextFollowUpAt: patch.nextFollowUpAt !== undefined ? patch.nextFollowUpAt : app.nextFollowUpAt,
        }),
      });
      if (!res.ok) throw new Error(t("Не вдалося оновити картку.", "Could not update card."));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Помилка оновлення.", "Update failed."));
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading && !crm) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <LoaderCircleIcon className="size-4 animate-spin" />
        {t("Завантажуємо воронку відгуків…", "Loading application funnel…")}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {crm && (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              [t("Всього відгуків", "Total Applied"), String(crm.summary.total)],
              [t("Відповіді", "Reply Rate"), crm.summary.replyRate == null ? "—" : `${crm.summary.replyRate}%`],
              [t("У скрінінг", "To Screening"), crm.summary.screeningRate == null ? "—" : `${crm.summary.screeningRate}%`],
              [t("У інтерв’ю", "To Interview"), crm.summary.interviewRate == null ? "—" : `${crm.summary.interviewRate}%`],
              [t("Офери", "Offers"), String(crm.summary.offers)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-3.5">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          {/* HR Diagnostics + Follow-up SLA */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{t("Діагностика воронки від HR", "HR Funnel Diagnostics")}</CardTitle>
                  <Button size="sm" variant="ghost" onClick={() => void load()}>
                    <RefreshCwIcon className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {crm.diagnostics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("Показники воронки в нормі. Продовжуйте фіксувати статуси.", "Funnel metrics look healthy. Keep updating stages.")}</p>
                ) : (
                  crm.diagnostics.map((d, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 text-xs leading-5 ${
                        d.level === "warning"
                          ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                          : "border-border bg-muted/50 text-foreground"
                      }`}
                    >
                      <p className="flex items-center gap-1.5 font-semibold">
                        <AlertCircleIcon className="size-3.5 shrink-0" />
                        {d.title}
                      </p>
                      <p className="mt-1 opacity-90">{d.action}</p>
                    </div>
                  ))
                )}

                {crm.dueForFollowUp.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <ClockIcon className="size-3.5" />
                      {t("Пора надіслати Follow-up:", "Due for Follow-up:")}
                    </p>
                    {crm.dueForFollowUp.slice(0, 4).map(item => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-xs">
                        <div>
                          <p className="font-medium">{item.title} · {item.companyName}</p>
                          <p className="text-muted-foreground">{t(`${item.daysSinceApplied} дн. без відповіді`, `${item.daysSinceApplied}d without reply`)}</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => onJumpToScript("follow_up_5_days", item.vacancyId)}>
                          <SendIcon className="size-3" />
                          {t("Написати follow-up", "Draft follow-up")}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t("Конверсія по каналах пошуку", "Conversion by Channel")}</CardTitle>
                <CardDescription>
                  {t("Порівняйте ефективність джоб-бордів, прямого outreach і рефералів.", "Compare job boards vs direct outreach vs referrals.")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-xs">
                  {crm.byChannel.map(ch => (
                    <div key={ch.channel} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2">
                      <span className="font-medium">{t(...(CHANNEL_LABELS[ch.channel] ?? [ch.channel, ch.channel]))}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {ch.total} {t("відг.", "apps")} · {t("відп.", "reply")} {ch.replyRate == null ? "—" : `${ch.replyRate}%`} · {t("скрінінг", "screen")} {ch.screeningRate == null ? "—" : `${ch.screeningRate}%`}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <Link href="/applications" className="inline-flex items-center gap-1 text-xs font-medium text-primary underline">
                    {t("Відкрити повний трекер відгуків", "Open full Applications page")}
                    <ArrowUpRightIcon className="size-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Kanban Board */}
          <Card>
            <CardHeader>
              <CardTitle>{t("Канбан-дошка відгуків (CRM)", "Application Kanban Board (CRM)")}</CardTitle>
              <CardDescription>
                {t("Змінюйте етап і канал прямо на картці — статистика воронки оновлюється автоматично.", "Move cards across stages and tag channels directly — funnel diagnostics update automatically.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {crm.applications.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  {t("Відгуків ще немає. Додайте перший відгук у розділі «Відгуки» або через вакансію.", "No applications yet. Add your first application on the Applications or Vacancies page.")}
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                  {KANBAN_COLUMNS.map(col => {
                    const cards = crm.applications.filter(a => (col.statuses as readonly string[]).includes(a.responseStatus));
                    return (
                      <div key={col.id} className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-muted/30 p-3">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{t(col.uk, col.en)}</span>
                          <span className="rounded-full bg-background px-2 py-0.5 tabular-nums text-muted-foreground">{cards.length}</span>
                        </div>
                        <div className="space-y-2">
                          {cards.map(card => {
                            const isBusy = updatingId === card.id;
                            return (
                              <div key={card.id} className="space-y-2 rounded-lg border border-border bg-card p-2.5 text-xs shadow-xs">
                                <div className="flex items-start justify-between gap-1">
                                  <Link href={`/applications/${card.id}`} className="font-semibold text-foreground hover:text-primary hover:underline">
                                    {card.title}
                                  </Link>
                                </div>
                                <p className="text-muted-foreground">{card.companyName}</p>
                                <div className="grid gap-1.5 pt-1">
                                  <select
                                    aria-label={t("Статус", "Status")}
                                    disabled={isBusy}
                                    value={card.responseStatus}
                                    onChange={e => void updateApp(card, { responseStatus: e.target.value })}
                                    className="h-7 w-full rounded border border-input bg-background px-1.5 text-[11px]"
                                  >
                                    {STATUS_OPTIONS.map(opt => (
                                      <option key={opt.value} value={opt.value}>{t(opt.uk, opt.en)}</option>
                                    ))}
                                  </select>
                                  <select
                                    aria-label={t("Канал", "Channel")}
                                    disabled={isBusy}
                                    value={card.channel || "job_board"}
                                    onChange={e => void updateApp(card, { channel: e.target.value })}
                                    className="h-7 w-full rounded border border-input bg-background px-1.5 text-[11px]"
                                  >
                                    {Object.entries(CHANNEL_LABELS).map(([k, [uk, en]]) => (
                                      <option key={k} value={k}>{t(uk, en)}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
