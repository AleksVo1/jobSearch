import type {
  LoadPilotDetail, PilotDescriptionBlock, PilotDetailResult, PilotFilter, PilotPreview, PilotSource, PilotVacancy,
} from "@/features/vacancies/external-pilot-feed";

const received = "2026-12-14T12:00:00.000Z";
export const pilotFixtureAsOf = Date.parse(received);
type Fixture = PilotVacancy & { scope: PilotFilter };

const jobs: readonly Fixture[] = [
  {
    source: "jobicy", externalId: "999991", detailsId: "999991", scope: "manual-qa",
    title: "Manual QA Engineer", company: "Fixture Payments", employmentTypes: ["full-time"],
    attribution: { label: "Jobicy", url: "https://jobicy.com/jobs/999991-synthetic-quality-role?ref=fixture%20only", distribution: "credit_required" },
    applicationLink: "https://jobicy.com/jobs/999991-synthetic-quality-role?ref=fixture%20only",
    workFormat: "remote", eligibility: {
      country: "UA", independentlyConfirmed: false, providerSignal: "provider_reported_ukraine",
      locationText: "Ukraine", locations: ["Ukraine"], timezones: [], reviewReasons: ["not_independently_verified"],
    },
    publishedAt: "2026-12-13T10:00:00.000Z", updatedAt: null, scheduledExpiryAt: null, availability: "unknown",
    salary: { min: 1400, max: 2100, currency: "USD", period: "month" },
  },
  {
    source: "himalayas", externalId: "999991", detailsId: "id~999991", scope: "automation-qa",
    title: "Manual QA Engineer", company: "Synthetic Mobile Lab", employmentTypes: ["contract"],
    attribution: { label: "Himalayas", url: "https://himalayas.app/companies/fixture-mobile/jobs/mobile-test", distribution: "first_party_only" },
    applicationLink: "https://himalayas.app/companies/fixture-mobile/jobs/mobile-test?src=demo%20only#apply",
    workFormat: "remote", eligibility: {
      country: "UA", independentlyConfirmed: false, providerSignal: "provider_reported_worldwide",
      locationText: null, locations: [], timezones: [2, 3], reviewReasons: ["timezone_overlap_needs_review"],
    },
    publishedAt: null, updatedAt: "2026-12-14T10:00:00.000Z", scheduledExpiryAt: null, availability: "unknown",
    salary: { min: null, max: null, currency: null, period: null },
  },
];

const blocks: readonly PilotDescriptionBlock[] = [
  { kind: "heading", text: "About this synthetic role" },
  { kind: "paragraph", text: "Fixture Payments is an invented company. The role checks payment flows on mobile and web." },
  { kind: "heading", text: "Responsibilities and requirements" },
  { kind: "list_item", text: "Write and run regression checks for checkout." },
  { kind: "list_item", text: "Document API findings with clear steps." },
  { kind: "paragraph", text: "A literal marker like <em>kept as text</em> remains text in this fixture." },
  { kind: "paragraph", text: "Final section: Full synthetic source text ends here." },
];

function publicJob({ scope, ...job }: Fixture): PilotVacancy {
  void scope;
  return job;
}

export function makePilotFixturePreviews(requestedQaType?: string): PilotPreview[] {
  const filter = requestedQaType === "manual" ? "manual-qa" : requestedQaType === "automation" ? "automation-qa" : "qa";
  return (["jobicy", "himalayas"] as const).map((source) => {
    const found = jobs.filter((job) => job.source === source && (filter === "qa" || job.scope === filter)).map(publicJob);
    return {
      version: 1, scope: { source, country: "UA", filter }, state: found.length ? "partial" : "empty",
      coverage: found.length ? "bounded" : "complete", fetchedAt: received, retryAt: null, issue: null, jobs: found,
    };
  });
}

export const loadPilotFixtureDetail: LoadPilotDetail = async (source: PilotSource, detailsId: string): Promise<PilotDetailResult> => {
  await new Promise<void>((resolve) => setTimeout(resolve, 120));
  const item = jobs.find((job) => job.source === source && job.detailsId === detailsId);
  if (!item) return { kind: "missing" };
  const description = source === "jobicy" ? { state: "complete", blocks, reason: null } as const
    : { state: "unavailable", blocks: [], reason: "not_full" } as const;
  return { kind: "detail", detail: { version: 1, source, detailsId, job: publicJob(item), description } };
};
