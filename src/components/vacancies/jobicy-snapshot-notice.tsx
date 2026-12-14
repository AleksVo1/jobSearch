import { JobText } from "@/components/common/job-text";
import { JobicyRefreshControl } from "@/components/vacancies/jobicy-refresh-control";
import type { JobicySliceState } from "@/features/vacancies/jobicy-snapshot-view";

const labels: Record<JobicySliceState, readonly [en: string, uk: string]> = {
  ready: [
    "Only some openings are shown. Find more on Jobicy.",
    "Показуємо лише частину вакансій. Більше можна знайти на Jobicy.",
  ],
  stale: [
    "Any Jobicy listings shown are from an earlier update. Their availability has not been confirmed.",
    "Показані вакансії Jobicy завантажено раніше. Їхня актуальність не підтверджена.",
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
    <p className="font-semibold text-card-foreground"><JobText en="Jobicy · selected listings" uk="Jobicy · частина вакансій" /></p>
    <p><JobText en={en} uk={uk} /></p>
    <p><JobText en="Jobicy listings aren’t included in the database counts or pagination."
      uk="Вакансії Jobicy не враховано в лічильниках і нумерації сторінок бази." /></p>
    {showRefresh ? <JobicyRefreshControl /> : null}
  </aside>;
}
