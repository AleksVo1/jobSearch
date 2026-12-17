import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, BriefcaseBusinessIcon, FileCheck2Icon, FileTextIcon, RefreshCwIcon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listApplications } from "@/server/services/application-service";
import { getUserSearchPreferences } from "@/server/services/user-search-preferences-service";
import { getVacancyStats, listVacancySummaries } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { getActiveResumeBuilderSummary } from "@/server/services/resume-builder-service";
import { getStoredActiveResumeAtsScore } from "@/server/services/ats-check-service";
import { LearningProgress } from "@/components/dashboard/learning-progress";
import { JobDate, JobText } from "@/components/common/job-text";
import { safeExternalHref } from "@/lib/utils";

export const dynamic = "force-dynamic";
const DASHBOARD_DATA_TIMEOUT_MS = 4_000;

async function dashboardData<T>(name: string, load: () => Promise<T>, fallback: T): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(load),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`Timed out after ${DASHBOARD_DATA_TIMEOUT_MS}ms`)), DASHBOARD_DATA_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error(`Dashboard data unavailable: ${name}`, error instanceof Error ? error.name : "Unknown error");
    return fallback;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function loadAtsMetric() {
  const upload = await getStoredActiveResumeAtsScore();
  if (upload) {
    return {
      score: upload.score,
      ukDetail: upload.score === null ? "Перевірити резюме" : "Завантажене резюме",
      enDetail: upload.score === null ? "Check resume" : "Uploaded resume",
      href: "/resume",
    };
  }

  const builder = await getActiveResumeBuilderSummary();
  if (builder) {
    return {
      score: builder.atsScore,
      ukDetail: builder.atsScore === null ? "Перевірити в конструкторі" : "Резюме в конструкторі",
      enDetail: builder.atsScore === null ? "Check in Resume Builder" : "Resume Builder",
      href: `/resume-builder?documentId=${builder.id}`,
    };
  }

  return { score: null, ukDetail: "Додати резюме", enDetail: "Add a resume", href: "/resume" };
}

