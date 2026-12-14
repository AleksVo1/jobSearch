import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "../src/server/connectors/external-source-stage3");
const mapperSha = "6627312b609cd38af442f623bbc09c49d748849b65acf17a3e53d75951053a46";
const parserSha = "2a4a68d6ab631775baa3e1b32b200c2e54f85a63dcb987803dacaa5fbf2adfc6";
const allowed = new Set(["./jobicy-mapper.mjs", "../external-source-pilot/description", "../external-source-stage2/project", "../external-source-stage2/shape", "./shape"]);
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  runInNewContext(ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText, {
    exports, Buffer, Intl, TextDecoder, TextEncoder, Uint8Array, AbortController, AbortSignal,
    URL, URLSearchParams, Request, Response, setTimeout, clearTimeout,
    require(name) {
      if (name === "node:crypto") return { createHash };
      assert.ok(allowed.has(name), "No transport clients, app route, DB or filesystem from runtime modules");
      return load(resolve(dirname(file), name + (name.endsWith(".mjs") ? "" : ".ts")));
    },
    fetch() { assert.fail("actual fetch is forbidden"); },
  }, { filename: file });
  return exports;
}
const { createJobicyFixtureRefresh } = load(resolve(src, "jobicy-refresh.ts"));
const { createJobicyTransport } = load(resolve(src, "jobicy-transport.ts"));
const { createJobicyPayloadProjection } = load(resolve(src, "jobicy-payload.ts"));
const scope = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const owner = "11111111-1111-4111-8111-111111111111";
const now = Date.parse("2026-12-14T16:00:00Z");
const at = (seconds) => new Date(now + seconds * 1000).toISOString();
const plain = (data) => JSON.parse(JSON.stringify(data));
const listing = (id = 101, patch = {}) => ({
  id, url: "https://jobicy.com/jobs/fixture-qa-" + id + "?utm_source=API%20fixture#details",
  jobTitle: "Synthetic QA", companyName: "Fixture Labs", jobGeo: "Remote from Ukraine",
  pubDate: at(-4000), expiryDate: at(5400), salaryMin: 1200, salaryMax: 1600, salaryCurrency: "USD", salaryPeriod: "monthly",
  jobDescription: "<h3>Роль</h3><p>Перевіряйте форму оплати й повідомляйте про помилки.</p><ul><li>Тестуйте API.</li></ul>",
  jobExcerpt: "Must not use an excerpt as full detail.",
  metadataOnly: { secret: "fixture-unprojected-marker" }, ...patch,
});
const page = (jobs, nextCursor = null, patch = {}) => ({ success: true, statusCode: 200, jobs, jobCount: jobs.length,
  hasMore: nextCursor !== null, nextCursor, ...patch });
const json = (value) => Response.json(value, { status: 200 });
async function run(requests, mayPublish = true) {
  let sec = 0;
  let attempt = 0;
  const hits = [];
  const writes = [];
  const ledger = { stage: "unavailable", past: null };
  const pass = createJobicyPayloadProjection();
  const refresh = createJobicyFixtureRefresh({
    mode: "synthetic", enabled: () => true, owner: () => owner,
    identity: async () => ({ authenticated: true, ownerKey: owner, user: { id: owner } }),
    clock: { wall: () => now + sec * 1000, monotonic: () => sec * 1000, timer: () => () => {},
      wait: async (ms) => { sec += ms / 1000; } },
    store: () => ({
      enabled: () => true,
      read: async () => ({ kind: "snapshot", freshness: ledger.stage, fence: null, fetchedAt: null, jobs: null,
        latestAttempt: null, cooldownActive: false, retryAt: null }),
      claim: async () => ({ kind: "granted", lease: { scope, fence: "41", startedAt: at(0), leaseUntil: at(30), nextPassAt: at(3600) } }),
      reserve: async () => ({ kind: "reserved", attempt: ++attempt, reservedAt: at(sec), leaseUntil: at(30) }),
      finish: async (_lease, data) => {
        writes.push(plain(data));
        if (!mayPublish) return { kind: "blocked", reason: "stale_lease", retryAt: null };
        return { kind: "recorded", outcome: data.outcome, published: data.outcome === "complete",
          recordedAt: at(sec), cooldownActive: data.outcome === "backoff", retryAt: null };
      },
    }),
    request: createJobicyTransport(async (url, init) => {
      hits.push({ cursor: url.searchParams.get("cursor"), method: init.method, url: url.href });
      assert.equal(url.origin, "https://jobicy.com");
      assert.equal(url.pathname, "/api/jobs");
      assert.equal(url.searchParams.get("count"), "16");
      assert.equal(init.credentials, "omit");
      assert.equal(init.headers.Authorization, undefined);
      assert.ok(requests[hits.length - 1], "no unplanned network operation");
      return requests[hits.length - 1]();
    }),
    normalizeRow: pass.normalizeRow,
  });
  const result = await refresh(new AbortController().signal);
  return { result, writes, hits, pass, at: now + sec * 1000 };
}

test("uses the exact frozen mapper and existing pilot parser, not a second paginator or a new sanitizer", () => {
  assert.equal(createHash("sha256").update(readFileSync(resolve(src, "jobicy-mapper.mjs"))).digest("hex"), mapperSha);
  assert.equal(createHash("sha256").update(readFileSync(resolve(src, "../external-source-pilot/description.ts"))).digest("hex"), parserSha);
});

