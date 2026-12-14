import test from "node:test";
import assert from "node:assert/strict";
import {
  exactProviderHref, externalFilterSource, externalIdentity, externalLocationKnown, isExternalFixtureEnabled,
  mixVisibleVacancies, validatePilotDetails, visiblePilotRows,
} from "../src/features/vacancies/external-pilot-feed.ts";

const now = Date.parse("2026-12-14T12:00:00Z");
const make = (source, externalId, additional = {}) => ({
  source, externalId, title: "Same title", company: "Fixture Corp", workFormat: "remote",
  detailsId: externalId + "-detail", publishedAt: "2026-12-13T12:00:00Z", updatedAt: "2026-12-14T10:00:00Z",
  eligibility: { providerSignal: "unknown", timezones: [], reviewReasons: [] },
  availability: "unknown", ...additional,
});
const preview = (source, jobs, state = "ready", filter = "qa") => ({
  version: 1, scope: { source, country: "UA", filter }, fetchedAt: "2026-12-14T10:00:00Z", state, jobs,
});
const native = [
  { id: "existing-new", publishedAt: new Date("2026-12-14T10:00:00Z"), discoveredAt: null, title: "Same title" },
  { id: "existing-old", publishedAt: null, discoveredAt: new Date("2026-12-12T10:00:00Z"), title: "Older" },
];
const id = (row) => row.kind === "native" ? row.value.id : externalIdentity(row.value.job);
const show = (job, freshness = "current") => ({ job, freshness, fetchedAt: "2026-12-14T12:00:00Z" });

test("gate exists only for explicit synthetic local development, not production or NEXT_PUBLIC-like intent", () => {
  for (const env of [{}, { NODE_ENV: "development" }, { NODE_ENV: "production", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: "synthetic" },
    { NODE_ENV: "development", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: "true" }]) assert.equal(isExternalFixtureEnabled(env), false);
  assert.equal(isExternalFixtureEnabled({ NODE_ENV: "development", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: "synthetic" }), true);
  assert.equal(externalFilterSource("external-jobicy"), "jobicy");
  assert.equal(externalFilterSource("external-himalayas"), "himalayas");
  assert.equal(externalFilterSource("jobicy"), null);
});

test("external identity includes the source and remains distinct from same-title native rows", () => {
  const a = make("jobicy", "123");
  const b = make("himalayas", "123");
  const rows = visiblePilotRows([preview("jobicy", [a, a]), preview("himalayas", [b])], {}, now);
  assert.deepEqual(rows.map((r) => externalIdentity(r.job)), ["external:jobicy:123", "external:himalayas:123"]);
  assert.equal(mixVisibleVacancies(native, rows, "newest").length, 4);
});

test("published Jobicy interleaves both directions; Himalayas updated is not a publication sort key", () => {
  const a = show(make("jobicy", "middle"));
  const b = show(make("himalayas", "updated", { publishedAt: null }));
  assert.deepEqual(mixVisibleVacancies(native, [b, a], "newest").map(id), [
    "existing-new", "external:jobicy:middle", "existing-old", "external:himalayas:updated",
  ]);
  assert.deepEqual(mixVisibleVacancies([...native].reverse(), [b, a], "oldest").map(id), [
    "existing-old", "external:jobicy:middle", "existing-new", "external:himalayas:updated",
  ]);
  assert.deepEqual(mixVisibleVacancies(native, [], "newest").map((r) => r.value), native);
});

test("external source, keyword and verified compatible facet scope filter without fabricating classifications", () => {
  const a = make("jobicy", "A", { title: "Accessibility QA" });
  const b = make("himalayas", "B", { title: "Network analyst" });
  const previews = [preview("jobicy", [a], "partial", "manual-qa"), preview("himalayas", [b])];
  assert.deepEqual(visiblePilotRows(previews, { source: "external-jobicy", qaType: "manual", search: "accessibility", workFormat: "remote" }, now).map((r) => r.job), [a]);
  for (const filters of [{ source: "dou" }, { source: "external-himalayas", qaType: "manual" }, { experienceLevel: "senior" },
    { onlyRelevant: true }, { workFormat: "office" }, { qaType: "mixed" }, { search: "missing title" }]) {
    assert.deepEqual(visiblePilotRows(previews, filters, now), []);
  }
});

