import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const folder = new URL("../src/server/connectors/external-source-stage2/", import.meta.url);
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const exported = {};
  cache.set(file, exported);
  const compiled = ts.transpileModule(readFileSync(new URL(file, folder), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(compiled, {
    exports: exported, Buffer, URL, Intl,
    require(name) {
      assert.equal(name, "./shape", "No transport, app, stage1 store or DB dependency is allowed");
      return load("shape.ts");
    },
    fetch() { assert.fail("Stage 2 must not attempt fetch"); },
  });
  return exported;
}

const { projectStage2Snapshot: project, projectStage2Detail: detail } = load("project.ts");
const plain = (value) => JSON.parse(JSON.stringify(value));
const NOW = Date.parse("2026-12-14T15:40:00Z");
const FETCHED = "2026-12-14T15:20:00Z";
const CHECKED = "2026-12-14T15:34:00Z";
const JOB_SCOPE = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const HIM_SCOPE = { ...JOB_SCOPE, provider: "himalayas" };
const JOB_URL = "https://jobicy.com/jobs/101-fixture-qa?utm_source=api%20fixture#details";
const HIM_SOURCE = "https://himalayas.app/companies/fixture-labs/jobs/mobile-qa";
const HIM_APPLY = HIM_SOURCE + "?utm_source=api#!apply";

const job = (other = {}) => ({
  source: "jobicy", externalId: "101", title: "QA Engineer", companyName: "Synthetic Lab",
  originalSourceUrl: JOB_URL, vacancyUrl: JOB_URL, locationRaw: "Ukraine",
  ukraineEligibility: { status: "eligible", evidence: "Ukraine" },
  publishedAt: "2026-12-13T11:00:00+02:00", updatedAt: "2026-12-12T09:00:00Z",
  scheduledExpiryAt: "2027-01-04T08:00:00Z", availability: "active",
  salary: { min: 1300, max: 1800, currency: "USD", period: "monthly" },
  ...other,
});
const himJob = (other = {}) => ({
  providerId: HIM_SOURCE, source: { id: "himalayas", href: HIM_SOURCE, distribution: "first_party_only" },
  title: "Mobile QA", company: "Fixture Labs", applicationLink: HIM_APPLY,
  locationRestrictions: ["Ukraine"], timezoneRestrictions: [],
  uaEligibility: { providerSignal: "provider_reported_ukraine", independentlyConfirmed: false, reviewReasons: ["not_independently_verified"] },
  postedAt: "2026-12-12T09:00:00Z", updatedAt: "2026-12-14T10:05:00Z", expiresAt: "2027-01-08T00:00:00Z",
  salary: { min: null, max: 2200, currency: "EUR", period: "fortnightly" },
  ...other,
});
const jobFeed = (records = [job()], extra = {}) => ({
  version: 1, surface: "first_party_private", scope: JOB_SCOPE,
  result: { fetchedAt: FETCHED, feed: { outcome: "complete", pages: 1, invalid: 0, records, failure: null }, ...extra },
});
const himFeed = (jobs = [himJob()], extra = {}) => ({
  version: 1, surface: "first_party_private", scope: HIM_SCOPE,
  result: { status: "fresh", freshness: "network", reason: null, httpStatus: null, fetchedAt: FETCHED,
    pagesRead: 2, coverage: "empty_page", countQuality: "approximate", discarded: { invalid: 0 }, jobs, ...extra },
});
const jobStatuses = (records, extra = {}) => ({
  version: 1, kind: "jobicy_v2_statuses", scope: JOB_SCOPE, checkedAt: CHECKED,
  result: { outcome: "complete", failure: null, records }, ...extra,
});
const jobStatus = (status, other = {}) => ({ externalId: "101", observed: true, status, ...other });
const himStatuses = (records, extra = {}) => ({
  version: 1, kind: "himalayas_single_job_statuses", scope: HIM_SCOPE, records, ...extra,
});
const himStatus = (status, statusCode, other = {}) => ({
  source: "himalayas", externalId: HIM_SOURCE, observed: true, status, statusCode, checkedAt: CHECKED, ...other,
});
function onlyJob(input) {
  const out = project(input, NOW);
  assert.equal(out.outcome, "complete", JSON.stringify(out));
  assert.equal(out.publish.jobs.length, 1);
  return out.publish.jobs[0];
}
const cached = (jobs, extra = {}) => ({
  version: 1, scope: JOB_SCOPE,
  snapshot: { kind: "snapshot", freshness: "stale", fence: "37", fetchedAt: "2026-12-14T13:00:00Z", jobs, ...extra },
});

test("explicit Stage2 allowlist drops extra nested provider/token/candidate metadata", () => {
  const source = job({
    candidateEmail: "fixture@example.invalid",
    applicant: { notes: "SYNTHETIC_CANDIDATE", url: "https://example.invalid/private" },
    rawPayload: { token: "SYNTHETIC_PROVIDER_TOKEN", html: "<p>Fixture markup</p>" },
    employerLogo: "https://example.invalid/logo",
    salary: { min: 1300, max: 1800, currency: "USD", period: "monthly", personal: "SYNTHETIC_PRIVATE" },
  });
  const result = project(jobFeed([source]), NOW);
  const row = result.publish.jobs[0];
  assert.deepEqual(Object.keys(row).sort(), ["source", "externalId", "title", "company", "sourceUrl", "applicationUrl",
    "attribution", "geography", "publishedAt", "updatedAt", "expiresAt", "checkedAt", "availability", "salary"].sort());
  assert.equal(row.applicationUrl, JOB_URL);
  assert.equal(row.sourceUrl, JOB_URL);
  assert.equal(row.publishedAt, "2026-12-13T09:00:00.000Z");
  assert.equal(row.updatedAt, null);
  assert.equal(row.checkedAt, null);
  assert.equal(row.availability, "unknown", "untrusted row.active cannot become status evidence");
  assert.equal(row.geography.providerSignal, "ukraine");
  assert.equal(row.geography.independentlyConfirmed, false);
  assert.deepEqual(plain(row.salary), { min: 1300, max: 1800, currency: "USD", period: "month" });
  for (const marker of ["fixture@example.invalid", "SYNTHETIC_CANDIDATE", "SYNTHETIC_PROVIDER_TOKEN", "<p>", "SYNTHETIC_PRIVATE"]) {
    assert.ok(!JSON.stringify(result).includes(marker));
  }
});

test("Himalayas preserves exact distinct native Apply/source links, update semantics and restrictive distribution", () => {
  const row = onlyJob(himFeed());
  assert.equal(row.sourceUrl, HIM_SOURCE);
  assert.equal(row.applicationUrl, HIM_APPLY);
  assert.equal(row.externalId, HIM_SOURCE);
  assert.equal(row.attribution.distribution, "first_party_private");
  assert.equal(row.publishedAt, null);
  assert.equal(row.updatedAt, "2026-12-14T10:05:00.000Z");
  assert.equal(row.availability, "unknown");
  assert.deepEqual(plain(row.salary), { min: null, max: 2200, currency: "EUR", period: "fortnight" });
  const home = onlyJob(himFeed([himJob({ source: { id: "himalayas", href: "https://himalayas.app/", distribution: "first_party_only" } })]));
  assert.equal(home.sourceUrl, "https://himalayas.app/");
  assert.equal(home.applicationUrl, HIM_APPLY);
});

test("reject mismatching scopes/schema revisions and explicit syndication/JSON-LD modes", () => {
  for (const extra of [
    { version: undefined }, { version: 2 }, { schemaVersion: 2 }, { surface: "partner_site" },
    { surface: undefined }, { thirdPartyExport: true }, { jobPostingJsonLd: true }, { syndicate: "true" },
    { scope: { ...JOB_SCOPE, country: "US" } }, { scope: { ...JOB_SCOPE, filter: "developer" } },
    { scope: { ...JOB_SCOPE, provider: "manual" } }, { scope: { ...JOB_SCOPE, version: 2 } },
  ]) {
    const result = project({ ...jobFeed(), ...extra }, NOW);
    assert.equal(result.outcome, "failed");
    assert.equal(result.publish, null);
  }
  const legal = project({ ...jobFeed(), thirdPartyExport: false, jobPostingJsonLd: false, syndicate: false }, NOW);
  assert.equal(legal.outcome, "complete");
});

test("unapproved URL shapes and transient parameters are rejected, never rewritten to an ATS or homepage", () => {
  for (const url of [
    "https://example.invalid/jobs/fixture",
    "http://jobicy.com/jobs/fixture",
    "https://jobicy.com/jobs/fixture?session_token=synthetic",
    "https://jobicy.com/jobs/fixture?utm_source=fixture%40example.invalid",
    "https://jobicy.com/jobs/fixture?utm_source=one&utm_source=two",
    "https://jobicy.com/jobs/fixture#unvalidated",
  ]) {
    const result = project(jobFeed([job({ originalSourceUrl: url, vacancyUrl: url })]), NOW);
    assert.equal(result.publish, null);
    assert.equal(result.issue, "invalid_rows");
    assert.ok(!JSON.stringify(result).includes(url));
  }
  for (const other of [
    { applicationLink: "https://example.invalid/ats/job" },
    { applicationLink: "https://himalayas.app/" },
    { applicationLink: HIM_SOURCE + "?applicant=synthetic" },
    { source: { id: "himalayas", href: HIM_SOURCE, distribution: "syndicated" } },
  ]) assert.equal(project(himFeed([himJob(other)]), NOW).publish, null);
});

test("malformed types and contact/HTML strings cannot populate title or company", () => {
  for (const other of [
    { title: "Apply <strong>Fixture</strong>" }, { title: "QA fixture@example.invalid" },
    { title: "QA https://example.invalid" }, { companyName: "Fixture +1 202 555 0101" },
    { companyName: ["secret", "not", "a", "company"] }, { externalId: "1e2" }, { externalId: "0" },
    { externalId: "9007199254740992" }, { title: "x".repeat(241) },
  ]) {
    const value = project(jobFeed([job(other)]), NOW);
    assert.equal(value.issue, "invalid_rows");
    assert.equal(value.publish, null);
  }
});

test("provider geography never becomes confirmed, conditioned, contradictory and vague signals stay reviewable", () => {
  for (const [jobData, signal, needsReview] of [
    [job(), "ukraine", false],
    [job({ title: "QA Engineer — US only" }), "ukraine", true],
    [job({ locationRaw: "Europe", ukraineEligibility: { status: "eligible", evidence: "Europe" } }), "unknown", true],
    [job({ locationRaw: "Anywhere", ukraineEligibility: { status: "eligible", evidence: "Anywhere" } }), "worldwide", true],
    [job({ locationRaw: "Anywhere except Ukraine", ukraineEligibility: { status: "eligible", evidence: "Anywhere except Ukraine" } }), "unknown", true],
    [job({ locationRaw: "Ukraine excluded", ukraineEligibility: { status: "not_eligible", evidence: "Ukraine excluded" } }), "ukraine_excluded", true],
  ]) {
    const geo = onlyJob(jobFeed([jobData])).geography;
    assert.equal(geo.providerSignal, signal);
    assert.equal(geo.needsReview, needsReview);
    assert.equal(geo.independentlyConfirmed, false);
  }
  const contradicted = onlyJob(himFeed([himJob({
    locationRestrictions: ["Canada"], uaEligibility: { providerSignal: "provider_reported_ukraine", independentlyConfirmed: true },
  })]));
  assert.equal(contradicted.geography.providerSignal, "unknown");
  const constrained = onlyJob(himFeed([himJob({ timezoneRestrictions: [-5] })]));
  assert.equal(constrained.geography.providerSignal, "ukraine");
  assert.equal(constrained.geography.needsReview, true);
});

test("timestamps are independent, malformed/impossible dates and unsupported salary values are not guessed", () => {
  const row = onlyJob(jobFeed([job({
    publishedAt: "2026-02-31T10:10:00Z", scheduledExpiryAt: "yesterday",
    salary: { min: "1500", max: 1700, currency: "???", period: "fortnightly" },
  })]));
  assert.deepEqual([row.publishedAt, row.updatedAt, row.expiresAt, row.checkedAt], [null, null, null, null]);
  assert.deepEqual(plain(row.salary), { min: null, max: 1700, currency: null, period: null });
  const reversed = onlyJob(himFeed([himJob({ salary: { min: 4000, max: 2000, currency: "EUR", period: "annual" } })]));
  assert.deepEqual(plain(reversed.salary), { min: null, max: null, currency: null, period: null });
});

test("fresh Jobicy batch evidence activates exact ID only; unknown, stale and future checks do not", () => {
  const raw = jobFeed([job(), job({ externalId: "102" })]);
  const current = project({ ...raw, observations: jobStatuses([jobStatus("active")]) }, NOW);
  assert.deepEqual(plain(current.publish.jobs.map((row) => [row.externalId, row.availability, row.checkedAt])), [
    ["101", "active", "2026-12-14T15:34:00.000Z"], ["102", "unknown", null],
  ]);
  for (const [status, date] of [["unknown", CHECKED], ["active", "2026-12-14T13:00:00Z"], ["active", "2026-12-14T16:00:00Z"]]) {
    const record = onlyJob({ ...jobFeed(), observations: jobStatuses([jobStatus(status)], { checkedAt: date }) });
    assert.equal(record.availability, "unknown");
  }
});

test("only an exact observed well-formed Jobicy batch can suppress closed", () => {
  const closed = project({ ...jobFeed(), observations: jobStatuses([jobStatus("closed")]) }, NOW);
  assert.equal(closed.publish.jobs.length, 0);
  assert.deepEqual(plain(closed.suppressed), [{ source: "jobicy", externalId: "101", reason: "closed", checkedAt: "2026-12-14T15:34:00.000Z" }]);
  for (const observations of [
    jobStatuses([jobStatus("closed", { observed: false })]),
    jobStatuses([jobStatus("closed"), jobStatus("active")]),
    jobStatuses([jobStatus("closed", { externalId: "102" })]),
    jobStatuses([jobStatus("closed")], { scope: { ...JOB_SCOPE, filter: "automation-qa" } }),
    jobStatuses([], { result: { outcome: "failed", failure: {}, records: [jobStatus("closed")] } }),
    himStatuses([himStatus("closed", 410)]),
  ]) {
    const value = project({ ...jobFeed(), observations }, NOW);
    assert.equal(value.publish.jobs.length, 1);
    assert.equal(value.publish.jobs[0].availability, "unknown");
    assert.equal(value.suppressed.length, 0);
  }
});

test("Himalayas 404 does not close, explicit 410 and elapsed valid expiry remain different", () => {
  const unknown = onlyJob({ ...himFeed(), observations: himStatuses([himStatus("unknown", 404)]) });
  assert.equal(unknown.availability, "unknown");
  const contradiction = onlyJob({ ...himFeed(), observations: himStatuses([himStatus("closed", 404)]) });
  assert.equal(contradiction.checkedAt, null);
  const closed = project({ ...himFeed(), observations: himStatuses([himStatus("closed", 410)]) }, NOW);
  assert.equal(closed.suppressed[0].reason, "closed");
  const expired = project(himFeed([himJob({ expiresAt: "2026-12-14T15:40:00Z" })]), NOW);
  assert.equal(expired.publish.jobs.length, 0);
  assert.equal(expired.suppressed[0].reason, "expired");
  const impossible = onlyJob(himFeed([himJob({ expiresAt: "2026-02-31T15:40:00Z" })]));
  assert.equal(impossible.expiresAt, null);
});

test("omission is only an empty view, not closure, and projected limits do not publish false completeness", () => {
  const previous = cached([onlyJob(jobFeed())]);
  const omitted = project({ ...jobFeed([]), lastGood: previous }, NOW);
  assert.equal(omitted.outcome, "complete");
  assert.deepEqual(plain(omitted.publish.jobs), []);
  assert.deepEqual(plain(omitted.suppressed), []);
  const oversized = project({ ...jobFeed(Array.from({ length: 51 }, (_, i) => job({ externalId: String(200 + i) }))), lastGood: previous }, NOW);
  assert.equal(oversized.outcome, "partial");
  assert.equal(oversized.publish, null);
  assert.equal(oversized.retained.fence, "37");
});

test("inconsistent estimated totals do not prove pagination, empty, or closure", () => {
  const ready = project(himFeed([himJob()], { totalCount: 0, countQuality: "inconsistent" }), NOW);
  assert.equal(ready.outcome, "complete");
  assert.equal(ready.publish.jobs.length, 1);
  assert.ok(!Object.hasOwn(ready, "totalCount"));
  const cap = project(himFeed([himJob()], { totalCount: 0, countQuality: "inconsistent", coverage: "page_limit" }), NOW);
  assert.equal(cap.outcome, "partial");
  assert.equal(cap.publish, null);
  assert.equal(cap.suppressed.length, 0);
});

test("failed or partial new scopes retain dated same-scope last-good with no raw PII leakage", () => {
  const previous = cached([{ ...onlyJob(jobFeed()), payload: { candidateEmail: "synthetic@example.invalid" }, availability: "active" }]);
  const failed = { ...jobFeed([], { feed: { outcome: "failed", failure: { error: "RAW_HINT_TOKEN" } } }), lastGood: previous };
  const value = project(failed, NOW);
  assert.equal(value.outcome, "failed");
  assert.equal(value.publish, null);
  assert.equal(value.retained.fence, "37");
  assert.equal(value.retained.fetchedAt, "2026-12-14T13:00:00.000Z");
  assert.equal(value.retained.jobs[0].availability, "unknown");
  assert.equal(value.retained.jobs[0].geography.needsReview, true);
  assert.ok(!JSON.stringify(value).includes("RAW_HINT_TOKEN"));
  assert.ok(!JSON.stringify(value).includes("synthetic@example.invalid"));
  const currentClosure = project({ ...failed, observations: jobStatuses([jobStatus("closed")]) }, NOW);
  assert.equal(currentClosure.retained.jobs.length, 0);
  assert.equal(currentClosure.suppressed[0].reason, "closed");
  for (const lastGood of [
    { ...previous, scope: { ...JOB_SCOPE, filter: "automation-qa" } },
    { ...previous, scope: HIM_SCOPE },
    cached(previous.snapshot.jobs, { fetchedAt: "2026-12-13T15:40:00Z" }),
    cached(previous.snapshot.jobs, { fence: "0" }),
  ]) assert.equal(project({ ...failed, lastGood }, NOW).retained, null);
});

test("stale provider cache cannot become a new publishable snapshot", () => {
  assert.equal(project(jobFeed([job()], { fetchedAt: "2026-12-14T12:00:00Z" }), NOW).publish, null);
  assert.equal(project(himFeed([himJob()], { status: "stale", freshness: "cache", reason: "rate_limited" }), NOW).publish, null);
  const bounded = jobFeed([job()], { feed: { outcome: "partial", pages: 2, invalid: 1, records: [job()] } });
  assert.equal(project(bounded, NOW).outcome, "partial");
  assert.equal(project(bounded, NOW).publish, null);
});

const detailInput = (row, scope = JOB_SCOPE, extra = {}) => ({
  version: 1, surface: "first_party_private", scope, source: row.source, externalId: row.externalId,
  sourceUrl: row.sourceUrl, applicationUrl: row.applicationUrl, completeness: "full",
  description: { state: "complete", reason: null, blocks: [
    { kind: "heading", text: "Your work", links: ["https://example.invalid/suppressed"] },
    { kind: "paragraph", text: "Review checkout APIs and browser behavior." },
    { kind: "list_item", text: "Останній пункт збережено.", rawHTML: "<p>not emitted</p>" },
  ] },
  ...extra,
});
test("complete independently validated detail blocks remain text-only, bound to exact row and scope", () => {
  const row = onlyJob(jobFeed());
  const rendered = detail(JOB_SCOPE, row, detailInput(row), NOW);
  assert.equal(rendered.state, "complete");
  assert.equal(rendered.sourceUrl, JOB_URL);
  assert.equal(rendered.applicationUrl, JOB_URL);
  assert.deepEqual(plain(rendered.blocks), [
    { kind: "heading", text: "Your work" },
    { kind: "paragraph", text: "Review checkout APIs and browser behavior." },
    { kind: "list_item", text: "Останній пункт збережено." },
  ]);
  const h = onlyJob(himFeed());
  const other = detail(HIM_SCOPE, h, detailInput(h, HIM_SCOPE), NOW);
  assert.equal(other.state, "complete");
  assert.equal(other.sourceUrl, HIM_SOURCE);
  assert.equal(other.applicationUrl, HIM_APPLY);
});

test("unsafe/incomplete/over-budget detail is unavailable and never truncated, even for a valid card", () => {
  const row = onlyJob(jobFeed());
  const description = (text) => ({ state: "complete", reason: null, blocks: [{ kind: "paragraph", text }] });
  for (const extra of [
    { completeness: "excerpt" }, { externalId: "102" }, { source: "himalayas" },
    { scope: { ...JOB_SCOPE, filter: "manual-qa" } }, { applicationUrl: "https://example.invalid/other" },
    { thirdPartyExport: true }, { schemaVersion: 2 }, { description: undefined, rawHTML: "<p>Fixture</p>" },
    { description: description("Fixture <img src='https://example.invalid/picture'>") },
    { description: description("SYNTHETIC fixture@example.invalid") },
    { description: description("Contact +1 202 555 0101") },
    { description: description("Open https://example.invalid/elsewhere") },
    { description: description("x".repeat(32769)) },
    { description: { state: "complete", reason: null, blocks: Array(241).fill({ kind: "paragraph", text: "x" }) } },
    { description: { state: "complete", reason: null, blocks: Array(4).fill({ kind: "paragraph", text: "я".repeat(16000) }) } },
  ]) assert.deepEqual(plain(detail(JOB_SCOPE, row, detailInput(row, JOB_SCOPE, extra), NOW)), { state: "unavailable", blocks: [] });
});

test("partial Jobicy and Himalayas projections never show the same exact ID as expired and retained", () => {
  const earlier = "2026-12-14T15:36:00Z";
  const forms = [
    {
      scope: JOB_SCOPE,
      first: () => onlyJob(jobFeed([job({ externalId: "101" })])),
      second: () => onlyJob(jobFeed([job({ externalId: "102" })])),
      partial: jobFeed([], { feed: { outcome: "partial", pages: 1, invalid: 0,
        records: [job({ scheduledExpiryAt: earlier })], failure: { code: "page_budget" } } }),
    },
    {
      scope: HIM_SCOPE,
      first: () => onlyJob(himFeed()),
      second: () => onlyJob(himFeed([himJob({ providerId: "another-opening" })])),
      partial: himFeed([himJob({ expiresAt: earlier })], { coverage: "page_limit" }),
    },
  ];
  for (const form of forms) {
    const lastGood = { ...cached([form.first(), form.second()]), scope: form.scope };
    const value = project({ ...form.partial, lastGood }, NOW);
    assert.equal(value.outcome, "partial");
    assert.equal(value.publish, null);
    assert.deepEqual(plain(value.suppressed), [{ source: form.scope.provider, externalId: form.first().externalId,
      reason: "expired", checkedAt: null }]);
    assert.deepEqual(plain(value.retained.jobs.map(row => row.externalId)), [form.second().externalId]);
    assert.equal(value.retained.fence, lastGood.snapshot.fence);
    assert.equal(value.retained.fetchedAt, new Date(lastGood.snapshot.fetchedAt).toISOString());
  }
});

test("prepublication Jobicy evidence is neither closed nor active; exact publication boundary is valid", () => {
  const nowOpen = job({ publishedAt: CHECKED, scheduledExpiryAt: "2026-12-15T15:40:00Z" });
  const earlier = "2026-12-14T15:33:59Z";
  for (const status of ["closed", "active", "unknown"]) {
    const value = project({ ...jobFeed([nowOpen]), observations: jobStatuses([jobStatus(status)], { checkedAt: earlier }) }, NOW);
    assert.deepEqual(plain(value.publish.jobs.map(row => [row.externalId, row.availability, row.checkedAt])), [["101", "unknown", null]]);
    assert.deepEqual(plain(value.suppressed), []);
  }
  const exact = project({ ...jobFeed([nowOpen]), observations: jobStatuses([jobStatus("closed")]) }, NOW);
  assert.equal(exact.publish.jobs.length, 0);
  assert.equal(exact.suppressed[0].reason, "closed");
  const stillExpired = project({
    ...jobFeed([job({ ...nowOpen, scheduledExpiryAt: "2026-12-14T15:38:00Z" })]),
    observations: jobStatuses([jobStatus("closed")], { checkedAt: earlier }),
  }, NOW);
  assert.deepEqual(plain(stillExpired.suppressed), [{ source: "jobicy", externalId: "101", reason: "expired", checkedAt: null }]);
  const mismatch = onlyJob(jobFeed([job({ ...nowOpen, scheduledExpiryAt: earlier })]));
  assert.equal(mismatch.expiresAt, null, "an expiry timestamp from before publication is not that listing's deadline");
});

test("old partial evidence cannot retire a newer last-good Jobicy generation", () => {
  const newRow = onlyJob(jobFeed([job({ publishedAt: "2026-12-14T15:30:00Z" })]));
  const previous = cached([newRow], { fetchedAt: "2026-12-14T15:35:00Z" });
  const closedAt = "2026-12-14T15:22:00Z";
  const oldJob = job({ publishedAt: "2026-12-13T15:15:00Z", scheduledExpiryAt: "2026-12-14T15:23:00Z" });
  for (const fetchedAt of ["2026-12-14T15:25:00Z", "2026-12-14T15:39:00Z"]) {
    const feed = jobFeed([], { fetchedAt, feed: { outcome: "partial", pages: 1, invalid: 0,
      records: [oldJob], failure: { code: "page_budget" } } });
    for (const observations of [undefined, jobStatuses([jobStatus("closed")], { checkedAt: closedAt })]) {
      const value = project({ ...feed, lastGood: previous, observations }, NOW);
      assert.equal(value.outcome, "partial");
      assert.deepEqual(plain(value.retained.jobs.map(row => [row.externalId, row.availability])), [["101", "unknown"]]);
      assert.deepEqual(plain(value.suppressed), []);
    }
  }
});

test("explicit Ukraine exclusions conflict with positive provider evidence and trigger review, never hiding the card", () => {
  for (const title of ["QA Engineer (Ukraine excluded)", "Manual QA – excluding Ukraine", "QA (not available in Ukraine)",
    "Інженер із тестування (крім України)", "QA (Україна виключена)"]) {
    for (const source of [jobFeed([job({ title })]), himFeed([himJob({ title })])]) {
      const value = project(source, NOW);
      assert.deepEqual(plain(value.publish.jobs[0].geography), { target: "UA", providerSignal: "unknown", independentlyConfirmed: false, needsReview: true });
      assert.deepEqual(plain(value.suppressed), []);
    }
  }
  for (const title of ["QA for Ukraine coverage", "Remote QA in Europe", "UA payments QA", "Тестування в Україні"]) {
    const row = onlyJob(jobFeed([job({ title })]));
    assert.deepEqual(plain(row.geography), { target: "UA", providerSignal: "ukraine", independentlyConfirmed: false, needsReview: false });
  }
});

test("bounded opaque Himalayas IDs round-trip exactly as data, not source or application links", () => {
  const opaque = "Fixture:QA-Job_1.0";
  const boundary = "a:" + "q".repeat(126);
  const attr = { id: "himalayas", href: "https://himalayas.app/", distribution: "first_party_only" };
  const rows = [himJob({ providerId: opaque, source: attr }), himJob({ providerId: boundary, source: attr })];
  const ready = project(himFeed(rows), NOW);
  assert.equal(ready.outcome, "complete");
  assert.deepEqual(plain(ready.publish.jobs.map(row => [row.externalId, row.sourceUrl, row.applicationUrl])), [
    [opaque, attr.href, HIM_APPLY], [boundary, attr.href, HIM_APPLY],
  ]);
  const withStatus = (externalId) => project({ ...himFeed(rows), observations: himStatuses([himStatus("closed", 410, { externalId })]) }, NOW);
  assert.deepEqual(plain(withStatus(opaque).suppressed.map(row => row.externalId)), [opaque]);
  assert.equal(withStatus(opaque.toLowerCase()).publish.jobs.length, 2, "never fold opaque provider IDs");
  for (const malformed of [boundary + "x", "Fixture: QA", "fixture/a", "fixture@example.invalid", ":leading", "https://example.invalid/jobs/sample"]) {
    assert.equal(project(himFeed([himJob({ providerId: malformed, source: attr })]), NOW).publish, null);
  }
  for (const applicationLink of ["https://other.example.invalid/jobs/sample", HIM_SOURCE + "?fixture=example%2fonly"]) {
    assert.equal(project(himFeed([himJob({ providerId: opaque, source: attr, applicationLink })]), NOW).publish, null);
  }
  const jobRow = ready.publish.jobs[0];
  const details = { version: 1, scope: HIM_SCOPE, surface: "first_party_private", source: "himalayas",
    externalId: opaque, sourceUrl: attr.href, applicationUrl: HIM_APPLY, completeness: "full",
    description: { state: "complete", reason: null, blocks: [{ kind: "paragraph", text: "Synthetic QA work." }] } };
  assert.equal(detail(HIM_SCOPE, jobRow, details, NOW).state, "complete");
  assert.equal(detail(HIM_SCOPE, jobRow, { ...details, sourceUrl: opaque }, NOW).state, "unavailable");
  assert.equal(detail(HIM_SCOPE, jobRow, { ...details, externalId: opaque.toLowerCase() }, NOW).state, "unavailable");
});