test("wire JSON → fixed anonymous transport → reserved Stage 3 pages → safe R2 cards and committed full text", async () => {
  const raw = listing();
  const f = await run([() => json(page([raw], "next+/opaque==")), () => json(page([listing(102, { jobDescription: undefined })]))]);
  assert.equal(f.result.attempt, "complete");
  assert.deepEqual(f.hits.map(x => x.cursor), [null, "next+/opaque=="]);
  assert.equal(f.writes.length, 1);
  assert.ok(!JSON.stringify(f.writes).includes("fixture-unprojected-marker"));
  assert.ok(!JSON.stringify(f.writes).includes("Перевіряйте"));
  const cards = f.result.view.jobs;
  assert.deepEqual(plain(cards.map(x => x.externalId)), ["101", "102"]);
  assert.equal(cards[0].applicationUrl, raw.url);
  assert.equal(cards[0].sourceUrl, raw.url);
  assert.equal(cards[0].geography.independentlyConfirmed, false);
  assert.equal(cards[0].availability, "unknown");
  const details = plain(f.pass.projectPublishedDetails(scope, f.result, f.at));
  assert.deepEqual(details, [{
    scope, fence: "41", snapshotAt: at(1), details: { state: "complete", source: "jobicy", externalId: "101",
      sourceUrl: raw.url, applicationUrl: raw.url, blocks: [
        { kind: "heading", text: "Роль" },
        { kind: "paragraph", text: "Перевіряйте форму оплати й повідомляйте про помилки." },
        { kind: "list_item", text: "Тестуйте API." },
      ] },
  }]);
  assert.equal(f.pass.projectPublishedDetails(scope, f.result, f.at).length, 0, "pass is consumed");
  assert.equal(f.pass.normalizeRow(raw), null, "a closed pass does not accept another feed");
});

test("only the job description field can provide full detail: missing, excerpt, unsupported and contact-like content unavailable", async () => {
  const items = [listing(101, { jobDescription: undefined }), listing(102, { jobDescription: "" }),
    listing(103, { jobDescription: "<p>Fixture &unrecognized;</p>" }), listing(104, { jobDescription: "<p>Reply to fixture@example.invalid.</p>" }),
    listing(105, { jobDescription: "<p>Plain and complete safe text.</p>" }),
    listing(106, { jobDescription: "<p>" + "q".repeat(128 * 1024) + "</p>" })];
  const f = await run([() => json(page(items))]);
  assert.equal(f.result.view.jobs.length, 6, "detail budget cannot remove cards");
  const rows = f.pass.projectPublishedDetails(scope, f.result, f.at);
  assert.deepEqual(plain(rows.map(x => x.details.externalId)), ["105"]);
});

test("known 429/partial and unconfirmed finish cannot hand out captured details", async () => {
  for (const [response, accepted, expected, requests] of [
    [() => new Response(null, { status: 429, headers: { "retry-after": "3600" } }), true, "backoff", 2],
    [() => json(page([], null, { success: "false" })), true, "partial", 2],
  ]) {
    const f = await run([() => json(page([listing()], "next")), response], accepted);
    assert.equal(f.result.attempt, expected);
    assert.equal(f.hits.length, requests);
    assert.equal(f.writes.length, 1);
    assert.equal(f.pass.projectPublishedDetails(scope, f.result, f.at).length, 0);
  }
  const f = await run([() => json(page([listing()]))], false);
  assert.equal(f.result.attempt, "interrupted");
  assert.equal(f.pass.projectPublishedDetails(scope, f.result, f.at).length, 0);
});

test("scoped detail consumes only the exact published provider, ID, original links, publication and fence", async () => {
  for (const key of ["scope", "fence", "source", "externalId", "sourceUrl", "applicationUrl", "publishedAt"]) {
    const f = await run([() => json(page([listing()]))]);
    const out = plain(f.result);
    const actualScope = key === "scope" ? { ...scope, filter: "manual-qa" } : scope;
    if (key === "fence") out.view.fence = "invalid";
    else if (key !== "scope") out.view.jobs[0][key] = key === "source" ? "dou" : key === "externalId" ? "102" : at(-1);
    assert.equal(f.pass.projectPublishedDetails(actualScope, out, f.at).length, 0, key);
  }
});

test("conflicting same-ID descriptions never bind, identical repeats remain one full body", async () => {
  for (const differs of [true, false]) {
    const row = listing();
    const repeat = differs ? listing(101, { jobDescription: "<p>Text about another version.</p>" }) : row;
    const f = await run([() => json(page([row], "next")), () => json(page([repeat]))]);
    assert.equal(f.result.view.jobs.length, 1);
    assert.equal(f.pass.projectPublishedDetails(scope, f.result, f.at).length, differs ? 0 : 1);
  }
});

test("aggregate detail budget or expiry never produces truncated details or drops cards", async () => {
  const text = "clear fixture text ".repeat(1620); // Three complete blocks fit the per-detail limit.
  const html = Array.from({ length: 3 }, () => "<p>" + text + "</p>").join("");
  const active = Array.from({ length: 7 }, (_, i) => listing(101 + i, { jobDescription: html }));
  const f = await run([() => json(page([...active, listing(111, { expiryDate: at(0) })]))]);
  assert.equal(f.result.view.jobs.length, 7);
  const rows = f.pass.projectPublishedDetails(scope, f.result, f.at);
  assert.equal(rows.length, 5);
  assert.ok(Buffer.byteLength(JSON.stringify(rows)) <= 512 * 1024);
  assert.ok(rows.every(row => row.details.blocks.length === 3 && row.details.blocks.every(block => block.text === text.trim())));
});
