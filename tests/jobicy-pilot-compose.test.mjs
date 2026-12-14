import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import ts from "typescript";

const SOURCE = resolve(dirname(fileURLToPath(import.meta.url)), "../src/server");
const STAGE = "connectors/external-source-stage3/";
const FILES = new Set([
  ..."jobicy-pilot-compose.ts jobicy-cache-read.ts jobicy-postgres-read.ts jobicy-refresh.ts jobicy-transport.ts jobicy-payload.ts jobicy-mapper.mjs".split(" ").map(file => STAGE + file),
  "connectors/external-source-stage2/project.ts", "connectors/external-source-stage2/shape.ts",
  "connectors/external-source-pilot/description.ts",
  "services/external-source-refresh-store.ts", "services/jobicy-detail-publication.ts",
].map(file => resolve(SOURCE, file)));
const modules = new Map();
function load(file) {
  assert.ok(FILES.has(file), "only frozen pure modules and injected SQL capabilities");
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(compiled, {
    exports, Buffer, Intl, TextEncoder, TextDecoder, Uint8Array, AbortController, AbortSignal,
    URL, URLSearchParams, Response, Request, setTimeout, clearTimeout,
    require(name) {
      if (name === "server-only") return {};
      if (name === "node:crypto") return { createHash };
      if (name === "drizzle-orm") return { sql };
      return load(resolve(dirname(file), name + (name.endsWith(".mjs") ? "" : ".ts")));
    },
    fetch() { assert.fail("No actual provider or network fallback"); },
  }, { filename: file });
  return exports;
}

const { composeJobicyPilotRuntime } = load(resolve(SOURCE, STAGE, "jobicy-pilot-compose.ts"));
const dialect = new PgDialect();
const OWNER = "11111111-1111-4111-8111-111111111111";
const FOREIGN = "22222222-2222-4222-8222-222222222222";
const VERIFIED = { authenticated: true, ownerKey: OWNER, user: { id: OWNER } };
const NOW = Date.parse("2026-12-14T16:00:00Z");
const STAMP = "2026-12-14T15:53:00.456789+00:00";
const HREF = "https://jobicy.com/jobs/fixture-qa-101?utm_source=API%20fixture#details";
const SELECTED = { source: "jobicy", externalId: "101", fence: "41" };
const at = (ms) => new Date(NOW + ms).toISOString();
const signal = () => new AbortController().signal;
const js = (x) => JSON.parse(JSON.stringify(x));
const job = {
  source: "jobicy", externalId: "101", title: "Synthetic QA", company: "Fictional Lab", sourceUrl: HREF, applicationUrl: HREF,
  publishedAt: at(-4000), expiresAt: at(7_200_000), checkedAt: null, availability: "unknown",
};
const readSnap = { kind: "snapshot", freshness: "fresh", fence: "41", fetchedAt: STAMP, jobs: [job],
  latestAttempt: { fence: "41", outcome: "complete", at: STAMP }, cooldownActive: false, retryAt: null };
const readBody = { kind: "detail", provider: "jobicy", country: "UA", filter: "qa", version: 1, ownerId: OWNER,
  fence: "41", externalId: "101", sourceUrl: HREF, applicationUrl: HREF, snapshotAt: STAMP,
  description: { state: "complete", reason: null, blocks: [{ kind: "paragraph", text: "Private synthetic text." }] } };
const empty = { kind: "snapshot", freshness: "unavailable", fence: null, fetchedAt: null, jobs: null, latestAttempt: null,
  cooldownActive: false, retryAt: null };
