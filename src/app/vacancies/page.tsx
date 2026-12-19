import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import Link from "next/link";

import { VacancyFeedEmpty } from "@/components/vacancies/vacancy-feed-empty";
import { ExternalPilotFeedNotice } from "@/components/vacancies/external-pilot-feed-notice";
import { ExternalPilotFixtureCard, JobicySnapshotCard } from "@/components/vacancies/external-pilot-vacancy-card";
import { externalFilterSource, externalIdentity, isExternalFixtureEnabled, mixVisibleVacancies, visiblePilotRows } from "@/features/vacancies/external-pilot-feed";
import { JobicySnapshotNotice } from "@/components/vacancies/jobicy-snapshot-notice";
import { JobicyWindow } from "@/components/vacancies/jobicy-window";
import { hasJobicySnapshotSlot, jobicyFilterSource, jobicyWindowSize, projectJobicySelection } from "@/features/vacancies/jobicy-snapshot-view";
import { VacancyFeedPagination } from "@/components/vacancies/vacancy-feed-pagination";
import { formatVacancyFacetLabel } from "@/features/vacancies/labels";
import { vacancyFeedEmptyMode } from "@/features/vacancies/feed-empty";
import { PageIntro } from "@/components/common/page-intro";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { experienceLevels, qaTypes, resolveVacancySort, vacancyFacet, vacancySources, workFormats } from "@/features/vacancies/types";
import { formatItDomainLabel } from "@/features/vacancies/domains";
import { vacancyDetailsHref } from "@/features/vacancies/list-navigation";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { JobText } from "@/components/common/job-text";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { getUserSearchPreferences } from "@/server/services/user-search-preferences-service";
import { getVacancyFacetCounts, getVacancyStats, listVacancySummaries } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { findRelatedVacancyStatuses } from "@/server/services/vacancy-duplicate-status";
import {
  listAppliedVacancyIds,
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import { listHiddenVacancyIds } from "@/server/services/vacancy-library-service";
import { getJobicyPilotVacancies } from "@/server/connectors/external-source-stage3/jobicy-pilot-runtime";

export const dynamic = "force-dynamic";

function FacetLabel({ value }: { value: string }) {
  return <JobText en={formatVacancyFacetLabel(value, false)} uk={formatVacancyFacetLabel(value, true)} />;
}

type VacanciesPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

async function readJobicyForFeed() {
  const pilot = await getJobicyPilotVacancies();
  return { ...pilot, readAt: Date.now() };
}

export default async function VacanciesPage({ searchParams }: VacanciesPageProps) {
  // The personal selection is authoritative. A failed preference read must not
  // silently show a QA feed for an account that chose a different direction.
  const [{ selectedDomains: allowedDomains, selectedStacks, isConfigured }, query] = await Promise.all([getUserSearchPreferences(), searchParams]);
  // A new account has not chosen a direction yet: never fall back to QA, send them to Settings.
  if (!isConfigured) {
    return (
      <div className="flex flex-col gap-6">
        <PageIntro
          title={<JobText en="Vacancies" uk="Вакансії" />}
          description={<JobText en="Choose the IT directions you want to search for first." uk="Спершу оберіть IT-напрями, за якими шукати вакансії." />}
        />
        <Card>
          <CardHeader>
            <CardTitle><JobText en="Pick your direction to see vacancies" uk="Оберіть напрям, щоб побачити вакансії" /></CardTitle>
            <CardDescription><JobText en="Your vacancy feed is built from the directions you choose in Settings (QA, Frontend, Backend, Data and others)." uk="Стрічка вакансій формується з напрямів, які ви обираєте в Налаштуваннях (QA, Frontend, Backend, Data та інші)." /></CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/settings#search-domains" className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <JobText en="Choose directions in Settings" uk="Обрати напрями в Налаштуваннях" />
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }
  const params = query ?? {};
  const search = typeof params.search === "string" ? params.search : undefined;
  const itDomain = vacancyFacet(params.itDomain, allowedDomains);
  const includesQa = itDomain && itDomain !== "all" ? itDomain === "qa" : allowedDomains.includes("qa");
  const subSpecialization = includesQa && typeof params.subSpecialization === "string" && params.subSpecialization !== "all"
    ? params.subSpecialization.slice(0, 64)
    : undefined;
  const qaType = includesQa ? vacancyFacet(params.qaType, qaTypes) : undefined;
  // Jobicy and the fixture currently expose QA-only scopes and cannot prove a
  // sub-specialization. Don't even read the shared QA cache for other scopes.
  const allowQaPilot = includesQa && !subSpecialization;
  const pilot = allowQaPilot ? await readJobicyForFeed() : null;
  const jobicySnapshot = pilot?.snapshot ?? null;
  const jobicyRefreshAllowed = pilot?.allowRefresh === true;
  const jobicyDetailsAllowed = pilot?.allowDetails === true;
  const experienceLevel = vacancyFacet(params.experienceLevel, experienceLevels);
  const workFormat = vacancyFacet(params.workFormat, workFormats);
  const incomingSource = typeof params.source === "string" ? params.source : undefined;
  const jobicyEnabled = hasJobicySnapshotSlot(jobicySnapshot);
  const requestedSource = jobicyEnabled ? jobicyFilterSource(incomingSource) : incomingSource;
  const externalFixtureEnabled = allowQaPilot && !jobicyEnabled && isExternalFixtureEnabled(process.env);
  const externalEnabled = jobicyEnabled || externalFixtureEnabled;
  const requestedExternal = externalFilterSource(requestedSource);
  const externalSource = externalEnabled ? requestedExternal : null;
  const nativeSource = vacancyFacet(requestedSource, vacancySources);
  const source = externalSource ? requestedSource : nativeSource;
  const onlyRelevant = params.onlyRelevant === "true";
  const sort = resolveVacancySort(params.sort, externalSource !== null);
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam) ? Math.max(10, Math.min(limitParam, 100)) : 10;

  const pageParam = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  const canShowExternal = externalEnabled && (!source || source === "all" || externalSource !== null);
  // The legacy synthetic opt-in is unchanged. Both view-only slices leave the
  // native page window, counts, saved/application lookups and statuses alone.
  const fixture = externalFixtureEnabled && canShowExternal && page === 1 ? await import("@/features/vacancies/external-pilot-fixtures") : null;
  const previews = fixture ? fixture.makePilotFixturePreviews(qaType)
    .filter((preview) => !externalSource || preview.scope.source === externalSource) : [];
  const externalFilters = { source, search, qaType, experienceLevel, workFormat, onlyRelevant };
  const jobicySlice = pilot && jobicyEnabled && canShowExternal && page === 1
    ? projectJobicySelection(jobicySnapshot, externalFilters, pilot.readAt) : null;
  const jobicyDetailFence = jobicyDetailsAllowed === true && jobicySnapshot?.kind === "ready" && jobicySlice?.state === "ready"
    ? jobicySnapshot.fence : null;
  const externalRows = jobicySlice?.rows ?? (fixture
    ? visiblePilotRows(previews, externalFilters, fixture.pilotFixtureAsOf)
    : []);

  const hiddenIdsPromise = listHiddenVacancyIds();
  const [vacancyItems, stats, facets, appliedIds, hiddenIds] = await Promise.all([
    externalSource
      ? Promise.resolve([])
      : hiddenIdsPromise.then((hiddenVacancyIds) =>
          listVacancySummaries({
            search,
            itDomain,
            allowedDomains,
            selectedStacks,
            subSpecialization,
            qaType,
            experienceLevel,
            workFormat,
            source: nativeSource,
            onlyRelevant,
            sort,
            limit: visibleLimit + 1,
            offset: (page - 1) * visibleLimit,
            hiddenVacancyIds,
          }),
        ),
    getVacancyStats(allowedDomains, selectedStacks),
    getVacancyFacetCounts(allowedDomains, selectedStacks),
    listAppliedVacancyIds(),
    hiddenIdsPromise,
  ]);
  const hasMore = vacancyItems.length > visibleLimit;
  const visibleVacancies = hasMore ? vacancyItems.slice(0, visibleLimit) : vacancyItems;
  const displayRows = mixVisibleVacancies(visibleVacancies, externalRows, sort);
  const incompleteExternal = previews.some((preview) => ["partial", "stale", "outage", "backoff"].includes(preview.state));
  const [cachedResumeMatches, applicationsMap, relatedStatuses] = externalSource
    ? [new Map(), new Map(), new Map()] as const : await Promise.all([
    listCachedResumeMatchesForVacancies(visibleVacancies),
    listApplicationsByVacancyIds(visibleVacancies.map((item) => item.id)),
    findRelatedVacancyStatuses(visibleVacancies, appliedIds, hiddenIds),
  ]);

  // Only the server-selected cards are ever revealable. A different result set
  // starts at six again, even when the new snapshot has the same number of jobs.
  function windowCards(cards: ReactNode[]) {
    if (jobicySnapshot?.kind !== "ready" || !jobicySlice || jobicySlice.rows.length <= jobicyWindowSize) return cards;
    const key = createHash("sha256").update(JSON.stringify([
      externalFilters, sort, visibleLimit, jobicySnapshot.fence, jobicySnapshot.snapshotAt,
      jobicySlice.state, jobicyDetailsAllowed, jobicySlice.rows.map(row => row.job.externalId),
    ])).digest("hex");
    const positions = displayRows.flatMap((row, index) => row.kind === "external" ? [index] : []);
    return <JobicyWindow key={key} positions={positions}>{cards}</JobicyWindow>;
  }

  const buildVacanciesUrl = (nextPage: number, overrides?: { itDomain?: string; subSpecialization?: string }) => {
    const query = new URLSearchParams();
    const effectiveDomain = overrides?.itDomain !== undefined ? overrides.itDomain : itDomain;
    const effectiveSub = overrides?.subSpecialization !== undefined ? overrides.subSpecialization : subSpecialization;
    if (search) query.set("search", search);
    if (effectiveDomain && effectiveDomain !== "all") query.set("itDomain", effectiveDomain);
    if (effectiveSub && effectiveSub !== "all") query.set("subSpecialization", effectiveSub);
    if ((!effectiveDomain || effectiveDomain === "all" || effectiveDomain === "qa") && qaType && qaType !== "all") query.set("qaType", qaType);
    if (experienceLevel && experienceLevel !== "all") query.set("experienceLevel", experienceLevel);
    if (workFormat && workFormat !== "all") query.set("workFormat", workFormat);
    if (source && source !== "all") query.set("source", source);
    if (onlyRelevant) query.set("onlyRelevant", "true");
    if (sort !== "newest") query.set("sort", sort);
    query.set("limit", String(visibleLimit));
    query.set("page", String(nextPage));
    return `/vacancies?${query.toString()}#vacancy-list`;
  };

  const showMultiDomainSwitch = !externalSource && allowedDomains.length > 1;
  const showQaDirectionCard = includesQa;

  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title={canShowExternal ? <JobText en="Vacancies" uk="Вакансії" /> : <JobText en="Relevant Vacancies" uk="Релевантні вакансії" />}
        description={canShowExternal
          ? <JobText en="Vacancies filtered by your selected IT directions in Settings. Resume matching and application tracking are available for listings in the database." uk="Вакансії за напрямами, обраними у Налаштуваннях. Порівняння з резюме та облік відгуків доступні для вакансій у базі." />
          : <JobText en="Vacancies filtered by your selected IT directions in Settings. Compare them with your resume and save interesting opportunities." uk="Вакансії за напрямами, обраними у Налаштуваннях. Порівнюйте їх із резюме та зберігайте цікаві можливості." />}
        meta={<>{canShowExternal ? <span className="text-sm font-medium text-muted-foreground"><JobText en="Vacancies in the database:" uk="Вакансії в базі:" /></span> : null}<span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{stats.relevant}</strong> <JobText uk="релевантних" en="relevant" /></span><span className="text-border">·</span><span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{hiddenIds.length}</strong> <JobText uk="приховано" en="hidden" /></span><span className="text-border">·</span><Link href="/settings#search-domains" className="text-sm font-medium text-primary underline underline-offset-4"><JobText uk={`Напрями (${allowedDomains.map((d) => formatItDomainLabel(d, true, true)).join(", ")})`} en={`Directions (${allowedDomains.map((d) => formatItDomainLabel(d, false, true)).join(", ")})`} /></Link></>}
      />

      {showMultiDomainSwitch ? (
        <div className="flex flex-wrap items-center gap-2" aria-label="Selected IT domains switcher">
          <Link
            href={buildVacanciesUrl(1, { itDomain: "all", subSpecialization: "all" })}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${!itDomain || itDomain === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:bg-muted"}`}
          >
            <JobText en="All selected" uk="Усі обрані" />
          </Link>
          {allowedDomains.map((domain) => {
            const active = itDomain === domain && !subSpecialization;
            return (
              <Link
                key={domain}
                href={buildVacanciesUrl(1, { itDomain: domain, subSpecialization: "all" })}
                className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:bg-muted"}`}
              >
                <JobText en={formatItDomainLabel(domain, false, true)} uk={formatItDomainLabel(domain, true, true)} />
              </Link>
            );
          })}
        </div>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="contents xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1 xl:grid xl:content-start xl:gap-4 xl:self-start">
          <div className="order-1 xl:order-none">
            <VacancyFilters search={search} itDomain={itDomain} selectedDomains={allowedDomains} subSpecialization={subSpecialization} qaType={qaType} experienceLevel={experienceLevel} workFormat={workFormat} source={source} sort={sort} onlyRelevant={onlyRelevant} limit={visibleLimit} externalPilotEnabled={externalEnabled} externalJobicyOnly={jobicyEnabled} />
          </div>
          <aside className="order-3 grid content-start gap-4 xl:order-none">
            <Card size="sm">
              <CardHeader className="pb-2"><CardTitle><JobText en="Sources" uk="Джерела" /></CardTitle><CardDescription><JobText en="Vacancies in the database." uk="Кількість вакансій у базі." /></CardDescription></CardHeader>
              <CardContent className="divide-y divide-border">{facets.sources.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><FacetLabel value={item.value} /><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
            </Card>

            {allowedDomains.length > 1 ? (
              <Card size="sm">
                <CardHeader className="pb-2"><CardTitle><JobText en="IT Domains" uk="IT-напрями" /></CardTitle><CardDescription><JobText en="Breakdown by selected direction." uk="Розподіл за обраними напрямами." /></CardDescription></CardHeader>
                <CardContent className="divide-y divide-border">{facets.domains.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><FacetLabel value={item.value} /><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
              </Card>
            ) : null}

            {showQaDirectionCard ? (
              <Card size="sm">
                <CardHeader className="pb-2"><CardTitle><JobText en="QA direction" uk="Напрям QA" /></CardTitle><CardDescription><JobText en="Breakdown by testing type." uk="Розподіл за напрямами тестування." /></CardDescription></CardHeader>
                <CardContent className="divide-y divide-border">{facets.qaTypes.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><FacetLabel value={item.value} /><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
              </Card>
            ) : null}

            <Card size="sm">
              <CardHeader className="pb-2"><CardTitle><JobText en="Work Format" uk="Формат роботи" /></CardTitle><CardDescription><JobText en="Remote, office or hybrid." uk="Віддалено, офіс або гібрид." /></CardDescription></CardHeader>
              <CardContent className="divide-y divide-border">{facets.workFormats.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><FacetLabel value={item.value} /><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
            </Card>
          </aside>
        </div>
        <div id="vacancy-list" className="order-2 grid min-w-0 content-start scroll-mt-24 gap-3 xl:order-none xl:col-start-1 xl:row-start-1">
          {jobicySlice ? <JobicySnapshotNotice state={jobicySlice.state} showRefresh={jobicyRefreshAllowed === true} />
            : canShowExternal && !jobicyEnabled ? <ExternalPilotFeedNotice previews={previews} firstPage={page === 1} externalOnly={externalSource !== null} /> : null}
          {displayRows.length > 0 ? windowCards(displayRows.map((row) => {
            if (row.kind === "external") {
              const key = externalIdentity(row.value.job);
              if (!jobicySlice) return <ExternalPilotFixtureCard key={key} row={row.value} />;
              const description = jobicySlice.fullDetails.get(row.value.job.externalId) ?? null;
              return <JobicySnapshotCard key={key} row={row.value} description={description}
                detailFence={description ? null : jobicyDetailFence} />;
            }
            const vacancyRow = row.value;
            const vacancy = { ...vacancyRow };
            delete vacancy.matchDescription;
            const application = applicationsMap.get(vacancy.id);
            return (
              <VacancyCardWithActions
                key={vacancy.id}
                vacancy={vacancy}
                showDiscoveryDate={sort === "discovered"}
                detailsHref={vacancyDetailsHref(vacancy.id, buildVacanciesUrl(page))}
                relatedStatus={relatedStatuses.get(vacancy.id)}
                score={cachedResumeMatches.get(vacancy.id)?.matchPercentage}
                application={application ? {
                  vacancyId: application.vacancyId,
                  applicationDate: application.applicationDate.toISOString(),
                  responseStatus: application.responseStatus,
                  responseDate: application.responseDate?.toISOString() ?? null,
                  notes: application.notes,
                } : null}
                applicationAction={
                  <ApplicationActionButton
                    vacancyId={vacancy.id}
                    localizedTrigger
                    appliedClassName="bg-success text-success-foreground hover:bg-[color-mix(in_oklch,var(--success),var(--success-foreground)_10%)]"
                    application={application ? {
                      vacancyId: application.vacancyId,
                      applicationDate: application.applicationDate.toISOString(),
                      responseStatus: application.responseStatus,
                      responseDate: application.responseDate?.toISOString() ?? null,
                      notes: application.notes,
                    } : null}
                  />
                }
                isHidden={hiddenIds.includes(vacancy.id)}
              />
            );
          })) : jobicySlice && externalSource ? null : externalSource && page === 1 ? (
            <Card size="sm">
              <CardHeader>
                <CardTitle>{incompleteExternal ? <JobText uk="Немає результатів для показу" en="No results available to show" />
                  : <JobText uk="Немає зовнішніх вакансій для цих фільтрів" en="No external vacancies for these filters" />}</CardTitle>
                <CardDescription>{incompleteExternal ? <JobText uk="Перегляд може бути неповним. Виберіть інше джерело або поверніться пізніше." en="This preview may be incomplete. Choose another source or return later." />
                  : <JobText uk="Змініть фільтри або виберіть інше джерело." en="Change the filters or choose another source." />}</CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <VacancyFeedEmpty
              mode={vacancyFeedEmptyMode(page, { search, itDomain, subSpecialization, qaType, experienceLevel, workFormat, source, onlyRelevant })}
              firstPageHref={buildVacanciesUrl(1)}
            />
          )}

          {!externalSource && (hasMore || page > 1) ? (
            <div className="flex flex-col items-center gap-3 pt-3">
              <p className="text-sm text-muted-foreground">{visibleVacancies.length > 0 ? `${(page - 1) * visibleLimit + 1}–${(page - 1) * visibleLimit + visibleVacancies.length}` : "0"}</p>
              <VacancyFeedPagination
                page={page}
                previousHref={page > 1 ? buildVacanciesUrl(page - 1) : undefined}
                nextHref={hasMore ? buildVacanciesUrl(page + 1) : undefined}
              />
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
