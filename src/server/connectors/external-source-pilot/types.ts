export const PILOT_SOURCES = ["jobicy", "himalayas"] as const;
export const PILOT_FILTERS = ["qa", "manual-qa", "automation-qa"] as const;
export type PilotSource = typeof PILOT_SOURCES[number];
export type PilotFilter = typeof PILOT_FILTERS[number];

export interface PilotScope {
  readonly source: PilotSource;
  readonly country: "UA";
  readonly filter: PilotFilter;
}

export type PilotPeriod = "hour" | "day" | "week" | "fortnight" | "month" | "year";
export type PilotLocationSignal = "provider_reported_ukraine" | "provider_reported_worldwide" |
  "provider_reported_other_locations" | "provider_reports_ukraine_excluded" | "unknown";

export interface PilotJob {
  source: PilotSource;
  externalId: string;
  detailsId: string | null;
  title: string;
  company: string;
  employmentTypes: string[];
  attribution: {
    label: "Jobicy" | "Himalayas";
    url: string;
    distribution: "credit_required" | "first_party_only";
  };
  applicationLink: string;
  workFormat: "remote";
  eligibility: {
    country: "UA";
    independentlyConfirmed: false;
    providerSignal: PilotLocationSignal;
    locationText: string | null;
    locations: string[] | null;
    timezones: number[] | null;
    reviewReasons: string[];
  };
  publishedAt: string | null;
  updatedAt: string | null;
  scheduledExpiryAt: string | null;
  availability: "active" | "unknown";
  salary: {
    min: number | null;
    max: number | null;
    currency: string | null;
    period: PilotPeriod | null;
  };
}

export type PilotState = "ready" | "empty" | "partial" | "stale" | "outage" | "backoff";
export type PilotIssue = "outage" | "backoff" | "reader_not_configured" | "timeout";

export interface PilotPreview {
  version: 1;
  scope: PilotScope;
  state: PilotState;
  coverage: "complete" | "bounded" | null;
  fetchedAt: string | null;
  retryAt: string | null;
  issue: PilotIssue | null;
  jobs: PilotJob[];
}

// Only controlled server adapters may implement this. It receives no Request or owner data.
// Its unknown result is parsed against the selected provider projection before it is returned.
export type PilotReader = (scope: PilotScope, signal: AbortSignal) => Promise<unknown>;
