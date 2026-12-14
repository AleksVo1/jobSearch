import { JobText } from "@/components/common/job-text";
import { pilotProvider, type PilotPreview } from "@/features/vacancies/external-pilot-feed";

export function ExternalPilotFeedNotice({ previews, firstPage, externalOnly }: {
  previews: readonly PilotPreview[];
  firstPage: boolean;
  externalOnly: boolean;
}) {
  return (
    <aside data-native-i18n data-testid="external-pilot-feed-notice" className="grid min-w-0 gap-1 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
      <p className="font-semibold text-card-foreground"><JobText uk="Зовнішні вакансії · тестові дані" en="External vacancies · fixture data" /></p>
      {externalOnly
        ? <p><JobText uk="Показано лише вибране зовнішнє джерело. Результати можуть бути неповними." en="Only the selected external source is shown. Results may be incomplete." /></p>
        : <p><JobText
          uk="Зовнішні результати додаються лише до першої сторінки. Лічильники та нумерація сторінок стосуються вакансій у базі."
          en="External results are added to the first page only. Counts and page numbers cover vacancies in the database."
        /></p>}
      {firstPage ? <p><JobText
        uk="Вакансії без дати публікації показано після датованих вакансій цієї сторінки."
        en="Listings without a publication date appear after dated listings on this page."
      /></p> : null}
      {previews.map((preview) => {
        const provider = pilotProvider(preview.scope.source);
        if (preview.state === "outage") return <p key={provider} role="status"><JobText
          uk={`Не вдалося отримати вакансії з ${provider}.`} en={`Couldn’t load listings from ${provider}.`} /></p>;
        if (preview.state === "backoff") return <p key={provider} role="status"><JobText
          uk={`Забагато запитів до ${provider}.`} en={`Too many requests to ${provider}.`} /></p>;
        if (preview.state === "stale") return <p key={provider} role="status"><JobText
          uk={`Показано вакансії, отримані з ${provider} раніше.`} en={`Showing previously fetched listings from ${provider}.`} /></p>;
        if (preview.state === "partial" || preview.coverage === "bounded") return <p key={provider}><JobText
          uk={`Результати з ${provider} можуть бути неповними.`} en={`Results from ${provider} may be incomplete.`} /></p>;
        return null;
      })}
    </aside>
  );
}