function listing(html) {
  return { id: 101, url: HREF, jobTitle: "Synthetic QA", companyName: "Fictional Lab", jobGeo: "Remote from Ukraine",
    pubDate: at(-4000), expiryDate: at(7_200_000), ...(html ? { jobDescription: html } : {}),
    cookie: "cookie-marker", authorization: "token-marker", cv: "cv-marker" };
}
function fixture({ readOn = true, writeOn = true, ...tune } = {}) {
  let time = 0;
  let fence = 41;
  let cooldown = false;
  let doc = "<p>Check the fictional checkout process.</p>";
  const calls = { identities: 0, readFlag: 0, writeFlag: 0, sessions: 0, sql: [], request: [] };

  function database(channel, session = null) {
    return () => ({
      execute: async (query) => {
        const { sql: statement, params } = dialect.sqlToQuery(query);
        const name = /\bSELECT jobsearch_source_stage1\.(\w+)\(/u.exec(statement)?.[1];
        calls.sql.push({ channel, name, session, params: js(params) });
        let value;
        if (channel === "reader") {
          if (name === "read_owned_jobicy_scope") value = readSnap;
          if (name === "read_owned_jobicy_detail") value = readBody;
        } else {
          if (name === "read_scope") value = empty;
          if (name === "claim") value = { kind: "granted", fence: String(++fence), startedAt: at(time),
            leaseUntil: at(time + 30_000), nextPassAt: at(time + 3_600_000) };
          if (name === "reserve_request") value = { kind: "reserved", attempt: 1, reservedAt: at(time), leaseUntil: at(time + 30_000) };
          if (name === "finish_jobicy_with_details") value = {
            kind: "recorded", outcome: "complete", published: true, recordedAt: at(time), cooldownActive: false, retryAt: null,
            detailsPublished: JSON.parse(params[3]).length,
          };
          if (name === "finish") value = { kind: "recorded", outcome: "backoff", published: false,
            recordedAt: at(time), cooldownActive: true, retryAt: null };
        }
        assert.ok(value, `no unplanned SQL: ${channel}/${name}`);
        return [{ value }];
      },
    });
  }

  const opts = {
    configuredOwner: () => OWNER,
    identity: async () => { calls.identities++; return VERIFIED; },
    now: () => NOW + time,
    read: { enabled: () => { calls.readFlag++; return readOn; },
      withUtcReadSession: async (run) => {
        const session = ++calls.sessions;
        await run({ timezone: "UTC", database: database("reader", session)() });
      },
    },
    refresh: {
      mode: "synthetic", enabled: () => { calls.writeFlag++; return writeOn; }, database: database("writer"),
      clock: { wall: () => NOW + time, monotonic: () => time, timer: () => () => {}, wait: async (ms) => { time += ms; } },
      fetchPage: async (url, init) => {
        calls.request.push({ url: url.href, headers: js(init.headers), method: init.method, credentials: init.credentials,
          cache: init.cache, redirect: init.redirect, referrerPolicy: init.referrerPolicy, aborted: init.signal.aborted });
        if (cooldown) return new Response(null, { status: 429, headers: { "Retry-After": "9007199254740993" } });
        return Response.json({ success: true, statusCode: 200, jobs: [listing(doc)], jobCount: 1, hasMore: false, nextCursor: null });
      },
    },
  };
  return {
    calls, opts, ports: composeJobicyPilotRuntime({ ...opts, ...tune }),
    throttle: () => { cooldown = true; },
    nextPass: (html) => { time += 3_600_000; doc = html; },
  };
}

test("default off: no implicit actor, reads, writer, or transport", async () => {
  const { ports, calls } = fixture({ read: undefined, refresh: undefined });
  assert.deepEqual(Object.keys(ports), ["list", "detail", "refresh"]);
  assert.equal((await ports.list(signal())).kind, "off");
  assert.equal((await ports.detail(SELECTED, signal())).kind, "off");
  assert.equal((await ports.refresh(signal())).attempt, "disabled");
  assert.deepEqual(calls, { identities: 0, readFlag: 0, writeFlag: 0, sessions: 0, sql: [], request: [] });
});

test("owner mismatch, guest, failed verification and canceled input do not touch SQL or transport", async () => {
  for (const actor of [{ ...VERIFIED, user: { id: FOREIGN } }, { ...VERIFIED, authenticated: false }, new Error("unauthentic")]) {
    const { ports, calls } = fixture({ identity: async () => { if (actor instanceof Error) throw actor; return actor; } });
    assert.equal((await ports.list(signal())).kind, "denied");
    assert.equal((await ports.detail(SELECTED, signal())).kind, "denied");
    assert.equal((await ports.refresh(signal())).attempt, "denied");
    assert.deepEqual(calls.sql, []);
    assert.deepEqual(calls.request, []);
  }
  const { ports, calls } = fixture();
  const stopped = new AbortController();
  stopped.abort();
  assert.equal((await ports.list(stopped.signal)).kind, "off");
  assert.equal((await ports.refresh(stopped.signal)).attempt, "aborted");
  assert.equal(calls.identities, 0);
  assert.deepEqual(calls.sql, []);
});

test("list and detail use only read authority, not a refresh flag, provider or writer", async () => {
  const { ports, calls } = fixture();
  const list = await ports.list(signal());
  assert.equal(list.kind, "ready");
  assert.equal(list.snapshotAt, STAMP);
  assert.equal(list.rows[0].job.applicationUrl, HREF);
  const detail = await ports.detail(SELECTED, signal());
  assert.equal(detail.kind, "detail");
  assert.equal(detail.detail.blocks[0].text, "Private synthetic text.");
  assert.equal(detail.row.job.sourceUrl, HREF);
  assert.deepEqual(calls.sql.map(x => [x.channel, x.name]), [
    ["reader", "read_owned_jobicy_scope"], ["reader", "read_owned_jobicy_scope"], ["reader", "read_owned_jobicy_detail"],
  ]);
  assert.equal(calls.writeFlag, 0);
  assert.deepEqual(calls.sql.map(x => x.session), [1, 2, 2], "snapshot and detail use one pinned UTC session");
  assert.deepEqual(calls.request, []);
});

test("explicit synthetic refresh uses a fresh per-pass projection and one atomic write, no read role or PII egress", async () => {
  const { ports, calls, nextPass } = fixture({ readOn: false });
  assert.equal((await ports.refresh(signal())).attempt, "complete");
  nextPass("<p>Collect reproducible reports for this listing.</p>");
  assert.equal((await ports.refresh(signal())).attempt, "complete");
  assert.equal(calls.readFlag, 0);
  assert.equal(calls.sessions, 0);
  assert.deepEqual(calls.sql.map(x => x.name), Array.from({ length: 2 }, () => [
    "read_scope", "claim", "reserve_request", "finish_jobicy_with_details",
  ]).flat());
  assert.ok(calls.sql.every(x => x.channel === "writer"));
  assert.equal(calls.request.length, 2);
  for (const record of calls.request) {
    const url = new URL(record.url);
    assert.equal(url.origin + url.pathname, "https://jobicy.com/api/jobs");
    assert.equal(url.searchParams.get("count"), "16");
    assert.equal(record.method, "GET");
    assert.equal(record.credentials, "omit");
    assert.equal(record.redirect, "error");
    assert.equal(record.cache, "no-store");
    assert.equal(record.referrerPolicy, "no-referrer");
    assert.deepEqual(record.headers, { Accept: "application/json" });
    assert.doesNotMatch(JSON.stringify(record), /cookie-marker|token-marker|cv-marker|11111111/u);
  }
  const completed = calls.sql.filter(x => x.name === "finish_jobicy_with_details");
  assert.deepEqual(completed.map(x => x.params.slice(0,2)), [[OWNER, "42"], [OWNER, "43"]]);
  assert.deepEqual(completed.map(x => JSON.parse(x.params[3])[0].blocks[0].text),
    ["Check the fictional checkout process.", "Collect reproducible reports for this listing."]);
  assert.ok(completed.every(x => JSON.parse(x.params[2])[0].availability === "unknown"));
  assert.doesNotMatch(JSON.stringify(completed), /cookie-marker|token-marker|cv-marker|<p>/u);
});

test("transport R2 throttle is one request, conservative hold and no atomic publish", async () => {
  const { ports, calls, throttle } = fixture();
  throttle();
  const out = await ports.refresh(signal());
  assert.equal(out.attempt, "backoff");
  assert.equal(calls.request.length, 1);
  assert.deepEqual(calls.sql.map(x => x.name), ["read_scope", "claim", "reserve_request", "finish"]);
  assert.deepEqual(calls.sql.at(-1).params.slice(-3), ["backoff", null, "2678400001"]);
});

test("unapproved runtime mode, missing explicit write capability and owner revocation all stay dormant", async () => {
  const { opts, calls } = fixture();
  for (const refresh of [{ ...opts.refresh, mode: "live" }, { ...opts.refresh, fetchPage: undefined }]) {
    assert.equal((await composeJobicyPilotRuntime({ ...opts, refresh }).refresh(signal())).attempt, "disabled");
  }
  let owner = OWNER;
  const revoked = composeJobicyPilotRuntime({ ...opts, configuredOwner: () => owner,
    identity: async () => { owner = FOREIGN; return VERIFIED; } });
  assert.equal((await revoked.refresh(signal())).attempt, "denied");
  assert.deepEqual(calls.sql, []);
  assert.deepEqual(calls.request, []);
});

test("missing, wrong timezone or non-usable pinned session fails closed with no SQL", async () => {
  const { opts, calls } = fixture();
  const forbidden = { execute: async () => { calls.sql.push("unexpected"); assert.fail("no SQL"); } };
  for (const withUtcReadSession of [
    undefined, async () => {}, async (run) => run({ timezone: "Pacific/Auckland", database: forbidden }),
    async (run) => run({ timezone: "UTC", database: null }),
  ]) {
    const ports = composeJobicyPilotRuntime({ ...opts, read: { ...opts.read, withUtcReadSession } });
    assert.deepEqual(js(await ports.list(signal())), { kind: "unavailable", reason: "reader_not_configured", retryAt: null });
    assert.deepEqual(js(await ports.detail(SELECTED, signal())), { kind: "unavailable", reason: "snapshot_unavailable" });
  }
  assert.deepEqual(calls.sql, []);
  assert.deepEqual(calls.request, []);
});

test("even under a UTC assertion, an unmatched raw timestamp cannot leak a body", async () => {
  const { opts } = fixture();
  let hits = 0;
  const ports = composeJobicyPilotRuntime({ ...opts, read: {
    ...opts.read,
    withUtcReadSession: async (run) => run({ timezone: "UTC", database: {
      execute: async () => [{ value: ++hits === 1 ? readSnap : { ...readBody, snapshotAt: "2026-12-15T04:53:00.456789+13:00" } }],
    } }),
  } });
  const result = await ports.detail(SELECTED, signal());
  assert.equal(result.kind, "unavailable");
  assert.equal(result.reason, "body_unavailable");
  assert.equal(result.row.job.applicationUrl, HREF);
  assert.equal(Object.hasOwn(result, "detail"), false);
  assert.equal(hits, 2);
});
