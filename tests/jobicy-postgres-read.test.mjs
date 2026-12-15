import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import ts from "typescript";

const ROOT = new URL("../src/server/", import.meta.url);
const exportsByFile = new Map();
const stage3 = "connectors/external-source-stage3/";
const stage2 = "connectors/external-source-stage2/";
function load(file) {
  if (exportsByFile.has(file)) return exportsByFile.get(file);
  const exports = {};
  exportsByFile.set(file, exports);
  const code = ts.transpileModule(readFileSync(new URL(file + ".ts", ROOT), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(code, {
    exports, Buffer, URL, Intl,
    require(name) {
      if (name === "drizzle-orm") return { sql };
      if (name === "server-only") return {};
      const permitted = {
        "../external-source-stage2/shape": stage2 + "shape",
        "../external-source-stage2/project": stage2 + "project",
        "./shape": stage2 + "shape",
        "./jobicy-cache-read": stage3 + "jobicy-cache-read",
      };
      assert.ok(Object.hasOwn(permitted, name), "runner must not import credentials, default DB, or transport");
      return load(permitted[name]);
    },
    fetch() { assert.fail("No network or provider request"); },
  }, { filename: file + ".ts" });
  return exports;
}

const { createJobicyPostgresReadPorts } = load(stage3 + "jobicy-postgres-read");
const { createJobicyCacheRead } = load(stage3 + "jobicy-cache-read");
const { createJobicyUtcReadSession } = load(stage3 + "jobicy-utc-read-session");
const parse = new PgDialect();
const plain = (x) => JSON.parse(JSON.stringify(x));
const O = "10000000-0000-0000-0000-000000000001";
const OTHER = "10000000-0000-0000-0000-000000000002";
const TRUSTED = { authenticated: true, ownerKey: O, user: { id: O } };
const SCOPE = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const STAMP = "2026-12-14T15:53:00.456789+00:00";
const LINK = "https://jobicy.com/jobs/101-fixture-qa?utm_source=api%20fixture#details";
const CHOICE = { source: "jobicy", externalId: "101", fence: "41" };
const KEY = { ...CHOICE, scope: SCOPE, ownerKey: O, snapshotAt: STAMP, sourceUrl: LINK, applicationUrl: LINK };
const BLOCKS = [{ kind: "paragraph", text: "Material for the fictional QA vacancy" }];
const SQL_SNAPSHOT = "SELECT jobsearch_source_stage1.read_owned_jobicy_scope($1::uuid) AS value";
const SQL_DETAIL = "SELECT jobsearch_source_stage1.read_owned_jobicy_detail( $1::uuid, $2::bigint, $3::text, $4::text, $5::text, $6::text ) AS value";

function body(fields = {}, description = {}) {
  return { kind: "detail", provider: "jobicy", country: "UA", filter: "qa", version: 1,
    ownerId: O, fence: "41", externalId: "101", snapshotAt: STAMP, sourceUrl: LINK, applicationUrl: LINK,
    description: { state: "complete", reason: null, blocks: BLOCKS, ...description },
    rawUnused: "not part of receipt", ...fields };
}

function snap(fields = {}) {
  return { kind: "snapshot", freshness: "fresh", fence: "41", fetchedAt: STAMP, latestAttempt: { fence: "41", at: STAMP, outcome: "complete" },
    cooldownActive: false, retryAt: null, jobs: [{ source: "jobicy", externalId: "101", title: "Synthetic QA", company: "Fictional Lab",
      sourceUrl: LINK, applicationUrl: LINK, publishedAt: "2026-12-14T14:00:00Z", expiresAt: "2026-12-15T00:00:00Z", availability: "unknown", checkedAt: null }], ...fields };
}

function fixture({ reply = [], ...extra } = {}) {
  const calls = { client: 0, queries: [], flags: 0 };
  const deps = {
    enabled: () => { calls.flags++; return true; }, configuredOwner: () => O, verifiedIdentity: () => TRUSTED,
    database: () => {
      calls.client++;
      return { execute: async (sql) => {
        const { sql: raw, params } = parse.sqlToQuery(sql);
        const stmt = raw.replace(/\s+/gu, " ").trim();
        assert.ok([SQL_SNAPSHOT, SQL_DETAIL].includes(stmt), `Unexpected statement: ${stmt}`);
        calls.queries.push({ stmt, params: plain(params) });
        const next = reply[calls.queries.length - 1];
        if (next instanceof Error) throw next;
        return typeof next === "function" ? next() : next;
      } };
    },
    ...extra,
  };
  const ports = createJobicyPostgresReadPorts(deps);
  const binder = createJobicyCacheRead({ ...ports, enabled: deps.enabled, configuredOwner: deps.configuredOwner,
    identity: async () => deps.verifiedIdentity(), now: () => Date.parse("2026-12-14T16:00:00Z"),
  });
  return { ports, calls, binder };
}

test("default off, guest, wrong owner, and forged owner/user mismatch open no SQL capability", async () => {
  for (const extra of [
    { enabled: undefined }, { enabled: () => false }, { enabled: () => "yes" },
    { enabled: () => { throw new Error("fixture"); } }, { configuredOwner: () => "default" },
    { verifiedIdentity: () => null }, { verifiedIdentity: () => ({ ...TRUSTED, authenticated: false }) },
    { verifiedIdentity: () => ({ ...TRUSTED, ownerKey: OTHER }) }, { verifiedIdentity: () => ({ ...TRUSTED, user: { id: OTHER } }) },
  ]) {
    const { ports, calls } = fixture(extra);
    assert.equal((await ports.snapshot.read(SCOPE)).reason, "disabled");
    assert.equal(await ports.details.find(KEY), null);
    assert.equal(calls.client, 0);
    assert.deepEqual(calls.queries, []);
  }
});

test("only the fixed owner-mediated snapshot RPC is exposed, and PostgreSQL microseconds stay exact", async () => {
  const { ports, calls } = fixture({ reply: [[{ value: snap() }]] });
  assert.deepEqual(Object.keys(ports.snapshot), ["read"]);
  assert.deepEqual(Object.keys(ports.details), ["find"]);
  const result = await ports.snapshot.read(SCOPE);
  assert.equal(result.kind, "snapshot");
  assert.equal(result.fetchedAt, STAMP);
  assert.equal(result.latestAttempt.at, STAMP);
  assert.deepEqual(calls.queries, [{ stmt: SQL_SNAPSHOT, params: [O] }]);
});

test("only six bound parameters including exact raw stamp and exactly one scalar detail result; project safe receipt only", async () => {
  const { ports, calls } = fixture({ reply: [[{ value: body() }]] });
  const detail = await ports.details.find(KEY);
  assert.deepEqual(calls.queries, [{ stmt: SQL_DETAIL, params: [O, "41", "101", LINK, LINK, STAMP] }]);
  assert.deepEqual(plain(detail), { ...KEY, version: 1, surface: "first_party_private", completeness: "full", capped: false,
    description: { state: "complete", reason: null, blocks: BLOCKS } });
});

test("wrong provider/owner/scope/link/ID/fence/stamp are rejected before opening SQL", async () => {
  const { ports, calls } = fixture();
  assert.equal((await ports.snapshot.read({ ...SCOPE, provider: "himalayas" })).reason, "invalid_scope");
  for (const extra of [
    { scope: { ...SCOPE, filter: "manual-qa" } }, { source: "himalayas" }, { ownerKey: OTHER },
    { sourceUrl: "https://example.invalid/jobs/101-fixture-qa", applicationUrl: "https://example.invalid/jobs/101-fixture-qa" },
    { applicationUrl: "https://jobicy.com/jobs/101-fixture-qa" },
    { externalId: "01" }, { fence: "9223372036854775808" }, { fence: "40::private" }, { snapshotAt: "invalid" },
  ]) assert.equal(await ports.details.find({ ...KEY, ...extra }), null);
  assert.equal(calls.client, 0);
});

test("different shape, statement pointer stamp, key, owner, or unsafe/incomplete body is a one-shot miss", async () => {
  for (const reply of [new Error("internal SQL fixture"), [], [{ value: { kind: "unavailable" } }], [{ value: body() }, { value: body() }],
    [{ value: body({ ownerId: OTHER }) }], [{ value: body({ provider: "himalayas" }) }], [{ value: body({ country: "EU" }) }],
    [{ value: body({ filter: "manual-qa" }) }], [{ value: body({ version: 2 }) }], [{ value: body({ fence: "42" }) }],
    [{ value: body({ externalId: "102" }) }], [{ value: body({ snapshotAt: "2026-12-14T15:53:00.456789Z" }) }],
    [{ value: body({ snapshotAt: "2026-12-14T15:53:00.456+00:00" }) }], [{ value: body({ sourceUrl: LINK.replace("%20", "+") }) }],
    [{ value: body({ applicationUrl: LINK + "x" }) }], [{ value: body({ capped: true }) }],
    [{ value: body({}, { state: "unavailable" }) }], [{ value: body({}, { truncated: true }) }],
    [{ value: body({}, { blocks: [] }) }], [{ value: body({}, { blocks: [{ kind: "paragraph", text: "<b>not allowed</b>" }] }) }],
  ]) {
    const { ports, calls } = fixture({ reply: [reply] });
    assert.equal(await ports.details.find(KEY), null);
    assert.equal(calls.client, 1);
    assert.deepEqual(calls.queries, [{ stmt: SQL_DETAIL, params: [O, "41", "101", LINK, LINK, STAMP] }]);
  }
});

test("an owner/flag change before the DB response drops metadata or body without retry", async () => {
  for (const method of ["read", "find"]) {
    for (const revocation of ["off", "identity"]) {
      let enabled = true;
      let identity = TRUSTED;
      const { ports, calls } = fixture({ enabled: () => enabled, verifiedIdentity: () => identity, reply: [
        () => {
          if (revocation === "off") enabled = false;
          else identity = { ...TRUSTED, user: { id: OTHER } };
          return [{ value: method === "read" ? snap() : body() }];
        },
      ] });
      if (method === "read") assert.equal((await ports.snapshot.read(SCOPE)).reason, "disabled");
      else assert.equal(await ports.details.find(KEY), null);
      assert.equal(calls.queries.length, 1);
    }
  }
});

test("the actual frozen binder composes through both SQL ports with original link and raw stamp", async () => {
  const { binder, calls } = fixture({ reply: [[{ value: snap() }], [{ value: body() }]] });
  const detail = await binder.detail(CHOICE);
  assert.equal(detail.kind, "detail");
  assert.equal(detail.row.job.applicationUrl, LINK);
  assert.deepEqual(plain(detail.detail.blocks), BLOCKS);
  assert.deepEqual(calls.queries, [{ stmt: SQL_SNAPSHOT, params: [O] },
    { stmt: SQL_DETAIL, params: [O, "41", "101", LINK, LINK, STAMP] }]);
});

test("frozen binder keeps original Jobicy link after stale/missing body, and doesn't read a changed fence", async () => {
  const stale = fixture({ reply: [[{ value: snap({ freshness: "stale" }) }], [{ value: { kind: "unavailable" } }]] });
  const result = await stale.binder.detail(CHOICE);
  assert.equal(result.reason, "body_unavailable");
  assert.equal(result.row.state, "stale");
  assert.equal(result.row.job.applicationUrl, LINK);
  assert.equal(stale.calls.queries.length, 2);
  const changed = fixture({ reply: [[{ value: snap({ fence: "42" }) }]] });
  assert.equal((await changed.binder.detail(CHOICE)).reason, "snapshot_changed");
  assert.equal(changed.calls.queries.length, 1);
});

test("DB outage or access failure is not empty data, and neither method retries", async () => {
  const { binder, calls } = fixture({ reply: [new Error("fixture unavailable")] });
  const result = await binder.list();
  assert.equal(result.kind, "unavailable");
  assert.equal(Object.hasOwn(result, "rows"), false);
  assert.equal(calls.queries.length, 1);
});

test("an unavailable/malformed/noncanonical owner RPC snapshot is never zero and cannot bind a detail", async () => {
  for (const value of [{ kind: "unavailable" }, snap({ fetchedAt: "2026-12-14T15:53:00.456789Z" }),
    snap({ freshness: "unavailable", jobs: [] }), snap({ latestAttempt: { fence: "41", at: STAMP, outcome: "junk" } })]) {
    const { binder, calls } = fixture({ reply: [[{ value }]] });
    const detail = await binder.detail(CHOICE);
    assert.deepEqual(plain(detail), { kind: "unavailable", reason: "snapshot_unavailable" });
    assert.deepEqual(calls.queries, [{ stmt: SQL_SNAPSHOT, params: [O] }]);
  }
});

test("wrong dedicated login attests but never starts an owned RPC or opens a legacy route", async () => {
  const calls = [];
  const hold = createJobicyUtcReadSession({
    mode: "synthetic", readerRole: () => "jobicy_expected_reader", authorized: () => true,
    dedicatedConnection: () => ({
      transaction: async (work, flags) => {
        assert.equal(flags.accessMode, "read only");
        await work({ execute: async (query) => {
          const statement = parse.sqlToQuery(query).sql;
          calls.push(statement);
          assert.match(statement, /pg_catalog.pg_roles/u);
          return [{ currentRole: "jobicy_wrong_reader", sessionRole: "jobicy_wrong_reader", ordinaryLogin: true,
            timezone: "UTC", readOnly: "on", dateStyle: "ISO, YMD" }];
        } });
      },
    }),
  });
  const { binder, calls: app } = fixture({ reply: [[{ value: snap() }]] });
  let view;
  await hold(async () => { view = await binder.list(); });
  assert.equal(view, undefined);
  assert.deepEqual(app.queries, []);
  assert.equal(app.client, 0);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0], /read_(?:owned_)?jobicy|read_scope/u);
});
