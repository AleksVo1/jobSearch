import { JobText } from "@/components/common/job-text";
import { JobicyRefreshControl } from "@/components/vacancies/jobicy-refresh-control";
import type { JobicySliceState } from "@/features/vacancies/jobicy-snapshot-view";

const labels: Record<JobicySliceState, readonly [en: string, uk: string]> = {
  ready: [
    "This is a limited Jobicy slice. Other listings may be available on Jobicy.",
    "Це обмежена вибірка Jobicy. Інші вакансії можуть бути на Jobicy.",
  ],
  stale: [
    "The latest Jobicy results couldn’t be confirmed. Any displayed listings were fetched earlier.",
    "Не вдалося підтвердити нові результати Jobicy. Якщо є показані вакансії, їх отримано раніше.",
  ],
  empty: [
    "No jobs were found in this available Jobicy snapshot. This is not the entire site.",
    "У цій доступній вибірці Jobicy вакансій немає. Це не всі вакансії сайту.",
  ],
  filtered_empty: [
    "No jobs in the available Jobicy slice match these filters.",
    "У доступній вибірці Jobicy немає вакансій за цими фільтрами.",
  ],
  incomplete: [
    "There are no results to show from this limited slice. Jobicy may have other listings.",
    "У цій обмеженій вибірці немає результатів для показу. На Jobicy можуть бути інші вакансії.",
  ],
  unavailable: [
    "Jobicy results aren’t available right now. Listings in the database are unaffected.",
    "Результати Jobicy зараз недоступні. Вакансії в базі не змінено.",
  ],
};

export function JobicySnapshotNotice({ state, showRefresh = false }: { state: JobicySliceState; showRefresh?: boolean }) {
  const [en, uk] = labels[state];
  return <aside data-native-i18n data-testid="jobicy-snapshot-notice" data-jobicy-state={state}
    className="grid min-w-0 gap-1 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
    <p className="font-semibold text-card-foreground"><JobText en="Jobicy · limited slice" uk="Jobicy · обмежена вибірка" /></p>
    <p><JobText en={en} uk={uk} /></p>
    <p><JobText en="Jobicy listings aren’t included in the database counts or pagination."
      uk="Вакансії Jobicy не враховано в лічильниках і нумерації сторінок бази." /></p>
    {showRefresh ? <JobicyRefreshControl /> : null}
  </aside>;
}