test("provider outage does not remove internal rows; stale entries are tagged and expired or explicitly unavailable never mix", () => {
  const valid = make("jobicy", "visible");
  const expired = make("jobicy", "expired", { scheduledExpiryAt: new Date(now).toISOString() });
  const hidden = make("jobicy", "hidden", { availability: "hidden" });
  const closed = make("jobicy", "closed", { availability: "closed" });
  const excluded = make("jobicy", "excluded", { eligibility: { providerSignal: "provider_reports_ukraine_excluded" } });
  const items = visiblePilotRows([preview("jobicy", [valid,expired,hidden,closed,excluded], "stale"),
    preview("himalayas", [make("himalayas", "dropped")], "outage")], {}, now);
  assert.deepEqual(items.map((r) => [r.job.externalId, r.freshness]), [["visible", "stale"]]);
  assert.deepEqual(mixVisibleVacancies(native, [], "newest").map(id), ["existing-new", "existing-old"]);
});

test("only source-reported explicit Ukraine without extra constraints gets a positive provider-only label", () => {
  for (const providerSignal of ["unknown", "provider_reported_worldwide", "provider_reported_other_locations"]) {
    assert.equal(externalLocationKnown(make("jobicy", "row", { eligibility: { providerSignal, reviewReasons: [], timezones: [] } })), false);
  }
  const affirmative = { providerSignal: "provider_reported_ukraine", reviewReasons: ["not_independently_verified"], timezones: [] };
  assert.equal(externalLocationKnown(make("jobicy", "one", { eligibility: affirmative })), true);
  assert.equal(externalLocationKnown(make("himalayas", "one", { eligibility: { ...affirmative, timezones: [2] } })), false);
});

test("exact canonical paths for Jobicy and Himalayas stay unchanged; unsupported destinations are not actionable", () => {
  const jobicy = "https://jobicy.com/jobs/123-fixture?ref=demo%20only";
  const h = "https://himalayas.app/companies/fixture/jobs/a?src=demo%2fonly#apply";
  assert.equal(exactProviderHref("jobicy", jobicy, "action"), jobicy);
  assert.equal(exactProviderHref("himalayas", h, "action"), h);
  assert.equal(exactProviderHref("himalayas", "https://himalayas.app/apply/fixture", "action"), "https://himalayas.app/apply/fixture");
  assert.equal(exactProviderHref("himalayas", "https://himalayas.app/", "attribution"), "https://himalayas.app/");
  assert.equal(exactProviderHref("himalayas", "https://himalayas.app/", "action"), null);
  for (const input of ["https://jobicy.com.invalid/jobs/a", "http://jobicy.com/jobs/a", "https://name@jobicy.com/jobs/a",
    " https://jobicy.com/jobs/a", "https://jobicy.com/settings", h]) assert.equal(exactProviderHref("jobicy", input, "action"), null);
});

test("details must match provider/opaque ID/row and structured description, without losing typed failures", () => {
  const job = make("jobicy", "id");
  const valid = { kind: "detail", detail: { version: 1, source: job.source, detailsId: job.detailsId, job,
    description: { state: "complete", blocks: [{ kind: "paragraph", text: "<em>literal text</em>" }], reason: null } } };
  assert.strictEqual(validatePilotDetails(job, valid), valid);
  for (const patch of [{ source: "himalayas" }, { detailsId: "another-row" }, { job: { ...job, externalId: "other" } },
    { description: { state: "complete", blocks: [{ kind: "raw", text: "unsupported" }] } }]) {
    assert.deepEqual(validatePilotDetails(job, { kind: "detail", detail: { ...valid.detail, ...patch } }), { kind: "unavailable" });
  }
  for (const kind of ["closed", "expired", "missing", "unavailable", "backoff"]) assert.deepEqual(validatePilotDetails(job, { kind }), { kind });
});