export default async function DashboardPage() {
  const preferences = await dashboardData(
    "preferences",
    () => getUserSearchPreferences(),
    null,
  );
  const [stats, applications, parser, ats, vacancies] = await Promise.all([
    preferences ? dashboardData("vacancy stats", () => getVacancyStats(preferences.selectedDomains, preferences.selectedStacks), null) : null,
    dashboardData("applications", () => listApplications(), []),
    dashboardData("source status", () => getParserOverview(), { statuses: [], runs: [], errors: [], totalSources: 3, healthySources: 0 }),
    dashboardData("resume ATS", loadAtsMetric, {
      score: null, ukDetail: "Дані недоступні", enDetail: "Data unavailable", href: "/resume",
    }),
    preferences ? dashboardData("vacancies", () => listVacancySummaries({ onlyRelevant: true, allowedDomains: preferences.selectedDomains, selectedStacks: preferences.selectedStacks, limit: 12 }), []) : [],
  ]);
  const matches = await dashboardData("resume matches", () => listCachedResumeMatchesForVacancies(vacancies), new Map());
  const topJobs = vacancies.map((vacancy) => {
    const cardVacancy = { ...vacancy };
    delete cardVacancy.matchDescription;
    return { vacancy: cardVacancy, score: matches.get(vacancy.id)?.matchPercentage ?? 0 };
  })
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const active = applications.filter((item) => ["no_response", "screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).slice(0, 4);
  const activeCount = applications.filter((item) => ["screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).length;
  const lastSync = parser.runs[0]?.startedAt;
  const now = new Date();
  const ago = lastSync ? Math.max(1, Math.round((now.getTime() - lastSync.getTime()) / 60000)) : null;
  const configuredSources = parser.statuses.filter((s) => s.configured).map((s) => s.name).join(" · ");

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      <header className="flex min-w-0 flex-col justify-between gap-4 border-b border-border/70 pb-5 xl:flex-row xl:items-center">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            <JobText uk="Ваш пошук роботи" en="Your job search" />
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            <JobText uk="Робочий простір" en="Workspace" />
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className={parser.healthySources ? "size-2 rounded-full bg-emerald-500" : "size-2 rounded-full bg-amber-500"} />
            {ago ? (
              <JobText uk={`Синхронізовано ${ago} хв тому`} en={`Synced ${ago}m ago`} />
            ) : (
              <JobText uk="Синхронізацію ще не запускали" en="No sync runs yet" />
            )}
            <span className="text-border">·</span>
            {configuredSources || <JobText uk="Немає активних джерел" en="No active sources" />}
          </p>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-2 min-[440px]:grid-cols-2 sm:flex sm:flex-wrap">
          <Link
            href="/settings#sources"
            className={buttonVariants({ variant: "outline", className: "w-full min-w-0 justify-center sm:w-auto" })}
          >
            <RefreshCwIcon />
            <span className="truncate"><JobText uk="Оновити джерела" en="Sync sources" /></span>
          </Link>
          <Link
            href="/resume-builder"
            className={buttonVariants({ variant: "outline", className: "w-full min-w-0 justify-center sm:w-auto" })}
          >
            <FileTextIcon />
            <span className="truncate"><JobText uk="Конструктор резюме" en="Resume Builder" /></span>
          </Link>
          <Link
            href="/vacancies"
            className={buttonVariants({ className: "w-full min-w-0 justify-center min-[440px]:col-span-2 sm:col-span-1 sm:w-auto" })}
          >
            <span className="truncate"><JobText uk="Переглянути вакансії" en="Browse vacancies" /></span>
            <ArrowRightIcon />
          </Link>
        </div>
      </header>

      <section className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {[
          {
            key: "new-vacancies",
            ukLabel: "Нові вакансії",
            enLabel: "New vacancies",
            value: stats?.fresh24h ?? "—",
            ukDetail: stats ? `разом ${stats.relevant} релевантних` : "Дані недоступні",
            enDetail: stats ? `${stats.relevant} relevant total` : "Data unavailable",
            icon: BriefcaseBusinessIcon,
            href: "/vacancies",
          },
          {
            key: "applications",
            ukLabel: "Відгуки",
            enLabel: "Applications",
            value: applications.length,
            ukDetail: `${applications.filter((x) => x.responseStatus !== "no_response").length} відповідей`,
            enDetail: `${applications.filter((x) => x.responseStatus !== "no_response").length} replies`,
            icon: ArrowUpRightIcon,
            href: "/applications",
          },
          {
            key: "active-stages",
            ukLabel: "Активні етапи",
            enLabel: "Active stages",
            value: activeCount,
            ukDetail: "скринінги, співбесіди й тестові",
            enDetail: "screenings, interviews, and tasks",
            icon: SparklesIcon,
            href: "/applications",
          },
          {
            key: "ats-score",
            ukLabel: "ATS-оцінка резюме",
            enLabel: "Resume ATS score",
            value: ats.score === null ? "—" : `${ats.score}/100`,
            ukDetail: ats.ukDetail,
            enDetail: ats.enDetail,
            icon: FileCheck2Icon,
            href: ats.href,
          },
        ].map((kpi) => (
          <Link href={kpi.href} key={kpi.key} className="block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" data-dashboard-metric={kpi.key}>
            <Card className="h-full rounded-xl py-0 shadow-sm transition-all hover:border-primary/40 hover:shadow-md motion-safe:sm:hover:-translate-y-0.5 sm:py-(--card-spacing)">
              <CardContent className="p-3 sm:p-5">
                <div className="flex items-center justify-between gap-2 text-xs leading-4 text-muted-foreground sm:text-sm">
                  <span className="min-w-0 [overflow-wrap:anywhere]"><JobText uk={kpi.ukLabel} en={kpi.enLabel} /></span>
                  <span aria-hidden="true" className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary sm:flex">
                    <kpi.icon className="size-4" />
                  </span>
                </div>
                <p className="mt-1 text-2xl leading-tight font-semibold tracking-tight tabular-nums sm:mt-3 sm:text-3xl">{kpi.value}</p>
                <p className="mt-1 text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere] sm:mt-2">
                  <JobText uk={kpi.ukDetail} en={kpi.enDetail} />
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden rounded-xl shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-muted/20 px-4 py-4 sm:px-5">
              <CardTitle className="min-w-0 text-base sm:text-lg">
                <JobText uk="Топ релевантних вакансій" en="Top relevant vacancies" />
              </CardTitle>
              <Link href="/vacancies" className="shrink-0 whitespace-nowrap text-sm font-medium text-primary">
                <JobText uk={stats ? `Усі ${stats.relevant}` : "Усі"} en={stats ? `All ${stats.relevant}` : "All"} /> <ArrowRightIcon className="inline size-4" />
              </Link>
            </CardHeader>
            <CardContent className="divide-y px-4 sm:px-5">
              {topJobs.length ? topJobs.map(({ vacancy, score }) => {
                const externalHref = safeExternalHref(vacancy.vacancyUrl);
                return (
                  <article
                    key={vacancy.id}
                    className="flex flex-col gap-3 py-4 first:pt-3 last:pb-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-5"
                  >
                    <div className="min-w-0 flex-1">
                      <Link href={`/vacancies/${vacancy.id}`} className="block break-words text-base font-semibold hover:text-primary">
                        {vacancy.title}
                      </Link>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {vacancy.companyName} · {vacancy.source}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {score > 0 ? (
                          <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                            Match · {score}%
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            <JobText uk="Щойно додано" en="Just added" />
                          </Badge>
                        )}
                        {vacancy.salaryMin || vacancy.salaryMax ? (
                          <Badge variant="secondary">
                            {vacancy.salaryCurrency} {vacancy.salaryMin ?? ""}{vacancy.salaryMax ? `–${vacancy.salaryMax}` : ""}
                          </Badge>
                        ) : null}
                        <Badge variant="outline">
                          {vacancy.workFormat === "remote" ? (
                            <JobText uk="Віддалено" en="Remote" />
                          ) : vacancy.workFormat === "hybrid" ? (
                            <JobText uk="Гібрид" en="Hybrid" />
                          ) : vacancy.workFormat === "office" ? (
                            <JobText uk="Офіс" en="Office" />
                          ) : (
                            <JobText uk="Формат не вказаний" en="Format not specified" />
                          )}
                        </Badge>
                      </div>
                    </div>
                    {externalHref ? (
                      <a
                        aria-label="Open vacancy"
                        href={externalHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit shrink-0 items-center rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/5"
                      >
                        <JobText uk="Відкрити" en="Open" /> <ArrowUpRightIcon className="ml-1 inline size-4" />
                      </a>
                    ) : null}
                  </article>
                );
              }) : (
                <p className="py-7 text-sm text-muted-foreground">
                  <JobText uk="Релевантних вакансій поки немає. Оновіть джерела." en="No relevant vacancies yet. Sync your sources." />
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="min-w-0">
                <JobText uk="Активні відгуки" en="Active applications" />
              </CardTitle>
              <Link href="/applications" className="shrink-0 whitespace-nowrap text-sm font-medium text-primary">
                <JobText uk="Усі відгуки" en="All applications" /> →
              </Link>
            </CardHeader>
            <CardContent className="divide-y">
              {active.length ? active.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.vacancy.companyName} · {item.vacancy.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <JobDate date={new Date(item.applicationDate)} /> ·{" "}
                      {item.responseStatus === "no_response" ? (
                        <JobText uk="Очікує відповіді" en="Awaiting response" />
                      ) : item.responseStatus === "screening" ? (
                        <JobText uk="Скринінг" en="Screening" />
                      ) : item.responseStatus === "test_task" ? (
                        <JobText uk="Тестове завдання" en="Test task" />
                      ) : (
                        <JobText uk="Співбесіда" en="Interview" />
                      )}
                    </p>
                  </div>
                  <Link href={`/applications/${item.id}`} className="shrink-0 whitespace-nowrap text-sm text-primary">
                    <JobText uk="Деталі" en="Details" /> →
                  </Link>
                </div>
              )) : (
                <p className="py-4 text-sm text-muted-foreground">
                  <JobText uk="Активних відгуків поки немає." en="No active applications yet." />
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="min-w-0 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>
                <JobText uk="Щоденна підготовка" en="Daily preparation" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LearningProgress />
              <div className="divide-y">
                <Link className="flex items-center justify-between py-3 font-medium" href="/qa-knowledge-base">
                  <JobText uk="База знань QA" en="QA Knowledge Base" /> <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
                <Link className="flex items-center justify-between py-3 font-medium" href="/english-learning">
                  English Coach <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
                <Link className="flex items-center justify-between py-3 font-medium" href="/istqb">
                  ISTQB CTFL 4.0 <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                <JobText uk="Швидкий доступ" en="Quick access" />
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-2">
              <Link href="/hr-agent" className="min-w-0 break-words rounded-lg border px-2 py-3 text-center text-xs hover:bg-muted">
                <SparklesIcon className="mx-auto mb-2 size-5" />
                HR Agent
              </Link>
              <Link href="/resume" className="min-w-0 break-words rounded-lg border px-2 py-3 text-center text-xs hover:bg-muted">
                <FileCheck2Icon className="mx-auto mb-2 size-5" />
                <JobText uk="ATS-перевірка" en="ATS Check" />
              </Link>
              <Link href="/qa-leads" className="min-w-0 break-words rounded-lg border px-2 py-3 text-center text-xs hover:bg-muted">
                <BookOpenIcon className="mx-auto mb-2 size-5" />
                <JobText uk="Пошук компаній" en="Company Search" />
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
