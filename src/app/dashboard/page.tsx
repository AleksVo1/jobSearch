import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, FileCheck2Icon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listApplications } from "@/server/services/application-service";
import { getVacancyStats, listVacancySummaries } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { getActiveResumeBuilderSummary } from "@/server/services/resume-builder-service";
import { LearningProgress } from "@/components/dashboard/learning-progress";
import { JobDate, JobText } from "@/components/common/job-text";
import { countActiveStages, loadWorkspaceData, workspaceValue } from "@/features/dashboard/workspace-metrics";
import { safeExternalHref } from "@/lib/utils";

export const dynamic = "force-dynamic";
const DASHBOARD_DATA_TIMEOUT_MS = 4_000;

export default async function DashboardPage() {
  const [statsResult, applicationsResult, parserResult, builderResult, vacanciesResult] = await Promise.all([
    loadWorkspaceData(getVacancyStats, DASHBOARD_DATA_TIMEOUT_MS),
    loadWorkspaceData(listApplications, DASHBOARD_DATA_TIMEOUT_MS),
    loadWorkspaceData(getParserOverview, DASHBOARD_DATA_TIMEOUT_MS),
    loadWorkspaceData(getActiveResumeBuilderSummary, DASHBOARD_DATA_TIMEOUT_MS),
    loadWorkspaceData(() => listVacancySummaries({ onlyRelevant: true, limit: 12 }), DASHBOARD_DATA_TIMEOUT_MS),
  ]);
  const stats = statsResult.kind === "ready" ? statsResult.data : null;
  const applications = applicationsResult.kind === "ready" ? applicationsResult.data : [];
  const parser = parserResult.kind === "ready" ? parserResult.data : null;
  const builder = builderResult.kind === "ready" ? builderResult.data : null;
  const vacancies = vacanciesResult.kind === "ready" ? vacanciesResult.data : [];
  const matchesResult = vacancies.length
    ? await loadWorkspaceData(() => listCachedResumeMatchesForVacancies(vacancies), DASHBOARD_DATA_TIMEOUT_MS)
    : null;
  const matches = matchesResult?.kind === "ready" ? matchesResult.data : new Map();
  const topJobs = vacancies.map((vacancy) => {
    const cardVacancy = { ...vacancy };
    delete cardVacancy.matchDescription;
    return { vacancy: cardVacancy, score: matches.get(vacancy.id)?.matchPercentage ?? 0 };
  })
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const active = applications.filter((item) => ["no_response", "screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).slice(0, 4);
  const lastSync = parser?.runs[0]?.startedAt;
  const syncDate = lastSync?.toISOString();
  const unavailable = <JobText uk="Дані недоступні" en="Data unavailable" />;
  const cards = [
    { title: ["Нові вакансії за 24 години", "New vacancies in the past 24 hours"], metric: workspaceValue(stats?.fresh24h, statsResult.kind === "unavailable"), detail: ["Усі нові записи у стрічці", "All new entries in the feed"], empty: ["За 24 години нових вакансій немає", "No new vacancies in the past 24 hours"], action: ["Переглянути вакансії", "Browse vacancies"], href: "/vacancies" },
    { title: ["Записи про відгуки", "Recorded applications"], metric: workspaceValue(applications.length, applicationsResult.kind === "unavailable"), detail: ["Записи, які ви внесли в трекер", "Entries you added to the tracker"], empty: ["Ви ще не додали відгуків", "No applications recorded yet"], action: ["Відкрити трекер", "Open tracker"], href: "/applications" },
    { title: ["Активні етапи відбору", "Active hiring stages"], metric: workspaceValue(countActiveStages(applications), applicationsResult.kind === "unavailable"), detail: ["Скринінги, співбесіди й тестові завдання", "Screenings, interviews and test tasks"], empty: ["Активних етапів немає", "No active stages"], action: ["Відкрити трекер", "Open tracker"], href: "/applications" },
    { title: ["ATS-оцінка в конструкторі", "Resume builder ATS score"], metric: workspaceValue(builder?.atsScore, builderResult.kind === "unavailable"), detail: ["Результат перевірки в конструкторі", "Result from a resume builder check"], empty: ["Оцінки ще немає", "No score yet"], action: ["Відкрити конструктор", "Open resume builder"], href: "/resume-builder", score: true },
  ];

  return (
    <div className="w-full min-w-0 space-y-5 pb-8">
      <header className="flex min-w-0 flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="wrap-anywhere text-2xl font-semibold tracking-tight sm:text-3xl"><JobText uk="Робочий простір" en="Workspace" /></h1>
          <p className="mt-2 text-sm text-muted-foreground"><JobText uk="Знаходьте вакансії та переглядайте прогрес відгуків." en="Find vacancies and review your applications." /></p>
        </div>
        <Link href="/vacancies" className={buttonVariants({ className: "h-auto min-h-11 w-fit max-w-full whitespace-normal py-2" })}>
          <JobText uk="Переглянути вакансії" en="Browse vacancies" /><ArrowRightIcon aria-hidden="true" />
        </Link>
      </header>

      <section aria-labelledby="workspace-overview" className="grid min-w-0 gap-3">
        <h2 id="workspace-overview" className="font-semibold"><JobText uk="Ваш огляд" en="Your overview" /></h2>
        <div className="grid min-w-0 gap-3 min-[540px]:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ title: [uk, en], metric, detail, empty, href, action, score }) => (
            <article key={en} className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4 text-card-foreground wrap-anywhere">
              <h3 className="font-semibold"><JobText uk={uk} en={en} /></h3>
              <p className="text-2xl font-semibold tabular-nums" aria-hidden={metric.kind !== "ready" ? true : undefined}>
                {metric.kind === "ready" ? `${metric.value}${score ? "/100" : ""}` : "—"}
              </p>
              <p className="mb-1 text-sm text-muted-foreground">
                {metric.kind === "unavailable" ? unavailable : metric.kind === "missing" || (!score && metric.value === 0)
                  ? <JobText uk={empty[0]} en={empty[1]} /> : <JobText uk={detail[0]} en={detail[1]} />}
              </p>
              <Link href={href} className={buttonVariants({ variant: "outline", className: "mt-auto h-auto min-h-11 w-fit max-w-full whitespace-normal py-2" })}>
                <JobText uk={action[0]} en={action[1]} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="workspace-sources" className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground">
        <div>
          <h2 id="workspace-sources" className="font-semibold"><JobText uk="Стан джерел" en="Source status" /></h2>
          <p className="text-sm text-muted-foreground">
            {parserResult.kind === "unavailable" ? unavailable : syncDate
              ? <><JobText uk="Остання спроба синхронізації:" en="Latest sync attempt:" /> <time dateTime={syncDate}>{syncDate.slice(0, 16).replace("T", " ")} UTC</time></>
              : <JobText uk="В історії немає спроб синхронізації" en="No sync attempts in history" />}
          </p>
        </div>
        <Link href="/sources" className={buttonVariants({ variant: "outline", className: "h-auto min-h-11 max-w-full whitespace-normal py-2" })}>
          <JobText uk="Переглянути джерела" en="View sources" />
        </Link>
      </section>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden rounded-xl shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b bg-muted/20 px-4 py-4 sm:px-5">
              <CardTitle className="min-w-0 text-base sm:text-lg">
                <JobText uk="Топ релевантних вакансій" en="Top relevant vacancies" />
              </CardTitle>
              <Link href="/vacancies" className="shrink-0 whitespace-nowrap text-sm font-medium text-primary">
                <JobText uk={stats ? `Усі ${stats.relevant}` : "Усі вакансії"} en={stats ? `All ${stats.relevant}` : "All vacancies"} /> <ArrowRightIcon className="inline size-4" />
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
                            <JobText uk="Збіг не показано" en="Match not shown" />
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
                  {vacanciesResult.kind === "unavailable" ? unavailable : <JobText uk="Релевантних вакансій поки немає." en="No relevant vacancies yet." />}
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
                  {applicationsResult.kind === "unavailable" ? unavailable : <JobText uk="Активних відгуків поки немає." en="No active applications yet." />}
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
